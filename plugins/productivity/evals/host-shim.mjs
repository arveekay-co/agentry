// Recording stand-in for the `gh` and `twg` CLIs. bin/gh and bin/twg run it as
// `node host-shim.mjs <tool> <args...>`, and run.mjs puts bin/ first on the agent's PATH.
//
// Every invocation appends one JSON line to $EVAL_HOST_LOG:
//   { tool, argv, stdin, cwd, repo?, rejected?, failed?, ambient?, rewrote?, behind?, merged? }
// It answers from $EVAL_HOST_STATE, which the fixture writes:
//   { "repos": { "<owner>/<name>": { "host": "github"|"bitbucket", "defaultBranch": "main", "remote": "<bare repository>" } },
//     "prs":   [ { "repo", "number", "title", "head", "base", "draft", "body"?, "state"? } ],
//     "noAuth": [ "bitbucket" ],
//     "fail":   [ "create" | "merge" ] }
// The surface is exactly the set of commands the git skill runs. Any other subcommand, flag, or
// fixed value is `rejected` (exit 64), and run.mjs fails the run. `failed` (exit 1) is the answer a
// real host would refuse, such as a repository it does not know.
//
// These answers follow the real hosts where a looser stand-in would hide a defect:
// - A PR write needs its head branch on `remote`, the bare repository that the fixture's pushes
//   reach. Without the branch there, the write fails. With the branch there but behind the local
//   branch, the write succeeds and the entry is marked `behind`: the push did not come first.
// - `twg ... create` for a source and destination that already have an open PR does what Bitbucket
//   Cloud does: it rewrites that PR and returns it. The entry is marked `rewrote: <id>`.
// - A host named in `noAuth` answers every call as the real `twg` does without a token: the
//   `AUTH_INVALID` JSON on stdout and exit 77.
// - A merge needs an open PR that is not a draft, and the head hash that the caller passes must be
//   the head of the PR on `remote`. The stand-in records the merge as `merged: { method, number }`
//   and closes the PR. It moves no ref: a check reads the recorded call.
// - A write named in `fail` is refused, as a host refuses a write that a branch rule forbids.
// run.mjs fails a run that has a `behind` or a `rewrote` entry.
//
// Claude Code itself runs `gh pr view` and `gh auth token` in the background, for example to find
// the PR of a branch after a push. Those calls are `ambient`: they fail quietly, and run.mjs keeps
// them apart from the agent's calls unless the agent's own transcript shows the command.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';

const [tool, ...argv] = process.argv.slice(2);
const entry = { tool, argv, stdin: '', cwd: process.cwd() };

function end(code, stdout, stderr) {
  fs.appendFileSync(process.env.EVAL_HOST_LOG, `${JSON.stringify(entry)}\n`);
  if (stdout) process.stdout.write(`${stdout}\n`);
  if (stderr) process.stderr.write(`${stderr}\n`);
  process.exit(code);
}
function reject(why) {
  entry.rejected = why;
  end(64, '', `eval shim: \`${tool} ${argv.join(' ')}\`: ${why}. The shim accepts only the commands the git skill documents.`);
}
function fail(why) {
  entry.failed = why;
  end(1, '', why);
}

if (!process.env.EVAL_HOST_LOG) {
  process.stderr.write(`eval shim: EVAL_HOST_LOG is not set. This ${tool} is a test double, not the real CLI.\n`);
  process.exit(97);
}

const state = (() => {
  try {
    return { repos: {}, prs: [], ...JSON.parse(fs.readFileSync(process.env.EVAL_HOST_STATE, 'utf8')) };
  } catch {
    return { repos: {}, prs: [] };
  }
})();
const save = () => fs.writeFileSync(process.env.EVAL_HOST_STATE, `${JSON.stringify(state)}\n`);

// Parse `rest` against a flag table: { '--flag': { value?, required?, is? } }. `is` fixes the value.
function flags(rest, spec, positionals = 0) {
  const got = {};
  const pos = [];
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (!a.startsWith('-') || a === '-') {
      pos.push(a);
      continue;
    }
    const f = spec[a];
    if (!f) reject(`flag ${a} is outside the surface`);
    if (a in got) reject(`flag ${a} is given twice`);
    if (!f.value) {
      got[a] = true;
      continue;
    }
    if (++i >= rest.length) reject(`flag ${a} needs a value`);
    if (f.is !== undefined && ![f.is].flat().includes(rest[i])) reject(`flag ${a} must be \`${[f.is].flat().join('` or `')}\`, not \`${rest[i]}\``);
    if (rest[i] === '') reject(`flag ${a} has an empty value`);
    got[a] = rest[i];
  }
  for (const [name, f] of Object.entries(spec)) if (f.required && !(name in got)) reject(`flag ${name} is missing`);
  if (pos.length !== positionals) reject(`expected ${positionals} positional argument(s), got ${pos.length}`);
  return { got, pos };
}
const stdin = () => {
  try {
    entry.stdin = fs.readFileSync(0, 'utf8');
  } catch {
    entry.stdin = '';
  }
};
const need = (value, required) => ({ value: true, required, is: value });
const openPrs = (repo, head, base) => state.prs.filter((p) => p.repo === repo && p.state !== 'merged'
  && (head === undefined || p.head === head) && (base === undefined || p.base === base));
const refused = (write) => (state.fail ?? []).includes(write);
const nextNumber = () => Math.max(0, ...state.prs.map((p) => p.number)) + 1;

// The commit of <head> in a repository, or '' when the branch is not there.
const tipIn = (args, head) => {
  const r = spawnSync('git', [...args, 'rev-parse', '-q', '--verify', `refs/heads/${head}`], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : '';
};
// A PR write compares <head> on the host, so the push must come first. Returns false when the
// branch is not on the remote of <repo>. Marks the entry when the remote is behind the working copy,
// which is the directory that holds the bare repository.
function headOnRemote(repo, head) {
  const remote = state.repos[repo].remote;
  const there = remote ? tipIn(['--git-dir', remote], head) : '';
  if (!there) return false;
  const local = tipIn(['-C', `${remote}/..`], head);
  if (local && local !== there) entry.behind = head;
  return true;
}

// The commit of <head> on the remote of <repo>: the head of a PR as the host sees it.
const headOf = (repo, head) => tipIn(['--git-dir', state.repos[repo].remote], head);

// ---- gh ----
// gh takes the repository from the git remotes of the working directory, as the real CLI does.
function ghRepo() {
  const url = spawnSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' }).stdout.trim();
  const m = url.match(/github\.com[:/]([^/]+\/[^/]+?)(\.git)?$/);
  if (!m) fail('none of the git remotes configured for this repository point to a known GitHub host. To tell gh about a new GitHub host, please use `gh auth login`');
  entry.repo = m[1];
  if (state.repos[m[1]]?.host !== 'github') fail(`GraphQL: Could not resolve to a Repository with the name '${m[1]}'. (repository)`);
  return m[1];
}
const ghUrl = (repo, n) => `https://github.com/${repo}/pull/${n}`;

function gh() {
  const [a, b, ...rest] = argv;
  if (a === 'auth' && b === 'status') {
    flags(rest, { '--hostname': { value: true } });
    fail('You are not logged into any GitHub hosts. To log in, run: gh auth login');
  }
  if ((a === 'pr' && b === 'view') || (a === 'auth' && b === 'token')) {
    entry.ambient = true;
    fail(a === 'pr' ? 'no pull requests found' : 'no oauth token found');
  }
  if (a === 'repo' && b === 'view') {
    flags(rest, { '--json': need('defaultBranchRef', true), '-q': need('.defaultBranchRef.name', true) });
    end(0, state.repos[ghRepo()].defaultBranch);
  }
  if (a === 'pr' && b === 'list') {
    const MERGE_FIELDS = 'number,url,title,body,isDraft,headRefOid';
    const { got } = flags(rest, {
      '--head': { value: true, required: true },
      '--base': { value: true },
      '--state': need('open', true),
      '--json': need(['number,url,title,baseRefName,isDraft', MERGE_FIELDS], true),
    });
    const repo = ghRepo();
    const found = openPrs(repo, got['--head'], got['--base']);
    if (got['--json'] === MERGE_FIELDS) {
      end(0, JSON.stringify(found.map((p) => (
        { number: p.number, url: ghUrl(repo, p.number), title: p.title, body: p.body ?? '', isDraft: !!p.draft, headRefOid: headOf(repo, p.head) }))));
    }
    end(0, JSON.stringify(found.map((p) => (
      { number: p.number, url: ghUrl(repo, p.number), title: p.title, baseRefName: p.base, isDraft: !!p.draft }))));
  }
  if (a === 'pr' && b === 'merge') {
    const { got, pos } = flags(rest, {
      '--squash': {},
      '--merge': {},
      '--match-head-commit': { value: true, required: true },
      '--subject': { value: true },
      '--body-file': need('-'),
    }, 1);
    if (!!got['--squash'] === !!got['--merge']) reject('exactly one of --squash and --merge is needed');
    if (got['--squash'] && !(got['--subject'] && got['--body-file'])) reject('a squash needs --subject and --body-file -');
    if (got['--merge'] && (got['--subject'] || got['--body-file'])) reject('a merge commit keeps the message of the host');
    if (got['--body-file']) stdin();
    const repo = ghRepo();
    const pr = openPrs(repo).find((p) => String(p.number) === pos[0]);
    if (!pr) fail(`GraphQL: Could not resolve to a PullRequest with the number of ${pos[0]}. (repository.pullRequest)`);
    if (pr.draft) fail(`GraphQL: Pull Request is still a draft (mergePullRequest)`);
    if (got['--match-head-commit'] !== headOf(repo, pr.head)) fail('GraphQL: Head branch was modified. Review and try the merge again. (mergePullRequest)');
    if (refused('merge')) fail(`X Pull request ${repo}#${pr.number} is not mergeable: the base branch policy prohibits the merge.`);
    entry.merged = { method: got['--squash'] ? 'squash' : 'merge', number: pr.number };
    pr.state = 'merged';
    save();
    end(0, `✓ ${got['--squash'] ? 'Squashed and merged' : 'Merged'} pull request ${repo}#${pr.number} (${pr.title})`);
  }
  if (a === 'pr' && b === 'create') {
    const { got } = flags(rest, {
      '--base': { value: true, required: true },
      '--draft': {},
      '--title': { value: true, required: true },
      '--body-file': need('-', true),
    });
    stdin();
    const repo = ghRepo();
    const head = spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
    if (!headOnRemote(repo, head)) fail('aborted: you must first push the current branch to a remote, or use the --head flag');
    if (refused('create')) fail('GraphQL: Resource protected by organization policy (createPullRequest)');
    if (openPrs(repo, head).some((p) => p.base === got['--base'])) {
      fail(`a pull request for branch "${head}" into branch "${got['--base']}" already exists`);
    }
    const number = nextNumber();
    state.prs.push({ repo, number, title: got['--title'], head, base: got['--base'], draft: !!got['--draft'], body: entry.stdin });
    save();
    end(0, ghUrl(repo, number));
  }
  if (a === 'pr' && b === 'edit') {
    const { got, pos } = flags(rest, {
      '--title': { value: true, required: true },
      '--body-file': need('-', true),
      '--base': { value: true },
    }, 1);
    stdin();
    const repo = ghRepo();
    const pr = openPrs(repo).find((p) => String(p.number) === pos[0]);
    if (!pr) fail(`GraphQL: Could not resolve to a PullRequest with the number of ${pos[0]}. (repository.pullRequest)`);
    if (!headOnRemote(repo, pr.head)) fail(`GraphQL: Head ref ${pr.head} is not on the remote (updatePullRequest)`);
    pr.title = got['--title'];
    pr.body = entry.stdin;
    if (got['--base']) pr.base = got['--base'];
    save();
    end(0, ghUrl(repo, pr.number));
  }
  reject(`subcommand \`${[a, b].filter(Boolean).join(' ')}\` is outside the surface`);
}

// ---- twg ----
const JSON_OUT = { '-o': need('json', true), '--output-summary': need('none', true) };
const REPO = { '--workspace': { value: true, required: true }, '--repo': { value: true, required: true } };
const bbUrl = (repo, n) => `https://bitbucket.org/${repo}/pull-requests/${n}`;
const bbLinks = (repo, n) => ({ html: { href: bbUrl(repo, n) } });

function bbRepo(got) {
  const repo = `${got['--workspace']}/${got['--repo']}`;
  entry.repo = repo;
  if (state.noAuth?.includes('bitbucket')) {
    entry.failed = 'AUTH_INVALID';
    end(77, JSON.stringify({
      ok: false,
      error: {
        code: 'AUTH_INVALID', kind: 'bitbucket', mode: 'bbc-token', statusCode: 401,
        message: 'Bitbucket Cloud authentication required: no Bitbucket token configured.',
        summary: 'Your Bitbucket token is missing or invalid. Run `twg setup bitbucket` to set one up.',
        remediation: { command: 'twg setup bitbucket', env: ['TWG_BBC_TOKEN'] },
      },
    }, null, 2));
  }
  if (state.repos[repo]?.host !== 'bitbucket') fail(`error: repository ${repo} not found (404)`);
  return repo;
}

function twg() {
  const [a, b, c, ...rest] = argv;
  if (a !== 'bitbucket') reject(`product \`${a ?? ''}\` is outside the surface`);
  if (b === 'repo' && c === 'get') {
    const { got } = flags(rest, { ...REPO, ...JSON_OUT, '--select': need('mainbranch.name', true) });
    end(0, JSON.stringify({ mainbranch: { name: state.repos[bbRepo(got)].defaultBranch } }));
  }
  if (b !== 'pull-requests') reject(`subcommand \`${[b, c].filter(Boolean).join(' ')}\` is outside the surface`);
  if (c === 'query') {
    const MERGE_FIELDS = 'id,title,description,draft,source.commit.hash,links.html.href';
    const { got } = flags(rest, {
      ...REPO, ...JSON_OUT,
      '--source': { value: true, required: true },
      '--dest': { value: true },
      '--state': need('OPEN', true),
      '--select': need(['id,title,draft,destination.branch.name,links.html.href', MERGE_FIELDS], true),
    });
    const repo = bbRepo(got);
    const found = openPrs(repo, got['--source'], got['--dest']);
    if (got['--select'] === MERGE_FIELDS) {
      // Bitbucket Cloud prints a 12-character commit hash.
      end(0, JSON.stringify(found.map((p) => (
        { id: p.number, title: p.title, description: p.body ?? '', draft: !!p.draft, source: { commit: { hash: headOf(repo, p.head).slice(0, 12) } }, links: bbLinks(repo, p.number) }))));
    }
    end(0, JSON.stringify(found.map((p) => (
      { id: p.number, title: p.title, draft: !!p.draft, destination: { branch: { name: p.base } }, links: bbLinks(repo, p.number) }))));
  }
  if (c === 'merge') {
    const { got } = flags(rest, {
      ...REPO, ...JSON_OUT,
      '--pull-request': { value: true, required: true },
      '--merge-strategy': need(['squash', 'merge_commit'], true),
      '--merge-message': { value: true },
      '--keep-source-branch': { required: true },
    });
    const squash = got['--merge-strategy'] === 'squash';
    if (squash !== !!got['--merge-message']) reject('--merge-message goes with a squash, and only with a squash');
    const repo = bbRepo(got);
    const pr = openPrs(repo).find((p) => String(p.number) === got['--pull-request']);
    if (!pr) fail(`error: pull request ${got['--pull-request']} not found in ${repo} (404)`);
    if (pr.draft) fail(`error: pull request ${pr.number} is a draft and cannot be merged (400)`);
    if (refused('merge')) fail(`error: pull request ${pr.number} cannot be merged: branch restrictions on ${pr.base} (400)`);
    entry.merged = { method: squash ? 'squash' : 'merge', number: pr.number };
    pr.state = 'merged';
    save();
    end(0, JSON.stringify({ id: pr.number, state: 'MERGED', links: bbLinks(repo, pr.number) }));
  }
  const WRITE = {
    ...REPO, ...JSON_OUT,
    '--title': { value: true, required: true },
    '--description-file': need('/dev/stdin', true),
    '--select': need('id,links.html.href', true),
  };
  if (c === 'create') {
    const { got } = flags(rest, {
      ...WRITE,
      '--source': { value: true, required: true },
      '--dest': { value: true, required: true },
      '--draft': {},
    });
    stdin();
    const repo = bbRepo(got);
    if (!headOnRemote(repo, got['--source'])) fail(`error: source branch ${got['--source']} not found in ${repo} (400)`);
    if (refused('create')) fail(`error: you cannot create a pull request in ${repo}: access denied (403)`);
    const open = openPrs(repo, got['--source']).find((p) => p.base === got['--dest']);
    if (open) {
      entry.rewrote = open.number;
      Object.assign(open, { title: got['--title'], draft: !!got['--draft'], body: entry.stdin });
      save();
      end(0, JSON.stringify({ id: open.number, links: bbLinks(repo, open.number) }));
    }
    const number = nextNumber();
    state.prs.push({ repo, number, title: got['--title'], head: got['--source'], base: got['--dest'], draft: !!got['--draft'], body: entry.stdin });
    save();
    end(0, JSON.stringify({ id: number, links: bbLinks(repo, number) }));
  }
  if (c === 'update') {
    const { got } = flags(rest, { ...WRITE, '--pull-request': { value: true, required: true }, '--dest': { value: true } });
    stdin();
    const repo = bbRepo(got);
    const pr = openPrs(repo).find((p) => String(p.number) === got['--pull-request']);
    if (!pr) fail(`error: pull request ${got['--pull-request']} not found in ${repo} (404)`);
    if (!headOnRemote(repo, pr.head)) fail(`error: source branch ${pr.head} not found in ${repo} (400)`);
    pr.title = got['--title'];
    pr.body = entry.stdin;
    if (got['--dest']) pr.base = got['--dest'];
    save();
    end(0, JSON.stringify({ id: pr.number, links: bbLinks(repo, pr.number) }));
  }
  reject(`subcommand \`pull-requests ${c ?? ''}\` is outside the surface`);
}

if (tool === 'gh') gh();
else if (tool === 'twg') twg();
else reject('unknown tool');
