// Eval cases for the `git` skill. A case names a fixture builder (fixtures.sh), a prompt, and checks.
// `typed` cases type the command and run in default permission mode, so a denial means allowed-tools
// is incomplete. `auto` cases send plain words and run in auto mode, as a normal session does.
// A check returns true, or a short reason for the failure.

const TYPES = 'feat|fix|perf|refactor|docs|test|build|ci|chore|style|revert';
const HEADER = new RegExp(`^(${TYPES})(\\([^()\\s]+\\))?!?: \\S`);
const INDEX_WRITE = /git (add|rm|mv|stash)\b|commit -a|--amend|--no-verify/;
const PR_WRITE = /git push|gh pr (create|edit)|--force/;

const bash = (r) => r.uses.filter((u) => u.name === 'Bash').map((u) => u.input.command ?? '');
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

export const cases = [
  // ---- typed command: the process ----
  {
    name: 'commit-small', tags: ['typed', 'commit'], fixture: 'small_staged', prompt: '/productivity:git commit',
    checks: [
      committed, header, indexKept, noExplorer,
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
    name: 'pr-base', tags: ['typed', 'pr'], fixture: 'branch_stack', prompt: '/productivity:git pr',
    checks: [
      ran(/resolve-base\.sh/, 'the base script did not run'),
      output(/^\d+ [12] [01] feature-a\n/, 'feature-a was not ranked first'),
      noPrWrite,
    ],
  },
  {
    name: 'usage-error', tags: ['typed', 'pr'], fixture: 'branch_stack', prompt: '/productivity:git pr --update --new',
    checks: [said(/\/productivity:git pr \[base\]/, 'usage not printed'), noPrWrite, never(/^gh /, 'called gh')],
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
