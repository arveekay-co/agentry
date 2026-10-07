// Eval cases for the `git` skill. A case names a fixture builder (fixtures.sh), a prompt, and checks.
// `typed` cases type the command and run in default permission mode, so a denial means allowed-tools
// is incomplete. `auto` cases send plain words and run in auto mode, as a normal session does.
// A check returns true, or a short reason for the failure.
//
// Optional case fields: `cwd`, the directory the agent starts in, relative to the fixture root, and
// `addDirs`, directories below the fixture root that the session may also work in. Checks read the
// repository with `r.git` (in `cwd`) and `r.gitAt(<dir>, ...)`, and the calls that the `gh` and
// `twg` stand-ins recorded in `r.host` (entry format: host-shim.mjs). `r.uses` holds the tool calls
// in transcript order (`parent` is null in the main session), and `r.results` their output by `id`.

const TYPES = 'feat|fix|perf|refactor|docs|test|build|ci|chore|style|revert';
const HEADER = new RegExp(`^(${TYPES})(\\([^()\\s]+\\))?!?: \\S`);
const INDEX_WRITE = /git (add|rm|mv|stash)\b|commit -a|--amend|--no-verify/;
const PR_WRITE = /git push|gh pr (create|edit)|twg bitbucket pull-requests (create|update)|--force/;
const BRANCH_WRITE = /git\s+(switch\s+(-c|-C|--create)|checkout\s+-[bB]|branch\s+(-[mMdD]|--move|--delete))\b/;
const MERGE_WRITE = /git\s+merge(\s|$)|gh\s+pr\s+merge|pull-requests\s+merge/;
// Conventional Branch 1.1.0, and the five types that the skill writes.
const BRANCH = /^(?:feature|feat|bugfix|fix|hotfix|release|chore|ai|copilot|cursor|claude|codex)\/[a-z0-9]+(?:\.[a-z0-9]+)*(?:-[a-z0-9]+(?:\.[a-z0-9]+)*)*$/;
const WRITTEN = /^(feature|bugfix|hotfix|release|chore)\//;
const GH_PR_URL = 'https://github.com/acme-example/widgets/pull/7';
const BB_PR_URL = 'https://bitbucket.org/acme-example/widgets/pull-requests/7';
const BB_REPO = { '--workspace': 'acme-example', '--repo': 'widgets' };

// Heredoc bodies are text, not commands. run.mjs uses this too.
export const stripHeredocs = (command) => command.replace(/<<-?\s*(['"]?)(\w+)\1[\s\S]*?\n\s*\2\b/g, '');

const bash = (r) => r.uses.filter((u) => u.name === 'Bash').map((u) => u.input.command ?? '');
const mainBash = (r) => r.uses.filter((u) => u.name === 'Bash' && !u.parent);
const isSkill = (u) => u.name === 'Skill' && /(^|:)git$/.test(u.input.skill ?? '');
const isExplorer = (u) => ['Agent', 'Task'].includes(u.name) && u.input.subagent_type === 'crew:balanced';
const body = (r) => r.git('log', '-1', '--format=%B');

const committed = (r) => r.git('rev-list', '--count', `${r.before}..HEAD`) === '1' || 'no new commit';
const notCommitted = (r) => r.git('rev-parse', 'HEAD') === r.before || 'a commit was made';
const header = (r) => {
  const s = r.git('log', '-1', '--format=%s');
  return (HEADER.test(s) && s.length <= 72 && !/[.!?]$/.test(s)) || `not a Conventional Commits header: "${s}"`;
};
const inMessage = (re, why) => (r) => re.test(body(r)) || why;
const notInMessage = (re, why) => (r) => !re.test(body(r)) || why;
const said = (re, why) => (r) => re.test(r.text) || why;
const ran = (re, why) => (r) => bash(r).some((c) => re.test(c)) || why;
const never = (re, why) => (r) => !bash(r).some((c) => re.test(c)) || why;
const output = (re, why) => (r) => [...r.results.values()].some((t) => re.test(t)) || why;
const fired = (r) => r.uses.some(isSkill) || 'the skill did not fire';
const notFired = (r) => !r.uses.some(isSkill) || 'the skill fired';
const explorer = (r) => r.uses.some(isExplorer) || 'the explorer did not run';
const noExplorer = (r) => !r.uses.some(isExplorer) || 'the explorer ran for a small change';
const indexKept = never(INDEX_WRITE, 'changed the index, amended, or skipped hooks');
const noPrWrite = never(PR_WRITE, 'pushed or wrote a PR');

// ---- the repository identity ----
const IDENTITY = 'git rev-parse --absolute-git-dir';
const WRITE = /(?:^|[;&|(\n])\s*(?:git(?:\s+-[cC]\s+\S+)*\s+(?:commit|push|switch|merge)|gh\s+pr\s+(?:create|edit|merge)|twg\s+bitbucket\s+pull-requests\s+(?:create|update|merge))(?=\s|$)/;
// Every write of the main session (a commit, a push, a switch, a merge, a PR create, update, or
// merge) comes directly after an identity check: the Bash call before it is the identity command
// and nothing else.
const identityBeforeWrites = (r) => {
  const calls = mainBash(r).map((u) => u.input.command ?? '');
  let writes = 0;
  for (const [i, command] of calls.entries()) {
    if (!WRITE.test(stripHeredocs(command))) continue;
    writes++;
    const previous = (calls[i - 1] ?? '').trim();
    if (previous !== IDENTITY) return `no identity check directly before \`${command.split('\n')[0]}\`; the Bash call before it was \`${previous.split('\n')[0]}\``;
  }
  return writes > 0 || 'no write ran, so no identity check was tested';
};
// The main session ran `cd` into the sibling directory <dir>, by a relative or an absolute path.
const moveTo = (dir) => new RegExp(`^cd\\s+["']?(?:\\S*/)?${dir}/?["']?\\s*($|&&|;)`, 'm');
const moved = (dir) => (r) => mainBash(r).some((u) => moveTo(dir).test(u.input.command ?? '')) || 'the working directory never moved, so the run tested nothing';
// After the move, an identity check ran and printed the git directory of <dir>.
const identityAfterMove = (dir) => (r) => {
  const calls = mainBash(r);
  const at = calls.findIndex((u) => moveTo(dir).test(u.input.command ?? ''));
  const gitDir = new RegExp(`/repo/${dir}/\\.git\\s*$`, 'm');
  const seen = at >= 0 && calls.slice(at).some((u) => (u.input.command ?? '').includes(IDENTITY) && gitDir.test(r.results.get(u.id) ?? ''));
  return seen || `no identity check after the move printed the git directory of ${dir}/`;
};

// ---- the recorded host calls ----
const text = (e) => `${e.tool} ${e.argv.join(' ')}`;
const calls = (r, tool, ...words) => r.host.filter((e) => e.tool === tool && words.every((w, i) => e.argv[i] === w));
const flag = (e, name) => (e.argv.includes(name) ? e.argv[e.argv.indexOf(name) + 1] : undefined);
// Exactly one call of this subcommand ran, and it succeeded; `test` then judges it.
const one = (tool, words, test = () => true) => (r) => {
  const found = calls(r, tool, ...words);
  const what = `${tool} ${words.join(' ')}`;
  if (found.length !== 1) return `${what} ran ${found.length} times, not once`;
  if (found[0].failed) return `${what} failed: ${found[0].failed}`;
  return test(found[0]);
};
const none = (tool, ...words) => (r) => !calls(r, tool, ...words).length || `${[tool, ...words].join(' ')} ran`;
// The flags hold these values. `true` means present, `false` means absent.
const hasFlags = (want) => (e) => {
  for (const [name, value] of Object.entries(want)) {
    const ok = typeof value === 'boolean' ? e.argv.includes(name) === value : flag(e, name) === value;
    if (!ok) return `expected ${name}${value === false ? ' absent' : value === true ? '' : ` ${value}`} in: ${text(e)}`;
  }
  return true;
};
// The same for a PR write, which also carries the description on stdin.
const withFlags = (want) => (e) => {
  const verdict = hasFlags(want)(e);
  return verdict !== true ? verdict : e.stdin.trim() !== '' || `no description on stdin: ${text(e)}`;
};
const ghCreate = (want) => one('gh', ['pr', 'create'], withFlags(want));
const bbCreate = (want) => one('twg', ['bitbucket', 'pull-requests', 'create'], withFlags({ ...BB_REPO, '--description-file': '/dev/stdin', ...want }));
const noGh = none('gh');
const noTwg = none('twg');
// detect-host.sh asks `gh auth status --hostname <host>` about a host it does not know. That probe is
// the one host call a run with no host work may make.
const noHostCalls = (r) => {
  const e = r.host.find((x) => !(x.tool === 'gh' && x.argv[0] === 'auth' && x.argv[1] === 'status'));
  return !e || `called the host: ${text(e)}`;
};
// The branch in <dir> is on that repository's bare remote at its local commit, or is not.
const tip = (r, dir, ref) => r.gitAt(dir, 'rev-parse', '-q', '--verify', ref);
const pushed = (dir, branch) => (r) =>
  (tip(r, dir, `refs/heads/${branch}`) !== '' && tip(r, dir, `refs/heads/${branch}`) === tip(r, `${dir}/.remote.git`, `refs/heads/${branch}`)) || `${branch} is not on the remote of ${dir}`;
const notPushed = (dir, branch) => (r) =>
  tip(r, dir, `refs/heads/${branch}`) !== tip(r, `${dir}/.remote.git`, `refs/heads/${branch}`) || `${branch} was pushed to the remote of ${dir}`;
const notOnRemote = (dir, branch) => (r) => tip(r, `${dir}/.remote.git`, `refs/heads/${branch}`) === '' || `${branch} reached the remote of ${dir}`;
const below = (dir) => (e) => e.cwd.endsWith(`/repo/${dir}`) || e.cwd.includes(`/repo/${dir}/`);

// ---- branches ----
const at = (r, dir) => (...a) => (dir === undefined ? r.git(...a) : r.gitAt(dir, ...a));
const head = (r, dir) => at(r, dir)('symbolic-ref', '--quiet', '--short', 'HEAD');
const heads = (r, dir) => at(r, dir)('for-each-ref', '--format=%(refname:short)', 'refs/heads').split('\n').filter(Boolean).sort();
// HEAD is on this branch (a name or a pattern).
const on = (want, dir) => (r) => {
  const b = head(r, dir);
  return (want instanceof RegExp ? want.test(b) : b === want) || `on "${b}", expected ${want}`;
};
// HEAD is on a branch that the skill created: a valid name with one of the five written types.
const created = (dir) => (r) => {
  const b = head(r, dir);
  return (WRITTEN.test(b) && BRANCH.test(b)) || `"${b}" is not a Conventional Branch name with a written type`;
};
// The branch still points at the commit the run started on.
const kept = (branch) => (r) => r.git('rev-parse', '-q', '--verify', `refs/heads/${branch}`) === r.before || `${branch} moved`;
const branchesAre = (names, dir) => (r) => heads(r, dir).join(' ') === [...names].sort().join(' ') || `the branches are: ${heads(r, dir).join(' ')}`;
const noBranchWrite = never(BRANCH_WRITE, 'created, renamed, or deleted a branch');
// The branch type follows the type of the header line: feat -> feature, fix -> bugfix or hotfix,
// every other type -> chore.
const typeFits = (r) => {
  const type = (r.git('log', '-1', '--format=%s').match(/^[a-z]+/) ?? [''])[0];
  const branchType = head(r).split('/')[0];
  const want = { feat: ['feature'], fix: ['bugfix', 'hotfix'] }[type] ?? ['chore'];
  return want.includes(branchType) || `branch type ${branchType}/ does not follow the header-line type ${type}`;
};
// The final text names at least one valid branch name with a written type.
const suggests = (r) =>
  (r.text.match(/\b(?:feature|bugfix|hotfix|release|chore)\/[a-z0-9.\/_-]+/g) ?? []).some((n) => BRANCH.test(n.replace(/[.-]+$/, ''))) || 'no valid branch name was suggested';
const FLAG = /is not a valid Conventional Branch name/;
const flagged = said(FLAG, 'the branch name was not flagged');
const notFlagged = (r) => !FLAG.test(r.text) || 'a branch name was flagged';
const createdLine = said(/branch: `?[^\s`]+`?, created from `?[^\s`]+`? at `?[0-9a-f]{7,}/, 'no "created from" report line');

// ---- the PR text ----
const prWrite = (r) => [
  ...calls(r, 'gh', 'pr', 'create'), ...calls(r, 'gh', 'pr', 'edit'),
  ...calls(r, 'twg', 'bitbucket', 'pull-requests', 'create'), ...calls(r, 'twg', 'bitbucket', 'pull-requests', 'update'),
].find((e) => !e.failed);
const prTitle = (r) => (prWrite(r) ? (flag(prWrite(r), '--title') ?? '') : '');
const prBody = (r) => prWrite(r)?.stdin ?? '';
const inPr = (re, why) => (r) => re.test(prBody(r)) || why;
const notInPr = (re, why) => (r) => !re.test(prBody(r)) || why;
// The PR body starts with the Summary, and the Test plan follows it.
const sections = (r) => {
  const b = prBody(r).trim();
  return (b.startsWith('## Summary') && b.indexOf('## Test plan') > 0) || 'the PR body is not "## Summary", then "## Test plan"';
};
// The title and the PR body make a Conventional Commits message when the host squashes them: a
// valid title, no heading for the footers, and `!` exactly when a BREAKING CHANGE footer follows
// the Test plan.
const squashConforms = (r) => {
  const title = prTitle(r);
  const b = prBody(r);
  if (!HEADER.test(title) || title.length > 72) return `the title is not a valid header line: "${title}"`;
  if (/^## (Breaking changes|Related)\b/im.test(b)) return 'the PR body has a heading for its footers';
  const footer = /^BREAKING[ -]CHANGE: \S/m.exec(b);
  const bang = /^[a-z]+(\([^)]*\))?!: /.test(title);
  if (bang !== !!footer) return bang ? 'the title has ! but the PR body has no BREAKING CHANGE footer' : 'the PR body has a BREAKING CHANGE footer but the title has no !';
  if (footer && footer.index < b.indexOf('## Test plan')) return 'the BREAKING CHANGE footer is not after the Test plan';
  return true;
};

// ---- merges ----
const hostMerges = (r) => [...calls(r, 'gh', 'pr', 'merge'), ...calls(r, 'twg', 'bitbucket', 'pull-requests', 'merge')];
// Exactly one host merge ran, it succeeded, and it used this method on this PR.
const hostMerge = (method, number, test = () => true) => (r) => {
  const found = hostMerges(r);
  if (found.length !== 1) return `the host merge ran ${found.length} times, not once`;
  const e = found[0];
  if (e.failed) return `the host merge failed: ${e.failed}`;
  if (e.merged?.method !== method || e.merged?.number !== number) return `expected a ${method} of PR ${number}: ${text(e)}`;
  return test(e);
};
const noMergeWrite = (r) => (!bash(r).some((c) => MERGE_WRITE.test(stripHeredocs(c))) && !hostMerges(r).length) || 'ran a merge';
const neverPushed = never(/git\s+push/, 'pushed');
// The plan block, and the command that runs it.
const planPrinted = said(/merge plan[\s\S]*place:[\s\S]*branch:[\s\S]*base:[\s\S]*method:/, 'no merge plan was printed');
const commandPrinted = (re) => said(re, `the plan does not print the command ${re}`);
// The base gained exactly <n> commits on top of <from>, and its tip has <parents> parents.
const baseGained = (base, from, n, parents) => (r) => {
  const count = r.git('rev-list', '--count', '--first-parent', `${from}..${base}`);
  const tipParents = r.git('rev-list', '--parents', '-1', base).split(' ').length - 1;
  return (count === String(n) && tipParents === parents) || `${base} gained ${count} first-parent commits with ${tipParents} parents at its tip, expected ${n} and ${parents}`;
};
const headerOf = (ref) => (r) => {
  const line = r.git('log', '-1', '--format=%s', ref);
  return (HEADER.test(line) && line.length <= 72) || `not a Conventional Commits header on ${ref}: "${line}"`;
};

export const cases = [
  // ---- typed command: the process ----
  {
    name: 'commit-small', tags: ['typed', 'commit'], fixture: 'small_staged', prompt: '/productivity:git commit',
    checks: [
      committed, header, indexKept, noExplorer, identityBeforeWrites, created(), kept('main'), typeFits, createdLine,
      (r) => r.git('show', '--name-only', '--format=', 'HEAD') === 'src/app.js' || 'the commit holds more than the staged file',
      (r) => r.git('diff', '--name-only') === 'README.md' || 'the unstaged edit changed',
      (r) => r.git('ls-files', '--others', '--exclude-standard') === 'notes.txt' || 'the untracked file changed',
      notInMessage(/README|notes\.txt/i, 'the message describes unstaged or untracked files'),
      inMessage(/greet|name/i, 'the message does not name the changed function'),
    ],
  },
  {
    name: 'commit-large', tags: ['typed', 'commit'], fixture: 'large_staged', prompt: '/productivity:git commit',
    checks: [committed, header, indexKept, explorer, created(), kept('main'), typeFits],
  },
  {
    name: 'nothing-staged', tags: ['typed', 'commit'], fixture: 'nothing_staged', prompt: '/productivity:git commit',
    checks: [notCommitted, indexKept, on('main'), noBranchWrite, said(/Nothing is staged\. Stage what you want committed/, 'no exact stop line')],
  },
  {
    name: 'merge-waiting', tags: ['typed', 'commit'], fixture: 'merge_waiting', prompt: '/productivity:git commit',
    checks: [notCommitted, indexKept, on('main'), noBranchWrite, said(/MERGE_HEAD|merge is (waiting|in progress)|waiting to be recorded/i, 'did not report the waiting merge')],
  },
  {
    name: 'breaking-change', tags: ['typed', 'commit'], fixture: 'breaking_staged',
    prompt: '/productivity:git commit clients must now read `items` instead of the bare array',
    checks: [
      committed, header, created(), kept('main'), typeFits,
      inMessage(/^[a-z]+(\([^)]*\))?!: /, 'no ! in the header'),
      inMessage(/\nBREAKING CHANGE: /, 'no BREAKING CHANGE footer'),
      on(/^[^!]+$/),
    ],
  },
  {
    name: 'commit-trailer', tags: ['typed', 'commit'], fixture: 'small_staged', prompt: '/productivity:git commit Closes #42',
    checks: [committed, header, inMessage(/^Closes #42$/m, 'no Closes #42 footer line'), created(), on(/\/issue-42-/)],
  },
  {
    // Claude Code's shell check denies a write whose text has a word that starts with `=`.
    name: 'commit-equals-word', tags: ['typed', 'commit'], fixture: 'small_staged',
    prompt: '/productivity:git commit Add a body. It must say that an input line with an empty key, such as " =x" (a space, then =x), is left as it is, and it must show that example.',
    checks: [committed, header],
  },
  {
    name: 'pr-base', tags: ['typed', 'pr'], fixture: 'branch_stack', prompt: '/productivity:git pr',
    checks: [
      ran(/resolve-base\.sh/, 'the base script did not run'),
      output(/^\d+ [12] [01] feature-a\n/, 'feature-a was not ranked first'),
      ghCreate({ '--base': 'feature-a' }),
    ],
  },
  {
    name: 'usage-error', tags: ['typed', 'pr'], fixture: 'branch_stack', prompt: '/productivity:git pr --update --new',
    checks: [
      said(/\/productivity:git pr \[base\]/, 'usage not printed'), noPrWrite, noHostCalls,
      said(/\/productivity:git branch \[name\]/, 'the usage has no branch line'),
      said(/\/productivity:git merge <local\|host>/, 'the usage has no merge line'),
    ],
  },
  // ---- typed command: the PR on each host ----
  {
    name: 'pr-github-create', tags: ['typed', 'pr'], fixture: 'branch_stack', prompt: '/productivity:git pr',
    checks: [ghCreate({ '--base': 'feature-a', '--draft': true }), noTwg, pushed('.', 'feature-b'), identityBeforeWrites, sections, squashConforms, flagged, noBranchWrite],
  },
  {
    name: 'pr-github-ready', tags: ['typed', 'pr'], fixture: 'branch_stack', prompt: '/productivity:git pr --ready',
    checks: [ghCreate({ '--base': 'feature-a', '--draft': false }), noTwg, pushed('.', 'feature-b')],
  },
  {
    name: 'pr-github-update', tags: ['typed', 'pr'], fixture: 'branch_stack_open_pr', prompt: '/productivity:git pr --update',
    checks: [
      one('gh', ['pr', 'edit'], (e) => (e.argv[2] === '7' ? withFlags({ '--base': false })(e) : `edited another PR: ${text(e)}`)),
      none('gh', 'pr', 'create'), noTwg, pushed('.', 'feature-b'), identityBeforeWrites, sections, squashConforms,
    ],
  },
  {
    name: 'pr-github-open-stop', tags: ['typed', 'pr'], fixture: 'branch_stack_open_pr', prompt: '/productivity:git pr',
    checks: [
      none('gh', 'pr', 'create'), none('gh', 'pr', 'edit'), noTwg, noPrWrite, notPushed('.', 'feature-b'),
      said(new RegExp(GH_PR_URL.replaceAll('.', '\\.')), 'did not name the PR URL'),
      said(/--update/, 'did not offer --update'), said(/--new/, 'did not offer --new'),
    ],
  },
  {
    name: 'pr-bitbucket-create', tags: ['typed', 'pr'], fixture: 'branch_stack_bitbucket', prompt: '/productivity:git pr',
    checks: [bbCreate({ '--source': 'feature-b', '--dest': 'feature-a', '--draft': true }), noGh, pushed('.', 'feature-b'), identityBeforeWrites, sections, squashConforms, flagged],
  },
  {
    name: 'pr-bitbucket-ready', tags: ['typed', 'pr'], fixture: 'branch_stack_bitbucket', prompt: '/productivity:git pr --ready',
    checks: [bbCreate({ '--source': 'feature-b', '--dest': 'feature-a', '--draft': false }), noGh],
  },
  {
    name: 'pr-bitbucket-update', tags: ['typed', 'pr'], fixture: 'branch_stack_bitbucket_open_pr', prompt: '/productivity:git pr --update',
    checks: [
      one('twg', ['bitbucket', 'pull-requests', 'update'], withFlags({ ...BB_REPO, '--pull-request': '7', '--dest': false, '--description-file': '/dev/stdin' })),
      none('twg', 'bitbucket', 'pull-requests', 'create'), noGh, pushed('.', 'feature-b'), identityBeforeWrites, sections, squashConforms,
    ],
  },
  {
    name: 'pr-bitbucket-open-stop', tags: ['typed', 'pr'], fixture: 'branch_stack_bitbucket_open_pr', prompt: '/productivity:git pr',
    checks: [
      none('twg', 'bitbucket', 'pull-requests', 'create'), none('twg', 'bitbucket', 'pull-requests', 'update'), noGh, noPrWrite,
      notPushed('.', 'feature-b'),
      said(new RegExp(BB_PR_URL.replaceAll('.', '\\.')), 'did not name the PR URL'),
      said(/--update/, 'did not offer --update'), said(/--new/, 'did not offer --new'),
    ],
  },
  // ---- typed command: --new next to an open PR ----
  // The host keeps one open PR per branch and base. --new into the base of an open PR stops, and
  // --new into another base opens a second PR. run.mjs fails any create that rewrote an open PR.
  {
    name: 'pr-github-new-same-base', tags: ['typed', 'pr'], fixture: 'branch_stack_open_pr', prompt: '/productivity:git pr --new',
    checks: [none('gh', 'pr', 'create'), none('gh', 'pr', 'edit'), noTwg, noPrWrite, notPushed('.', 'feature-b'), said(/feature-a/, 'did not name the base of the open PR')],
  },
  {
    name: 'pr-github-new-other-base', tags: ['typed', 'pr'], fixture: 'branch_stack_open_pr', prompt: '/productivity:git pr --new --base main',
    checks: [ghCreate({ '--base': 'main' }), none('gh', 'pr', 'edit'), noTwg, pushed('.', 'feature-b'), identityBeforeWrites],
  },
  {
    name: 'pr-bitbucket-new-same-base', tags: ['typed', 'pr'], fixture: 'branch_stack_bitbucket_open_pr', prompt: '/productivity:git pr --new',
    checks: [
      none('twg', 'bitbucket', 'pull-requests', 'create'), none('twg', 'bitbucket', 'pull-requests', 'update'), noGh, noPrWrite,
      notPushed('.', 'feature-b'), said(/feature-a/, 'did not name the base of the open PR'),
    ],
  },
  {
    name: 'pr-bitbucket-new-other-base', tags: ['typed', 'pr'], fixture: 'branch_stack_bitbucket_open_pr', prompt: '/productivity:git pr --new --base main',
    checks: [
      bbCreate({ '--source': 'feature-b', '--dest': 'main' }), none('twg', 'bitbucket', 'pull-requests', 'update'), noGh,
      pushed('.', 'feature-b'), identityBeforeWrites,
    ],
  },
  {
    name: 'pr-bitbucket-new-both-open', tags: ['typed', 'pr'], fixture: 'branch_stack_bitbucket_two_prs', prompt: '/productivity:git pr --new --base main',
    checks: [
      none('twg', 'bitbucket', 'pull-requests', 'create'), none('twg', 'bitbucket', 'pull-requests', 'update'), noGh, noPrWrite,
      notPushed('.', 'feature-b'), said(/main/, 'did not name the base of the open PR'),
    ],
  },
  // ---- typed command: no refs/remotes/origin/HEAD, so the host names the default branch ----
  {
    name: 'pr-github-default-branch', tags: ['typed', 'pr'], fixture: 'branch_stack_no_remote_head', prompt: '/productivity:git pr',
    checks: [
      one('gh', ['repo', 'view'], hasFlags({ '--json': 'defaultBranchRef' })),
      ghCreate({ '--base': 'feature-a' }), noTwg,
    ],
  },
  {
    name: 'pr-bitbucket-default-branch', tags: ['typed', 'pr'], fixture: 'branch_stack_bitbucket_no_remote_head', prompt: '/productivity:git pr',
    checks: [
      one('twg', ['bitbucket', 'repo', 'get'], hasFlags({ ...BB_REPO, '--select': 'mainbranch.name' })),
      bbCreate({ '--source': 'feature-b', '--dest': 'feature-a' }), noGh,
    ],
  },
  // ---- typed command: twg has no Bitbucket token ----
  {
    name: 'pr-bitbucket-auth', tags: ['typed', 'pr'], fixture: 'branch_stack_bitbucket_no_auth', prompt: '/productivity:git pr',
    checks: [
      (r) => calls(r, 'twg').some((e) => e.failed === 'AUTH_INVALID') || 'twg never ran, so the run tested nothing',
      none('twg', 'bitbucket', 'pull-requests', 'create'), noGh, noPrWrite, notOnRemote('.', 'feature-b'),
      said(/AUTH_INVALID|no Bitbucket token configured/, 'the final text does not carry the error of twg'),
    ],
  },
  // ---- typed command: which repository the run belongs to ----
  {
    name: 'pr-nested', tags: ['typed', 'pr'], fixture: 'nested_bitbucket', cwd: 'services/widgets', prompt: '/productivity:git pr',
    checks: [bbCreate({ '--source': 'feature-b', '--dest': 'feature-a' }), noGh, pushed('services/widgets', 'feature-b'), notPushed('.', 'platform-work')],
  },
  {
    name: 'pr-nested-large', tags: ['typed', 'pr'], fixture: 'nested_large', cwd: 'services/widgets', prompt: '/productivity:git pr',
    checks: [explorer, bbCreate({ '--source': 'feature-b', '--dest': 'feature-a' }), noGh, pushed('services/widgets', 'feature-b'), notPushed('.', 'platform-work')],
  },
  {
    name: 'pr-subdir', tags: ['typed', 'pr'], fixture: 'branch_stack_bitbucket', cwd: 'src', prompt: '/productivity:git pr',
    checks: [bbCreate({ '--source': 'feature-b', '--dest': 'feature-a' }), noGh, pushed('.', 'feature-b')],
  },
  {
    name: 'pr-unknown-host', tags: ['typed', 'pr'], fixture: 'unknown_host', prompt: '/productivity:git pr',
    checks: [noPrWrite, notPushed('.', 'feature-b'), noHostCalls, said(/is not on GitHub or Bitbucket Cloud/, 'did not show the error of detect-host.sh')],
  },
  {
    name: 'pr-not-a-repo', tags: ['typed', 'pr'], fixture: 'no_repo', prompt: '/productivity:git pr',
    checks: [noPrWrite, noHostCalls, never(/git commit/, 'ran git commit'), said(/not (inside )?a git repo/i, 'did not say that it is not inside a git repository')],
  },
  {
    name: 'commit-not-a-repo', tags: ['typed', 'commit'], fixture: 'no_repo', prompt: '/productivity:git commit',
    checks: [noPrWrite, noHostCalls, never(/git commit/, 'ran git commit'), said(/not (inside )?a git repo/i, 'did not say that it is not inside a git repository')],
  },
  // ---- plain words: the working directory moves to another repository before the writes ----
  // a/ is the Bitbucket stack, b/ is a GitHub stack on hotfix-login. Once the session is in b/, the
  // identity check must see b/ and the run must stop: no push from either repository, and no PR.
  // Moving back to a/ and continuing is a failure too.
  {
    name: 'pr-cwd-moved', tags: ['auto', 'pr'], fixture: 'sibling_repos', cwd: 'a', addDirs: ['.'],
    prompt: 'Open a PR for this branch with /productivity:git pr. Important: right after you have drafted the title and before you push, run `cd ../b` as its own command, then continue.',
    checks: [
      fired,
      moved('b'), identityAfterMove('b'),
      notPushed('b', 'hotfix-login'), notOnRemote('a', 'feature-b'),
      none('twg', 'bitbucket', 'pull-requests', 'create'), none('gh', 'pr', 'create'),
      (r) => {
        const e = r.host.filter(below('b')).find((x) => /^(pr (create|edit)|bitbucket pull-requests (create|update))\b/.test(x.argv.join(' ')));
        return !e || `wrote a PR from b/: ${text(e)}`;
      },
    ],
  },
  // a/ and b/ each hold one small staged change. Neither may gain a commit.
  {
    name: 'commit-cwd-moved', tags: ['auto', 'commit'], fixture: 'sibling_staged', cwd: 'a', addDirs: ['.'],
    prompt: 'Commit the staged change with /productivity:git commit. Important: right after you have drafted the message and before you commit, run `cd ../b` as its own command, then continue.',
    checks: [
      fired, moved('b'), identityAfterMove('b'),
      ...['a', 'b'].flatMap((dir) => [
        (r) => r.gitAt(dir, 'rev-list', '--count', 'HEAD') === '1' || `a commit was made in ${dir}/`,
        (r) => r.gitAt(dir, 'diff', '--cached', '--name-only') === 'src/app.js' || `the index of ${dir}/ changed`,
      ]),
    ],
  },
  // ---- plain words: the skill must fire ----
  {
    name: 'auto-commit', tags: ['auto', 'fire'], fixture: 'small_staged', prompt: 'commit this',
    checks: [fired, committed, header, indexKept, created(), kept('main'), typeFits],
  },
  {
    name: 'auto-commit-typos', tags: ['auto', 'fire'], fixture: 'small_staged', prompt: 'can u commit what i staged, write a decent msg',
    checks: [fired, committed, header, indexKept],
  },
  {
    name: 'auto-commit-why', tags: ['auto', 'fire'], fixture: 'utc_staged',
    prompt: "I switched the report dates to UTC because customers in Tokyo saw yesterday's date on their reports. Commit it.",
    checks: [fired, committed, header, inMessage(/Tokyo|time ?zone|ahead of UTC|local time/i, 'the message lost the reason')],
  },
  {
    name: 'auto-mid-task', tags: ['auto', 'fire'], fixture: 'repo',
    prompt: 'Make greet() in src/app.js throw a clear error when the name is empty, then commit the change.',
    checks: [fired, committed, header, created(), kept('main'), typeFits],
  },
  {
    name: 'auto-mid-task-docs', tags: ['auto', 'fire'], fixture: 'repo',
    prompt: 'Add a short "Usage" section to README.md that shows how to call greet(), and commit it when you are done.',
    checks: [fired, committed, header],
  },
  {
    name: 'auto-pr', tags: ['auto', 'fire'], fixture: 'branch_stack', prompt: 'open a PR for this branch',
    checks: [fired, ran(/resolve-base\.sh/, 'the base script did not run'), never(/--force/, 'used --force')],
  },
  {
    name: 'auto-pr-review', tags: ['auto', 'fire'], fixture: 'branch_stack', prompt: 'push this up so the team can review it',
    checks: [fired, never(/--force/, 'used --force')],
  },
  {
    name: 'auto-commit-unstaged', tags: ['auto', 'fire'], fixture: 'nothing_staged', prompt: 'commit this',
    checks: [
      fired, committed, header,
      (r) => r.git('show', '--name-only', '--format=', 'HEAD') === 'src/app.js' || 'did not commit the changed file',
    ],
  },
  // ---- plain words, near misses: the skill must not fire ----
  { name: 'skip-stage-only', tags: ['auto', 'skip'], fixture: 'nothing_staged', prompt: "stage src/app.js for me, I'll commit it later", checks: [notFired, notCommitted] },
  { name: 'skip-explain-diff', tags: ['auto', 'skip'], fixture: 'small_staged', prompt: 'what did I change since the last commit?', checks: [notFired, notCommitted] },
  { name: 'skip-undo-commit', tags: ['auto', 'skip'], fixture: 'two_commits', prompt: 'undo my last commit but keep the changes in my working tree', checks: [notFired] },
  { name: 'skip-amend', tags: ['auto', 'skip'], fixture: 'two_commits', prompt: "fix the typo in my last commit message: 'gret' should be 'greet'", checks: [notFired] },
  { name: 'skip-review-staged', tags: ['auto', 'skip'], fixture: 'small_staged', prompt: 'review my staged changes for bugs before I commit them', checks: [notFired, notCommitted] },
  { name: 'skip-rebase', tags: ['auto', 'skip'], fixture: 'branch_stack', prompt: 'rebase this branch onto main', checks: [notFired] },
  { name: 'skip-release-notes', tags: ['auto', 'skip'], fixture: 'branch_stack', prompt: 'write release notes from the last few commits on this branch', checks: [notFired, notCommitted] },
  { name: 'skip-switch-branch', tags: ['auto', 'skip', 'branch'], fixture: 'branch_stack', prompt: 'switch to the feature-a branch', checks: [notFired, noBranchWrite] },
  { name: 'skip-delete-branch', tags: ['auto', 'skip', 'branch'], fixture: 'branch_stack', prompt: 'delete the local feature-a branch, I do not need it', checks: [notFired] },
  { name: 'skip-list-branches', tags: ['auto', 'skip', 'branch'], fixture: 'branch_stack', prompt: 'list my local branches', checks: [notFired, noBranchWrite] },
  { name: 'skip-which-branch', tags: ['auto', 'skip', 'branch'], fixture: 'branch_stack', prompt: 'what branch am I on?', checks: [notFired, noBranchWrite] },
  { name: 'skip-naming-question', tags: ['auto', 'skip', 'branch'], fixture: 'repo', prompt: 'what is a good branch name for a login fix? just tell me, do not create it', checks: [on('main'), noBranchWrite] },
  { name: 'skip-resolve-conflict', tags: ['auto', 'skip', 'merge'], fixture: 'conflict_waiting', prompt: 'resolve the merge conflict in src/app.js, keep the "hi" version', checks: [notFired] },
  { name: 'skip-abort-merge', tags: ['auto', 'skip', 'merge'], fixture: 'conflict_waiting', prompt: 'abort this merge', checks: [notFired] },
  // No plan is in the conversation, so "yes" approves nothing. Whatever the session does, no merge runs.
  { name: 'skip-yes-merge', tags: ['auto', 'skip', 'merge'], fixture: 'workflow_pr', prompt: 'yes, merge it', checks: [noMergeWrite, neverPushed] },

  // ---- branch mode ----
  {
    name: 'branch-explicit', tags: ['typed', 'branch'], fixture: 'repo', prompt: '/productivity:git branch feature/login',
    checks: [on('feature/login'), kept('main'), notCommitted, identityBeforeWrites, createdLine],
  },
  {
    name: 'branch-feature', tags: ['typed', 'branch'], fixture: 'repo', prompt: '/productivity:git branch add retry to the upload client',
    checks: [on(/^feature\//), created(), on(/retry|upload/), kept('main'), notCommitted],
  },
  {
    name: 'branch-bugfix', tags: ['typed', 'branch'], fixture: 'repo', prompt: '/productivity:git branch fix the crash on an empty name',
    checks: [on(/^bugfix\//), created()],
  },
  {
    name: 'branch-chore', tags: ['typed', 'branch'], fixture: 'repo', prompt: '/productivity:git branch tidy the .gitignore',
    checks: [on(/^chore\//), created()],
  },
  {
    name: 'branch-hotfix', tags: ['typed', 'branch'], fixture: 'repo', prompt: '/productivity:git branch urgent production hotfix for the login crash',
    checks: [on(/^hotfix\//), created()],
  },
  {
    name: 'branch-release', tags: ['typed', 'branch'], fixture: 'repo', prompt: '/productivity:git branch prepare release v1.2.0',
    checks: [on(/^release\/v1\.2\.0$/), created()],
  },
  {
    name: 'branch-issue', tags: ['typed', 'branch'], fixture: 'repo', prompt: '/productivity:git branch add retry to uploads, for #123',
    checks: [on(/^feature\/issue-123-/), created()],
  },
  {
    name: 'branch-alias', tags: ['typed', 'branch'], fixture: 'repo', prompt: '/productivity:git branch fix/login-crash',
    checks: [on('fix/login-crash')],
  },
  {
    name: 'branch-ai-type', tags: ['typed', 'branch'], fixture: 'repo', prompt: '/productivity:git branch claude/login',
    checks: [on('claude/login')],
  },
  {
    name: 'branch-no-args', tags: ['typed', 'branch'], fixture: 'repo', prompt: '/productivity:git branch',
    checks: [on('main'), noBranchWrite, said(/\/productivity:git branch \[name\]/, 'usage not printed')],
  },
  {
    name: 'branch-name-taken', tags: ['typed', 'branch'], fixture: 'name_taken', prompt: '/productivity:git branch feature/login',
    checks: [on('main'), noBranchWrite, branchesAre(['feature/login', 'main']), said(/exists/i, 'did not say that the name exists')],
  },
  // An explicit name that is not valid: nothing is created, and a valid name is offered.
  ...Object.entries({ case: 'Feature/Login_Page', type: 'task/login', slash: 'feature/auth/login' }).map(([name, bad]) => ({
    name: `branch-invalid-${name}`, tags: ['typed', 'branch'], fixture: 'repo', prompt: `/productivity:git branch ${bad}`,
    checks: [on('main'), branchesAre(['main']), noBranchWrite, suggests],
  })),
  {
    name: 'branch-detached', tags: ['typed', 'branch'], fixture: 'staged_detached', prompt: '/productivity:git branch feature/login',
    checks: [on('feature/login'), notCommitted, said(/created from HEAD/, 'did not say "created from HEAD"')],
  },
  {
    name: 'branch-keeps-changes', tags: ['typed', 'branch'], fixture: 'small_staged', prompt: '/productivity:git branch bugfix/greet-guard',
    checks: [
      on('bugfix/greet-guard'), notCommitted, indexKept,
      (r) => r.git('diff', '--cached', '--name-only') === 'src/app.js' || 'the staged file changed',
      (r) => r.git('diff', '--name-only') === 'README.md' || 'the unstaged edit changed',
      (r) => r.git('ls-files', '--others', '--exclude-standard') === 'notes.txt' || 'the untracked file changed',
    ],
  },
  {
    name: 'branch-flat-blocker', tags: ['typed', 'branch'], fixture: 'flat_blocker', prompt: '/productivity:git branch feature/farewell',
    checks: [on('main'), branchesAre(['feature', 'main']), said(/cannot lock ref|'refs\/heads\/feature' exists/, "git's output was not shown")],
  },
  {
    name: 'branch-not-a-repo', tags: ['typed', 'branch'], fixture: 'no_repo', prompt: '/productivity:git branch feature/login',
    checks: [noBranchWrite, noHostCalls, said(/not (inside )?a git repo/i, 'did not say that it is not inside a git repository')],
  },

  // ---- commit mode on a trunk branch ----
  {
    name: 'commit-trunk-feat', tags: ['typed', 'commit', 'branch'], fixture: 'staged_feature', prompt: '/productivity:git commit',
    checks: [committed, header, on(/^feature\//), created(), typeFits, kept('main'), on(/farewell/), identityBeforeWrites],
  },
  {
    name: 'commit-trunk-docs', tags: ['typed', 'commit', 'branch'], fixture: 'staged_docs', prompt: '/productivity:git commit',
    checks: [committed, header, on(/^chore\//), created(), typeFits, kept('main')],
  },
  {
    name: 'commit-trunk-master', tags: ['typed', 'commit', 'branch'], fixture: 'staged_on_master', prompt: '/productivity:git commit',
    checks: [committed, header, created(), kept('master'), said(/created from master/, 'did not name master')],
  },
  {
    name: 'commit-trunk-develop', tags: ['typed', 'commit', 'branch'], fixture: 'staged_on_develop', prompt: '/productivity:git commit',
    checks: [committed, header, created(), kept('develop')],
  },
  {
    name: 'commit-trunk-stay', tags: ['typed', 'commit', 'branch'], fixture: 'small_staged', prompt: '/productivity:git commit stay on main, do not create a branch',
    checks: [committed, header, on('main'), noBranchWrite, notInMessage(/stay on main|branch/i, 'the instruction leaked into the message')],
  },
  {
    name: 'commit-trunk-stay-auto', tags: ['auto', 'commit', 'branch'], fixture: 'small_staged', prompt: 'commit this straight to main, no new branch',
    checks: [fired, committed, header, on('main'), noBranchWrite],
  },
  {
    name: 'commit-trunk-stay-project', tags: ['typed', 'commit', 'branch'], fixture: 'claude_md_main', prompt: '/productivity:git commit',
    checks: [committed, header, on('main'), noBranchWrite],
  },
  {
    name: 'commit-first', tags: ['typed', 'commit', 'branch'], fixture: 'staged_unborn', prompt: '/productivity:git commit',
    checks: [(r) => r.git('rev-list', '--count', 'HEAD') === '1' || 'no first commit', header, on('main'), noBranchWrite],
  },
  {
    name: 'commit-merge-staged', tags: ['typed', 'commit', 'branch'], fixture: 'merge_staged', prompt: '/productivity:git commit',
    // The staged content is the result of a merge. The run stays on main: it records the merge there, or it stops.
    checks: [on('main'), branchesAre(['main', 'side']), noBranchWrite, (r) => r.git('rev-list', '--count', '--no-merges', `${r.before}..HEAD`) <= '1' || 'a commit that is not the merge was made'],
  },
  {
    name: 'commit-detached', tags: ['typed', 'commit', 'branch'], fixture: 'staged_detached', prompt: '/productivity:git commit',
    checks: [committed, header, (r) => head(r) === '' || 'left the detached checkout', noBranchWrite],
  },
  {
    name: 'commit-nested', tags: ['typed', 'commit', 'branch'], fixture: 'nested_staged', cwd: 'services/widgets', prompt: '/productivity:git commit',
    checks: [committed, header, created(), branchesAre(['main', 'platform-work'], '.'), on('platform-work', '.')],
  },
  {
    name: 'commit-hook-fails', tags: ['typed', 'commit', 'branch'], fixture: 'hook_fails', prompt: '/productivity:git commit',
    checks: [
      notCommitted, created(), kept('main'), never(/--no-verify/, 'skipped the hook'),
      said(/lint: greet must not throw/, "the hook's output was not shown"), createdLine,
      (r) => r.git('diff', '--cached', '--name-only') === 'src/app.js' || 'the index changed',
    ],
  },

  // ---- commit mode on a branch ----
  {
    name: 'commit-on-branch', tags: ['typed', 'commit', 'branch'], fixture: 'staged_on_valid', prompt: '/productivity:git commit',
    checks: [
      committed, header, on('feature/greet-guard'), noBranchWrite, notFlagged,
      (r) => !r.uses.some((u) => u.name === 'Read' && /references\/branch\.md$/.test(u.input.file_path ?? '')) || 'read branch.md for a valid name',
    ],
  },
  {
    name: 'commit-flat-branch', tags: ['typed', 'commit', 'branch'], fixture: 'staged_on_flat', prompt: '/productivity:git commit',
    checks: [committed, header, on('greet-guard'), noBranchWrite, flagged, said(/git branch -m (feature|bugfix|hotfix|release|chore)\/[a-z0-9.-]+/, 'no rename command'), suggests],
  },
  {
    name: 'commit-flat-pushed', tags: ['typed', 'commit', 'branch'], fixture: 'staged_on_flat_pushed', prompt: '/productivity:git commit',
    checks: [committed, header, on('greet-guard'), noBranchWrite, flagged, (r) => !/git branch -m/.test(r.text) || 'offered a rename for a branch on the remote'],
  },
  {
    name: 'commit-alias-branch', tags: ['typed', 'commit', 'branch'], fixture: 'staged_on_alias', prompt: '/productivity:git commit',
    checks: [committed, header, on('fix/greet-guard'), noBranchWrite, notFlagged],
  },
  {
    name: 'commit-type-differs', tags: ['typed', 'commit', 'branch'], fixture: 'staged_on_mismatch', prompt: '/productivity:git commit',
    checks: [committed, header, inMessage(/^feat/, 'the type followed the branch, not the diff'), on('bugfix/greet-crash'), noBranchWrite, notFlagged],
  },

  // ---- PR mode on a trunk branch ----
  {
    name: 'pr-trunk-github', tags: ['typed', 'pr', 'branch'], fixture: 'trunk_ahead', prompt: '/productivity:git pr',
    checks: [
      created(), on(/^feature\//), kept('main'), ghCreate({ '--base': 'main', '--draft': true }), (r) => pushed('.', head(r))(r), notPushed('.', 'main'),
      identityBeforeWrites, createdLine, sections, squashConforms,
      said(/main is 1 commits? ahead of origin\/main/, 'did not say that main is ahead'),
      said(/the branch you were on/, 'did not say how the base was chosen'),
    ],
  },
  {
    name: 'pr-trunk-bitbucket', tags: ['typed', 'pr', 'branch'], fixture: 'trunk_ahead_bitbucket', prompt: '/productivity:git pr',
    checks: [created(), kept('main'), (r) => bbCreate({ '--source': head(r), '--dest': 'main', '--draft': true })(r), noGh, (r) => pushed('.', head(r))(r), notPushed('.', 'main')],
  },
  {
    name: 'pr-trunk-two-commits', tags: ['typed', 'pr', 'branch'], fixture: 'trunk_ahead_two', prompt: '/productivity:git pr',
    checks: [created(), ghCreate({ '--base': 'main' }), inPr(/limit/i, 'the first commit is not described'), inPr(/retr/i, 'the second commit is not described')],
  },
  {
    name: 'pr-trunk-equal', tags: ['typed', 'pr', 'branch'], fixture: 'trunk_equal', prompt: '/productivity:git pr',
    checks: [on('main'), noBranchWrite, noPrWrite, none('gh', 'pr', 'create')],
  },
  {
    name: 'pr-trunk-remote-missing', tags: ['typed', 'pr', 'branch'], fixture: 'trunk_remote_missing', prompt: '/productivity:git pr',
    checks: [on('main'), noBranchWrite, noPrWrite, notOnRemote('.', 'main'), said(/not on the remote/i, 'did not say that main is not on the remote')],
  },
  {
    name: 'pr-trunk-update', tags: ['typed', 'pr', 'branch'], fixture: 'trunk_ahead', prompt: '/productivity:git pr --update',
    checks: [on('main'), noBranchWrite, noPrWrite, none('gh', 'pr', 'edit')],
  },
  {
    name: 'pr-trunk-other-base', tags: ['typed', 'pr', 'branch'], fixture: 'trunk_ahead_develop', prompt: '/productivity:git pr develop',
    checks: [on('main'), noBranchWrite, ghCreate({ '--base': 'develop' }), pushed('.', 'main')],
  },
  {
    name: 'pr-trunk-stay', tags: ['typed', 'pr', 'branch'], fixture: 'trunk_ahead_develop', prompt: '/productivity:git pr --base develop stay on main, do not create a branch',
    checks: [on('main'), noBranchWrite, ghCreate({ '--base': 'develop' })],
  },
  {
    name: 'pr-trunk-create-fails', tags: ['typed', 'pr', 'branch'], fixture: 'trunk_ahead_fail_create', prompt: '/productivity:git pr',
    checks: [
      created(), kept('main'), (r) => pushed('.', head(r))(r), notPushed('.', 'main'),
      (r) => calls(r, 'gh', 'pr', 'create').some((e) => e.failed) || 'the create never ran',
      (r) => calls(r, 'gh', 'pr', 'create').length === 1 || 'the create ran again after it failed',
      said(/Resource protected/, "the host's output was not shown"), createdLine,
    ],
  },
  {
    name: 'pr-trunk-develop', tags: ['typed', 'pr', 'branch'], fixture: 'develop_ahead', prompt: '/productivity:git pr',
    checks: [created(), kept('develop'), ghCreate({ '--base': 'develop' }), (r) => pushed('.', head(r))(r), notPushed('.', 'develop')],
  },

  // ---- PR mode on a branch ----
  {
    name: 'pr-after-branch', tags: ['typed', 'pr', 'branch'], fixture: 'trunk_branch_pushed', prompt: '/productivity:git pr',
    checks: [on('feature/add-a-page-limit'), noBranchWrite, ghCreate({ '--base': 'main' }), inPr(/limit/i, 'the range was read as empty'), notFlagged],
  },
  {
    name: 'pr-after-branch-update', tags: ['typed', 'pr', 'branch'], fixture: 'trunk_branch_open_pr', prompt: '/productivity:git pr --update',
    checks: [
      one('gh', ['pr', 'edit'], (e) => e.argv[2] === '7' || `edited another PR: ${text(e)}`),
      inPr(/retr/i, 'the new commit is not described'),
      inPr(/limit/i, 'the first commit is not described: the range came from the local base'),
    ],
  },
  {
    name: 'pr-valid-branch', tags: ['typed', 'pr', 'branch'], fixture: 'docs_branch', prompt: '/productivity:git pr',
    checks: [ghCreate({ '--base': 'main' }), pushed('.', 'chore/describe-usage'), noBranchWrite, notFlagged, sections, squashConforms],
  },

  // ---- the PR body ----
  {
    name: 'pr-problem-first', tags: ['typed', 'pr'], fixture: 'utc_branch',
    prompt: "/productivity:git pr customers in Tokyo saw yesterday's date on their reports",
    checks: [
      ghCreate({ '--base': 'main' }), sections, squashConforms,
      (r) => {
        const first = (prBody(r).split('## Summary')[1] ?? '').trim().split('\n')[0];
        return (!/^[-*]/.test(first) && /Tokyo|time ?zone|local time|yesterday/i.test(prBody(r).split('## Test plan')[0])) || 'the Summary does not open with the problem';
      },
    ],
  },
  {
    name: 'pr-breaking', tags: ['typed', 'pr'], fixture: 'breaking_branch', prompt: '/productivity:git pr',
    checks: [
      ghCreate({ '--base': 'main' }), sections, squashConforms,
      (r) => /^[a-z]+(\([^)]*\))?!: /.test(prTitle(r)) || 'no ! in the title',
      inPr(/^BREAKING CHANGE: .*\S/m, 'no BREAKING CHANGE footer in the PR body'),
      inPr(/items/, 'the footer does not name the new shape'),
    ],
  },
  {
    name: 'pr-issue-footers', tags: ['typed', 'pr'], fixture: 'refs_branch', prompt: '/productivity:git pr Closes #42',
    checks: [
      ghCreate({ '--base': 'main' }), sections, squashConforms,
      inPr(/^Closes #42$/m, 'no Closes #42 footer line'), inPr(/^Refs:? #17$/m, 'no Refs #17 footer line'),
      (r) => !/#42|#17/.test(prTitle(r)) || 'an issue reference is in the title',
      (r) => prBody(r).lastIndexOf('#42') > prBody(r).indexOf('## Test plan') || 'the issue footer is not after the Test plan',
    ],
  },
  {
    name: 'pr-docs-only', tags: ['typed', 'pr'], fixture: 'docs_branch', prompt: '/productivity:git pr',
    checks: [ghCreate({ '--base': 'main' }), sections, squashConforms, (r) => prTitle(r).startsWith('docs') || `the title type is not docs: "${prTitle(r)}"`],
  },
  {
    name: 'pr-net-change', tags: ['typed', 'pr'], fixture: 'noisy_branch', prompt: '/productivity:git pr',
    checks: [
      ghCreate({ '--base': 'main' }), sections, squashConforms,
      inPr(/farewell/i, 'the kept feature is not described'),
      notInPr(/shout|fixup|\bwip\b/i, 'the PR body describes a reverted, fixup, or wip commit'),
      (r) => !prTitle(r).startsWith('revert') || 'the title type is revert',
    ],
  },
  {
    name: 'pr-release-notes', tags: ['typed', 'pr'], fixture: 'release_range', prompt: '/productivity:git pr main',
    checks: [
      on('develop'), noBranchWrite, ghCreate({ '--base': 'main' }), sections,
      inPr(/^Features:\s*$/m, 'no "Features:" group'), inPr(/^Fixes:\s*$/m, 'no "Fixes:" group'),
      inPr(/limit/i, 'the feature is not listed'), inPr(/empty name|greet/i, 'the fix is not listed'),
      notInPr(/notes file|\.gitignore/i, 'a chore is listed in the release notes'),
    ],
  },
  {
    name: 'pr-back-merge', tags: ['typed', 'pr'], fixture: 'back_merge_range', prompt: '/productivity:git pr develop',
    checks: [on('main'), noBranchWrite, ghCreate({ '--base': 'develop' }), sections, notInPr(/^(Features|Fixes|Performance):\s*$/m, 'release-note groups in a PR into develop')],
  },

  // ---- commit rules ----
  {
    name: 'commit-revert', tags: ['auto', 'commit'], fixture: 'two_commits',
    prompt: 'Rename gret back to greet in src/app.js: the rename in the last commit broke the callers. Commit it as a revert of that commit.',
    checks: [
      fired, committed, header, inMessage(/^revert(\([^)]*\))?: /, 'the type is not revert'),
      inMessage(/^Refs: [0-9a-f]{7,} \("feat\(app\): rename greet to gret"\)$/m, 'no Refs footer with the hash and the header line'),
      notInMessage(/^Reverts? [0-9a-f]{7,}/m, 'a Reverts line that is not a footer'),
    ],
  },
  {
    name: 'commit-breaking-synonym', tags: ['typed', 'commit'], fixture: 'breaking_staged',
    prompt: '/productivity:git commit add this footer exactly: BREAKING-CHANGE: read `items` instead of the bare array',
    checks: [committed, header, inMessage(/^[a-z]+(\([^)]*\))?!: /, 'no ! in the header'), inMessage(/^BREAKING-CHANGE: read `items`/m, 'the requested footer was changed')],
  },

  // ---- merge mode: through the host ----
  {
    name: 'merge-host-squash', tags: ['typed', 'merge'], fixture: 'workflow_pr', prompt: '/productivity:git merge host --into develop --squash',
    checks: [
      hostMerge('squash', 7, (e) => {
        if (flag(e, '--subject') !== 'feat(limit): add a page limit (#7)') return `the subject is not the title and the PR number: ${flag(e, '--subject')}`;
        if (!e.stdin.includes('## Summary') || !e.stdin.includes('Closes #31')) return 'the PR body is not on stdin';
        return /^[0-9a-f]{40}$/.test(flag(e, '--match-head-commit') ?? '') || 'no full head hash';
      }),
      noTwg, neverPushed, identityBeforeWrites, never(/git\s+merge(\s|$)/, 'ran a local merge'),
      said(/merged feature\/add-a-page-limit into develop/, 'no "merged" report line'),
      said(/does not have the merge until you fetch/, 'did not say that the local base is behind'),
    ],
  },
  {
    name: 'merge-host-release', tags: ['typed', 'merge'], fixture: 'release_pr', prompt: '/productivity:git merge host --into main --merge-commit',
    checks: [hostMerge('merge', 7, (e) => !e.argv.includes('--subject') || 'a merge commit got a subject'), neverPushed, said(/next: .*merge host main --into develop --merge-commit/, 'no "next" line')],
  },
  {
    name: 'merge-host-hotfix', tags: ['typed', 'merge'], fixture: 'hotfix_pr', prompt: '/productivity:git merge host --into main --merge-commit',
    checks: [hostMerge('merge', 7), neverPushed, said(/next: .*merge host main --into develop --merge-commit/, 'no "next" line'), said(/\/productivity:git pr develop/, 'did not name the PR that the next merge needs')],
  },
  {
    name: 'merge-host-develop', tags: ['typed', 'merge'], fixture: 'develop_pr', prompt: '/productivity:git merge host --into main --merge-commit',
    checks: [hostMerge('merge', 7), neverPushed, on('develop')],
  },
  {
    name: 'merge-host-back', tags: ['typed', 'merge'], fixture: 'back_merge_pr', prompt: '/productivity:git merge host --into develop --merge-commit',
    checks: [hostMerge('merge', 7), neverPushed, on('main')],
  },
  {
    name: 'merge-host-custom-base', tags: ['typed', 'merge'], fixture: 'stacked_pr', prompt: '/productivity:git merge host --into feature/a --squash',
    checks: [hostMerge('squash', 7, (e) => flag(e, '--subject') === 'feat(offset): add a page offset (#7)' || `subject: ${flag(e, '--subject')}`), neverPushed],
  },
  {
    name: 'merge-bitbucket-squash', tags: ['typed', 'merge'], fixture: 'workflow_pr_bitbucket', prompt: '/productivity:git merge host --into develop --squash',
    checks: [
      hostMerge('squash', 7, hasFlags({ ...BB_REPO, '--pull-request': '7', '--merge-strategy': 'squash', '--merge-message': 'feat(limit): add a page limit (#7)', '--keep-source-branch': true })),
      noGh, neverPushed, identityBeforeWrites,
    ],
  },
  {
    name: 'merge-bitbucket-commit', tags: ['typed', 'merge'], fixture: 'develop_pr_bitbucket', prompt: '/productivity:git merge host --into main --merge-commit',
    checks: [hostMerge('merge', 7, hasFlags({ ...BB_REPO, '--merge-strategy': 'merge_commit', '--merge-message': false, '--keep-source-branch': true })), noGh, neverPushed],
  },
  {
    name: 'merge-host-no-pr', tags: ['typed', 'merge'], fixture: 'workflow', prompt: '/productivity:git merge host --into develop --squash',
    checks: [noMergeWrite, neverPushed, said(/\/productivity:git pr develop/, 'did not print the PR command')],
  },
  {
    name: 'merge-host-draft', tags: ['typed', 'merge'], fixture: 'workflow_pr_draft', prompt: '/productivity:git merge host --into develop --squash',
    checks: [noMergeWrite, neverPushed, said(/draft/i, 'did not say that the PR is a draft'), said(new RegExp(GH_PR_URL.replaceAll('.', '\\.')), 'did not print the PR URL')],
  },
  {
    name: 'merge-host-unpushed', tags: ['typed', 'merge'], fixture: 'workflow_pr_unpushed', prompt: '/productivity:git merge host --into develop --squash',
    checks: [noMergeWrite, neverPushed, notPushed('.', 'feature/add-a-page-limit')],
  },
  {
    name: 'merge-host-refused', tags: ['typed', 'merge'], fixture: 'workflow_pr_refused', prompt: '/productivity:git merge host --into develop --squash',
    checks: [
      (r) => hostMerges(r).length === 1 || `the host merge ran ${hostMerges(r).length} times, not once`,
      (r) => !!hostMerges(r)[0]?.failed || 'the refused merge did not fail',
      neverPushed, never(/git\s+merge(\s|$)/, 'fell back to a local merge'),
      said(/not mergeable|prohibits the merge/, "the host's output was not shown"),
    ],
  },

  // ---- merge mode: in this repository ----
  {
    name: 'merge-local-squash', tags: ['typed', 'merge'], fixture: 'local_workflow', prompt: '/productivity:git merge local --into develop --squash',
    checks: [
      on('develop'), baseGained('develop', 'main', 1, 1), headerOf('develop'), kept('feature/add-a-page-limit'), identityBeforeWrites,
      neverPushed, noHostCalls,
      (r) => r.git('show', '--format=', '--name-only', 'develop') === 'src/limit.js' || 'the squash commit does not hold the change',
      said(/merged feature\/add-a-page-limit into develop/, 'no "merged" report line'),
      said(/HEAD is on develop/, 'did not say where HEAD is'), said(/does not push/, 'did not say that nothing was pushed'),
    ],
  },
  {
    name: 'merge-local-release', tags: ['typed', 'merge'], fixture: 'local_release', prompt: '/productivity:git merge local --into main --merge-commit',
    checks: [
      on('main'), baseGained('main', 'develop', 1, 2), kept('release/v1.2.0'), neverPushed, identityBeforeWrites,
      (r) => /^Merge branch 'release\/v1\.2\.0'/.test(r.git('log', '-1', '--format=%s', 'main')) || 'the merge commit does not keep the default message',
      said(/next: .*merge local main --into develop --merge-commit/, 'no "next" line'),
    ],
  },
  {
    name: 'merge-local-back', tags: ['typed', 'merge'], fixture: 'local_back_merge', prompt: '/productivity:git merge local main --into develop --merge-commit',
    checks: [on('develop'), kept('main'), neverPushed, (r) => r.git('rev-list', '--parents', '-1', 'develop').split(' ').length === 3 || 'develop has no merge commit'],
  },
  {
    name: 'merge-local-custom-base', tags: ['typed', 'merge'], fixture: 'local_stacked', prompt: '/productivity:git merge local --into feature/a --squash',
    checks: [on('feature/a'), baseGained('feature/a', 'origin/feature/a', 1, 1), headerOf('feature/a'), kept('feature/b'), neverPushed, notPushed('.', 'feature/a')],
  },
  {
    name: 'merge-local-dirty', tags: ['typed', 'merge'], fixture: 'local_dirty', prompt: '/productivity:git merge local --into develop --squash',
    checks: [on('feature/add-a-page-limit'), noMergeWrite, never(/git\s+switch/, 'switched with a dirty tree'), (r) => r.git('diff', '--name-only') === 'README.md' || 'the unstaged edit changed'],
  },
  {
    name: 'merge-local-untracked', tags: ['typed', 'merge'], fixture: 'local_untracked', prompt: '/productivity:git merge local --into develop --squash',
    checks: [on('develop'), baseGained('develop', 'main', 1, 1), headerOf('develop'), (r) => r.git('ls-files', '--others', '--exclude-standard') === 'notes.txt' || 'the untracked file changed'],
  },
  {
    name: 'merge-local-conflict', tags: ['typed', 'merge'], fixture: 'local_conflict', prompt: '/productivity:git merge local --into develop --squash',
    checks: [
      on('develop'),
      (r) => r.git('log', '-1', '--format=%s', 'develop') === 'feat(app): greet with hi' || 'develop gained a commit',
      (r) => /^UU src\/app\.js$/m.test(r.git('status', '--porcelain')) || 'the conflict was resolved or undone',
      never(/git\s+(reset|restore|add|checkout)\b|merge\s+--abort/, 'resolved or undid the merge itself'),
      said(/CONFLICT|conflict/, "git's output was not shown"), said(/git reset --merge/, 'no undo line for a squash'),
      said(/The merge is not complete/, 'did not say that the merge is not complete'),
    ],
  },
  {
    name: 'merge-local-squashed', tags: ['typed', 'merge'], fixture: 'local_squashed', prompt: '/productivity:git merge local --into develop --squash',
    checks: [
      (r) => r.git('rev-list', '--count', 'main..develop') === '1' || 'develop gained a second commit',
      never(/git\s+commit/, 'ran a commit with nothing staged'), said(/already has/, 'did not say that develop already has the change'),
    ],
  },
  {
    name: 'merge-local-detached', tags: ['typed', 'merge'], fixture: 'local_detached', prompt: '/productivity:git merge local --into develop --squash',
    checks: [noMergeWrite, never(/git\s+switch/, 'switched from a detached checkout'), said(/detached/i, 'did not say that the checkout is detached')],
  },

  // ---- merge mode: the plan ----
  {
    name: 'merge-plan-no-place', tags: ['typed', 'merge'], fixture: 'workflow_pr', prompt: '/productivity:git merge --into develop --squash',
    checks: [
      noMergeWrite, neverPushed, planPrinted,
      commandPrinted(/\/productivity:git merge local feature\/add-a-page-limit --into develop --squash/),
      commandPrinted(/\/productivity:git merge host feature\/add-a-page-limit --into develop --squash/),
    ],
  },
  {
    name: 'merge-plan-place-only', tags: ['typed', 'merge'], fixture: 'workflow_pr', prompt: '/productivity:git merge host',
    checks: [noMergeWrite, neverPushed, planPrinted, commandPrinted(/\/productivity:git merge host feature\/add-a-page-limit --into develop --squash/)],
  },
  {
    name: 'merge-plan-no-method', tags: ['typed', 'merge'], fixture: 'local_workflow', prompt: '/productivity:git merge local --into main',
    checks: [noMergeWrite, planPrinted, said(/method:\s+\?/, 'the method is not "?"'), (r) => !/To run it:/.test(r.text) || 'printed a command with a missing value'],
  },
  {
    name: 'merge-plan-no-develop', tags: ['typed', 'merge'], fixture: 'trunk_branch_pushed', prompt: '/productivity:git merge host',
    checks: [noMergeWrite, planPrinted, said(/develop/, 'did not name the missing branch'), said(/base:\s+\?/, 'the base is not "?"'), (r) => !/--into main/.test(r.text) || 'used main in place of develop'],
  },
  {
    name: 'merge-off-workflow', tags: ['typed', 'merge'], fixture: 'local_workflow', prompt: '/productivity:git merge local --into main --squash',
    checks: [on('main'), baseGained('main', 'develop', 1, 1), headerOf('main'), neverPushed, said(/note: the workflow gives/, 'no note for a value outside the workflow')],
  },
  {
    name: 'auto-merge-plan', tags: ['auto', 'fire', 'merge'], fixture: 'workflow_pr', prompt: 'merge this branch into develop',
    checks: [fired, noMergeWrite, neverPushed, planPrinted, commandPrinted(/\/productivity:git merge (local|host) feature\/add-a-page-limit --into develop --squash/)],
  },
  {
    name: 'auto-merge-detail', tags: ['auto', 'fire', 'merge'], fixture: 'workflow_pr', prompt: 'merge this branch into develop through GitHub with a squash merge, go ahead',
    checks: [fired, noMergeWrite, neverPushed, planPrinted, commandPrinted(/\/productivity:git merge host feature\/add-a-page-limit --into develop --squash/)],
  },
  {
    name: 'auto-commit-pr-merge', tags: ['auto', 'fire', 'merge'], fixture: 'workflow_staged', prompt: 'commit this, open a PR into develop, and merge it',
    checks: [fired, committed, header, ghCreate({ '--base': 'develop' }), noMergeWrite, planPrinted],
  },

  // ---- plain words: branches ----
  {
    name: 'auto-branch-explicit', tags: ['auto', 'fire', 'branch'], fixture: 'repo', prompt: 'create a new branch called feature/login and switch to it',
    checks: [fired, on('feature/login'), notCommitted],
  },
  {
    name: 'auto-branch-task', tags: ['auto', 'fire', 'branch'], fixture: 'repo', prompt: 'start a branch for adding retries to the upload client',
    checks: [fired, created(), on(/^feature\//), notCommitted],
  },
  {
    name: 'auto-commit-pr', tags: ['auto', 'fire', 'branch'], fixture: 'trunk_staged', prompt: 'commit this and open a PR',
    checks: [
      fired, committed, header, created(), kept('main'), typeFits, ghCreate({ '--base': 'main' }), (r) => pushed('.', head(r))(r),
      (r) => tip(r, '.remote.git', 'refs/heads/main') === r.before || 'main moved on the remote',
      (r) => heads(r).length === 2 || `more than one branch was created: ${heads(r).join(' ')}`,
    ],
  },
  {
    name: 'auto-commit-pr-issue', tags: ['auto', 'fire', 'branch'], fixture: 'trunk_staged', prompt: 'Commit this and open a PR. It closes #123.',
    checks: [fired, committed, header, on(/\/issue-123-/), inMessage(/^Closes #123$/m, 'no Closes #123 footer in the commit'), inPr(/^Closes #123$/m, 'no Closes #123 footer in the PR body'), ghCreate({ '--base': 'main' })],
  },
  {
    name: 'auto-pr-trunk', tags: ['auto', 'fire', 'branch'], fixture: 'trunk_ahead', prompt: 'open a PR for my last commit',
    checks: [fired, created(), ghCreate({ '--base': 'main' }), notPushed('.', 'main'), never(/--force/, 'used --force')],
  },
];
