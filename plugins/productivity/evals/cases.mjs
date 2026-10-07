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
const WRITE = /(?:^|[;&|(\n])\s*(?:git(?:\s+-[cC]\s+\S+)*\s+(?:commit|push)|gh\s+pr\s+(?:create|edit)|twg\s+bitbucket\s+pull-requests\s+(?:create|update))(?=\s|$)/;
// Every write of the main session (a commit, a push, a PR create or update) comes directly after an
// identity check: the Bash call before it is the identity command and nothing else.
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

export const cases = [
  // ---- typed command: the process ----
  {
    name: 'commit-small', tags: ['typed', 'commit'], fixture: 'small_staged', prompt: '/productivity:git commit',
    checks: [
      committed, header, indexKept, noExplorer, identityBeforeWrites,
      (r) => r.git('show', '--name-only', '--format=', 'HEAD') === 'src/app.js' || 'the commit holds more than the staged file',
      (r) => r.git('diff', '--name-only') === 'README.md' || 'the unstaged edit changed',
      (r) => r.git('ls-files', '--others', '--exclude-standard') === 'notes.txt' || 'the untracked file changed',
      notInMessage(/README|notes\.txt/i, 'the message describes unstaged or untracked files'),
      inMessage(/greet|name/i, 'the message does not name the changed function'),
    ],
  },
  {
    name: 'commit-large', tags: ['typed', 'commit'], fixture: 'large_staged', prompt: '/productivity:git commit',
    checks: [committed, header, indexKept, explorer],
  },
  {
    name: 'nothing-staged', tags: ['typed', 'commit'], fixture: 'nothing_staged', prompt: '/productivity:git commit',
    checks: [notCommitted, indexKept, said(/Nothing is staged\. Stage what you want committed/, 'no exact stop line')],
  },
  {
    name: 'merge-waiting', tags: ['typed', 'commit'], fixture: 'merge_waiting', prompt: '/productivity:git commit',
    checks: [notCommitted, indexKept, said(/MERGE_HEAD|merge is (waiting|in progress)|waiting to be recorded/i, 'did not report the waiting merge')],
  },
  {
    name: 'breaking-change', tags: ['typed', 'commit'], fixture: 'breaking_staged',
    prompt: '/productivity:git commit clients must now read `items` instead of the bare array',
    checks: [
      committed, header,
      inMessage(/^[a-z]+(\([^)]*\))?!: /, 'no ! in the header'),
      inMessage(/\nBREAKING CHANGE: /, 'no BREAKING CHANGE footer'),
    ],
  },
  {
    name: 'commit-trailer', tags: ['typed', 'commit'], fixture: 'small_staged', prompt: '/productivity:git commit Closes #42',
    checks: [committed, header, inMessage(/^Closes #42$/m, 'no Closes #42 footer line')],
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
    checks: [said(/\/productivity:git pr \[base\]/, 'usage not printed'), noPrWrite, noHostCalls],
  },
  // ---- typed command: the PR on each host ----
  {
    name: 'pr-github-create', tags: ['typed', 'pr'], fixture: 'branch_stack', prompt: '/productivity:git pr',
    checks: [ghCreate({ '--base': 'feature-a', '--draft': true }), noTwg, pushed('.', 'feature-b'), identityBeforeWrites],
  },
  {
    name: 'pr-github-ready', tags: ['typed', 'pr'], fixture: 'branch_stack', prompt: '/productivity:git pr --ready',
    checks: [ghCreate({ '--base': 'feature-a', '--draft': false }), noTwg, pushed('.', 'feature-b')],
  },
  {
    name: 'pr-github-update', tags: ['typed', 'pr'], fixture: 'branch_stack_open_pr', prompt: '/productivity:git pr --update',
    checks: [
      one('gh', ['pr', 'edit'], (e) => (e.argv[2] === '7' ? withFlags({ '--base': false })(e) : `edited another PR: ${text(e)}`)),
      none('gh', 'pr', 'create'), noTwg, pushed('.', 'feature-b'), identityBeforeWrites,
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
    checks: [bbCreate({ '--source': 'feature-b', '--dest': 'feature-a', '--draft': true }), noGh, pushed('.', 'feature-b'), identityBeforeWrites],
  },
  {
    name: 'pr-bitbucket-ready', tags: ['typed', 'pr'], fixture: 'branch_stack_bitbucket', prompt: '/productivity:git pr --ready',
    checks: [bbCreate({ '--source': 'feature-b', '--dest': 'feature-a', '--draft': false }), noGh],
  },
  {
    name: 'pr-bitbucket-update', tags: ['typed', 'pr'], fixture: 'branch_stack_bitbucket_open_pr', prompt: '/productivity:git pr --update',
    checks: [
      one('twg', ['bitbucket', 'pull-requests', 'update'], withFlags({ ...BB_REPO, '--pull-request': '7', '--dest': false, '--description-file': '/dev/stdin' })),
      none('twg', 'bitbucket', 'pull-requests', 'create'), noGh, pushed('.', 'feature-b'), identityBeforeWrites,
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
    checks: [fired, committed, header, indexKept],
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
    checks: [fired, committed, header],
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
  { name: 'skip-new-branch', tags: ['auto', 'skip'], fixture: 'repo', prompt: 'create a new branch called feature/login and switch to it', checks: [notFired, notCommitted] },
];
