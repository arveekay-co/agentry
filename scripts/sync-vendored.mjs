#!/usr/bin/env node
// sync-vendored.mjs — rebuild vendored third-party plugins from their pinned upstream.
//
// A vendored plugin keeps its vendoring inputs repo-side, beside build/:
//   vendor.json   { upstream, commit, syncedAt, license, licenseNote?, files, treeHash, smoke? }
//                 files maps dest (relative to build/) -> upstream src (file or dir)
//   patches/      *.patch unified diffs against the mapped tree, applied in name order
//   overlay/      files we author, added into build/ (never overwriting a mapped file)
// The managed tree is build/ minus .claude-plugin/ and .codex-plugin/. This script is the
// ONLY sanctioned way to change it (AGENTS.md §Boundaries → NEVER); CI verifies treeHash.
//
// Usage (from the repo root):
//   node scripts/sync-vendored.mjs --root plugins/vendor/<name>                     # sync to upstream HEAD
//   node scripts/sync-vendored.mjs --root plugins/vendor/<name> --check             # integrity + staleness
//   node scripts/sync-vendored.mjs --root plugins/vendor/<name> --verify-integrity  # offline hash check (CI)
//   node scripts/sync-vendored.mjs --all [--check|--verify-integrity]
//
// Sync options:
//   --ref <sha|tag|branch>     sync to a specific upstream ref (default: default-branch HEAD);
//                              pass the pinned commit to rebuild after editing patches/ or overlay/
//   --bump minor|patch|major   version bump on content change (default: minor — an upstream
//                              delta to a skill is presumptively behavioral)
//   --force                    rebuild despite a local tree-hash mismatch (repairs drift)
//   --accept-license-change    proceed when an upstream license file's content changed
//   --repo <dir>               repo root (default: the directory above scripts/)

import { createHash } from 'node:crypto';
import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Never vendored: install artifacts, OS litter, and empty-dir placeholders that mean nothing in a plugin.
const EXCLUDE = new Set(['node_modules', 'package-lock.json', '.DS_Store', '.gitkeep']);
const MANIFEST_DIRS = new Set(['.claude-plugin', '.codex-plugin']);
const LICENSE_FILE = /^(licen[cs]e|copying)(\.|$)/i;
let repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function fail(msg) {
  console.error(`sync-vendored: ${msg}`);
  process.exit(1);
}

function run(cmd, args, cwd, env) {
  return execFileSync(cmd, args, { cwd, env: { ...process.env, ...env }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

const rel = (p) => path.relative(repoRoot, p);
const toNative = (posix) => posix.split('/').join(path.sep);

// ---------- tree hashing ----------

function listFiles(dir, base = dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (EXCLUDE.has(e.name)) continue;
    const p = path.join(dir, e.name);
    // A symlink would escape the tree hash and ship whatever it points at — refuse it outright.
    if (e.isSymbolicLink()) fail(`symlink not allowed in a vendored tree: ${rel(p)}`);
    if (e.isDirectory()) out.push(...listFiles(p, base));
    else if (e.isFile()) out.push(path.relative(base, p).split(path.sep).join('/'));
  }
  return out.sort();
}

// Files under build/ that the vendoring owns: everything except the host manifests.
function listManaged(dir) {
  return listFiles(dir).filter((f) => !MANIFEST_DIRS.has(f.split('/')[0]));
}

function treeHash(dir) {
  const h = createHash('sha256');
  for (const f of listManaged(dir)) {
    h.update(f);
    h.update('\0');
    h.update(fs.readFileSync(path.join(dir, toNative(f))));
    h.update('\0');
  }
  return h.digest('hex');
}

// ---------- plugin discovery / config ----------

function loadPlugin(root) {
  const vp = path.join(root, 'vendor.json');
  if (!fs.existsSync(vp)) fail(`${rel(root)}: no vendor.json — not a vendored plugin`);
  let vendor;
  try {
    vendor = JSON.parse(fs.readFileSync(vp, 'utf8'));
  } catch (e) {
    fail(`unparseable JSON: ${rel(vp)} (${e.message})`);
  }
  for (const field of ['upstream', 'commit', 'files']) {
    if (!vendor[field]) fail(`${rel(vp)}: ${field} is missing`);
  }
  if (typeof vendor.files !== 'object' || Array.isArray(vendor.files) || !Object.keys(vendor.files).length) {
    fail(`${rel(vp)}: files must be a non-empty { "dest": "src" } map`);
  }
  const buildDir = path.join(root, 'build');
  const manifests = [...MANIFEST_DIRS]
    .map((d) => path.join(buildDir, d, 'plugin.json'))
    .filter((m) => fs.existsSync(m));
  const primary = path.join(buildDir, '.claude-plugin', 'plugin.json');
  if (!manifests.includes(primary)) fail(`${rel(root)}: no build/.claude-plugin/plugin.json`);
  const name = JSON.parse(fs.readFileSync(primary, 'utf8')).name;
  return { root, name, vendor, vp, buildDir, manifests };
}

function allVendoredRoots() {
  // Plugins live at plugins/<name>/ or one category dir deeper (plugins/vendor/<name>/).
  const dirsAt = (dir) =>
    fs.existsSync(dir)
      ? fs.readdirSync(dir, { withFileTypes: true })
          .filter((e) => e.isDirectory())
          .map((e) => path.join(dir, e.name))
          .sort()
      : [];
  const top = dirsAt(path.join(repoRoot, 'plugins'));
  return top.flatMap((d) => [d, ...dirsAt(d)]).filter((d) => fs.existsSync(path.join(d, 'vendor.json')));
}

const writeJson = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');

// ---------- upstream ----------

function cloneUpstream(url, ref, dest) {
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  try {
    if (ref) {
      run('git', ['init', '-q'], dest);
      run('git', ['remote', 'add', 'origin', url], dest);
      run('git', ['fetch', '-q', '--depth', '100', 'origin', ref], dest);
      run('git', ['checkout', '-q', 'FETCH_HEAD'], dest);
    } else {
      run('git', ['clone', '-q', '--depth', '100', url, '.'], dest);
    }
  } catch (e) {
    fail(`cannot fetch upstream ${url}${ref ? ` @ ${ref}` : ''}: ${e.message.split('\n')[0]}`);
  }
  return run('git', ['rev-parse', 'HEAD'], dest).trim();
}

function upstreamHead(url) {
  try {
    return run('git', ['ls-remote', url, 'HEAD']).split('\t')[0].trim();
  } catch {
    return null;
  }
}

// ---------- staging: map → patch → overlay ----------

function assertInside(p, label) {
  const n = path.posix.normalize(p);
  if (path.posix.isAbsolute(n) || n === '..' || n.startsWith('../')) fail(`${label} escapes its root: ${p}`);
  return n;
}

function buildStaging(upstreamDir, p, staging) {
  fs.rmSync(staging, { recursive: true, force: true });
  fs.mkdirSync(staging, { recursive: true });

  for (const [destRaw, srcRaw] of Object.entries(p.vendor.files)) {
    const dest = assertInside(destRaw, 'files dest');
    const src = assertInside(srcRaw, 'files src');
    if (MANIFEST_DIRS.has(dest.split('/')[0])) fail(`files dest may not write a host manifest dir: ${dest}`);
    const from = path.join(upstreamDir, toNative(src));
    if (!fs.existsSync(from)) fail(`upstream is missing ${src} (files["${dest}"]) — update ${rel(p.vp)}`);
    fs.cpSync(from, path.join(staging, toNative(dest)), {
      recursive: true,
      filter: (s) => !EXCLUDE.has(path.basename(s)),
    });
  }

  const patchDir = path.join(p.root, 'patches');
  const patches = fs.existsSync(patchDir) ? fs.readdirSync(patchDir).filter((f) => f.endsWith('.patch')).sort() : [];
  for (const f of patches) {
    try {
      // The ceiling keeps git from discovering this repo, so the patch applies to staging alone.
      run('git', ['apply', '--whitespace=nowarn', path.join(patchDir, f)], staging, {
        GIT_CEILING_DIRECTORIES: path.dirname(staging),
      });
    } catch (e) {
      fail(`patch ${rel(path.join(patchDir, f))} does not apply to upstream — refresh it against the mapped tree:\n${(e.stderr || e.message).trim()}`);
    }
  }

  const overlayDir = path.join(p.root, 'overlay');
  for (const f of listFiles(overlayDir)) {
    const to = path.join(staging, toNative(f));
    if (fs.existsSync(to)) fail(`overlay/${f} would overwrite a mapped upstream file — express that change as a patch`);
    if (MANIFEST_DIRS.has(f.split('/')[0])) fail(`overlay may not write a host manifest dir: ${f}`);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(overlayDir, toNative(f)), to);
  }
}

function applyMirror(staging, buildDir) {
  const keep = new Set(listFiles(staging));
  for (const f of listManaged(buildDir)) {
    if (!keep.has(f)) fs.rmSync(path.join(buildDir, toNative(f)));
  }
  pruneEmptyDirs(buildDir);
  fs.mkdirSync(buildDir, { recursive: true });
  fs.cpSync(staging, buildDir, { recursive: true });
}

function pruneEmptyDirs(dir) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory() && !EXCLUDE.has(e.name)) pruneEmptyDirs(path.join(dir, e.name));
  }
  if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
}

// ---------- modes ----------

function verifyIntegrity(p) {
  if (!listManaged(p.buildDir).length) {
    console.error(`FAIL ${p.name}: no vendored files under ${rel(p.buildDir)}`);
    return false;
  }
  if (!p.vendor.treeHash) {
    console.error(`FAIL ${p.name}: treeHash not recorded in ${rel(p.vp)} — run a sync to set it`);
    return false;
  }
  if (treeHash(p.buildDir) !== p.vendor.treeHash) {
    console.error(`FAIL ${p.name}: vendored files differ from recorded treeHash — change them through patches/ or overlay/ and a sync, never in place (AGENTS.md §Boundaries). Restore with: node scripts/sync-vendored.mjs --root ${rel(p.root)} --ref ${p.vendor.commit} --force`);
    return false;
  }
  console.log(`PASS ${p.name}: vendored tree matches recorded hash`);
  return true;
}

function check(p) {
  const ok = verifyIntegrity(p);
  const head = upstreamHead(p.vendor.upstream);
  if (!head) {
    console.error(`WARN ${p.name}: cannot reach upstream ${p.vendor.upstream}`);
  } else if (head === p.vendor.commit) {
    console.log(`OK   ${p.name}: pin ${p.vendor.commit.slice(0, 12)} == upstream HEAD`);
  } else {
    console.log(`STALE ${p.name}: upstream HEAD ${head.slice(0, 12)} != pin ${p.vendor.commit.slice(0, 12)} — sync with: node scripts/sync-vendored.mjs --root ${rel(p.root)}`);
  }
  return ok;
}

function bumpVersion(v, kind) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v);
  if (!m) fail(`version "${v}" is not plain MAJOR.MINOR.PATCH — bump it manually and rerun with the new base`);
  const [maj, min, pat] = m.slice(1).map(Number);
  if (kind === 'major') return `${maj + 1}.0.0`;
  if (kind === 'patch') return `${maj}.${min}.${pat + 1}`;
  return `${maj}.${min + 1}.0`;
}

function licenseChanges(buildDir, staging) {
  return listFiles(staging).filter((f) => {
    if (!LICENSE_FILE.test(path.posix.basename(f))) return false;
    const old = path.join(buildDir, toNative(f));
    return fs.existsSync(old) && !fs.readFileSync(old).equals(fs.readFileSync(path.join(staging, toNative(f))));
  });
}

function sync(p, opts) {
  const { name } = p;
  const oldPin = p.vendor.commit;
  const oldHash = p.vendor.treeHash;
  const bootstrap = listManaged(p.buildDir).length === 0;

  if (!bootstrap && oldHash && treeHash(p.buildDir) !== oldHash && !opts.force) {
    fail(`${name}: local vendored files differ from recorded treeHash (in-place edits?). Inspect with git diff, then rerun with --force to rebuild from upstream.`);
  }

  const tmpBase = path.join(repoRoot, '.tmp', 'sync-vendored');
  const cloneDir = path.join(tmpBase, name);
  const staging = path.join(tmpBase, `${name}-staging`);

  console.log(`${name}: fetching ${p.vendor.upstream}${opts.ref ? ` @ ${opts.ref}` : ' (default branch HEAD)'} ...`);
  const newCommit = cloneUpstream(p.vendor.upstream, opts.ref, cloneDir);
  buildStaging(cloneDir, p, staging);

  // License guard: a relicense must be reviewed by a human, never rubber-stamped.
  const changed = bootstrap ? [] : licenseChanges(p.buildDir, staging);
  if (changed.length && !opts.acceptLicenseChange) {
    fail(`${name}: upstream license content changed (${changed.join(', ')}) — review it (staged under ${rel(staging)}), confirm redistribution stays permitted, update license in ${rel(p.vp)} if the family changed, then rerun with --accept-license-change.`);
  }

  const newHash = treeHash(staging);
  if (!bootstrap && newHash === oldHash) {
    applyMirror(staging, p.buildDir); // no-op unless repairing local drift under --force
    if (newCommit !== oldPin) {
      console.log(`${name}: upstream advanced to ${newCommit.slice(0, 12)} but the vendored tree is byte-identical — pin left at ${oldPin.slice(0, 12)}, no release needed.`);
    } else {
      console.log(`${name}: up to date${opts.force ? ' (local files repaired to the recorded tree)' : ''}.`);
    }
    return true;
  }

  applyMirror(staging, p.buildDir);
  p.vendor.commit = newCommit;
  p.vendor.syncedAt = new Date().toISOString().slice(0, 10);
  p.vendor.treeHash = newHash;
  writeJson(p.vp, p.vendor);

  if (bootstrap) {
    console.log(`${name}: bootstrap vendor of ${newCommit.slice(0, 12)} — version left as is.`);
  } else {
    let next;
    for (const m of p.manifests) {
      const manifest = JSON.parse(fs.readFileSync(m, 'utf8'));
      next ??= bumpVersion(manifest.version, opts.bump);
      manifest.version = next;
      writeJson(m, manifest);
    }
    console.log(`${name}: synced to ${newCommit.slice(0, 12)}; version -> ${next} (${opts.bump}) in ${p.manifests.length} manifest(s). Review the diff — amend the bump if the change severity differs.`);
  }

  if (newCommit !== oldPin) {
    try {
      const log = run('git', ['log', '--oneline', `${oldPin}..HEAD`], cloneDir).trim();
      if (log) console.log(`upstream commits since previous pin:\n${log}`);
    } catch {
      console.log('upstream commit log unavailable (previous pin outside the shallow clone).');
    }
  }
  try {
    const diffstat = run('git', ['diff', '--stat', '--', rel(p.buildDir)], repoRoot).trim();
    console.log(diffstat || '(diffstat empty — files may be untracked; see git status)');
  } catch {
    // not a git checkout (tests) — nothing to report
  }

  if (p.vendor.smoke) {
    console.log(`${name}: running smoke: ${p.vendor.smoke}`);
    try {
      execSync(p.vendor.smoke, { cwd: p.buildDir, stdio: 'inherit', shell: true });
    } catch {
      fail(`${name}: smoke command failed — synced files kept on disk for inspection; do not ship until resolved.`);
    }
  }
  return true;
}

// ---------- CLI ----------

function parseArgs(argv) {
  const opts = { roots: [], all: false, mode: 'sync', ref: null, bump: 'minor', force: false, acceptLicenseChange: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    switch (a) {
      case '--root': opts.roots.push(argv[++i]); break;
      case '--all': opts.all = true; break;
      case '--check': opts.mode = 'check'; break;
      case '--verify-integrity': opts.mode = 'verify'; break;
      case '--ref': opts.ref = argv[++i]; break;
      case '--bump': opts.bump = argv[++i]; break;
      case '--force': opts.force = true; break;
      case '--accept-license-change': opts.acceptLicenseChange = true; break;
      case '--repo': repoRoot = path.resolve(argv[++i]); break;
      default: fail(`unknown argument: ${a} (see header comment for usage)`);
    }
  }
  if (!['minor', 'patch', 'major'].includes(opts.bump)) fail('--bump must be minor|patch|major');
  if (opts.all && opts.roots.length) fail('use --root or --all, not both');
  if (!opts.all && !opts.roots.length) fail('missing --root plugins/vendor/<name> (or --all)');
  if (opts.all && opts.mode === 'sync' && opts.ref) fail('--ref only makes sense with a single --root');
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
const roots = opts.all
  ? allVendoredRoots()
  : opts.roots.map((r) => {
      const abs = path.isAbsolute(r) ? r : path.join(repoRoot, r);
      if (!fs.existsSync(abs)) fail(`no such plugin root: ${r}`);
      return abs;
    });
if (!roots.length) {
  console.log('no vendored plugins found (no plugin dir carries vendor.json).');
  process.exit(0);
}

let ok = true;
for (const root of roots) {
  const p = loadPlugin(root);
  if (opts.mode === 'verify') ok = verifyIntegrity(p) && ok;
  else if (opts.mode === 'check') ok = check(p) && ok;
  else ok = sync(p, opts) && ok;
}
process.exit(ok ? 0 : 1);
