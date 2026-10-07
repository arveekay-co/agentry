# productivity

Day-to-day workflow helpers for a Claude Code session — independent conveniences that install
together. Claude Code only: the `git` skill dispatches a `crew` subagent and pre-approves its
commands with `allowed-tools`, and Codex supports neither.

| Invoke | What it does |
|---|---|
| `/productivity:git commit [extra context]` | Reads the staged diff, drafts a Conventional Commits message from it, and commits. It never stages anything itself: what you staged is what gets committed. On `main`, `master`, or `develop` it creates a branch first and commits there. |
| `/productivity:git branch [name] [extra context]` | Creates a branch at the current commit and switches to it. A valid name you give is used as given; with no name, one is drafted from the context as a Conventional Branch name. Staged, unstaged, and untracked files stay as they are. |
| `/productivity:git pr [base] [--update\|--new] [--ready] [extra context]` | Pushes the current branch and opens a draft pull request on GitHub or Bitbucket Cloud into **the branch it was cut from**, not `main` by default. The title and the PR body come from the commits and the diff. On `main`, `master`, or `develop` it creates a branch first, and the branch you were on becomes the base. If a PR is already open on the branch, the run stops and gives you the choice. |
| `/productivity:git merge <local\|host> [branch] --into <base> --squash\|--merge-commit` | Merges a branch into its base: `local` in this repository, `host` through its open PR on GitHub or Bitbucket Cloud. The merge runs only from this command typed in full; anything less prints a plan. |
| `/productivity:clarify speak` | Sets a standing rule for the rest of the session: answer for an engineer who has lost the context. The answer comes first, every name says what it does, every instruction runs without a decision, and the sentences are short and literal. |
| `/productivity:clarify write <file>` | Rewrites the prose of one file in place to the same rules. Facts, code, commands, headings, and links stay as they are. It does not stage or commit. |

**Type the `productivity:` prefix.** Claude Code registers a plugin's skills under its plugin name.
A bare `/git` or `/clarify` reaches the skill only while no other command has that name.

You don't have to type `git`. Claude also runs it when you ask in plain words ("commit this", "start
a branch for this fix", "open a PR") and when its own task reaches a commit, branch, or PR step.
With no mode word, it uses the mode the request asks for, and commit mode when that is not clear.
The skill decides *how* to commit, create a branch, open a PR, or merge; your session's usual rules
still decide *whether* to.

A merge asked for in plain words ("merge this into develop") only prints a plan, with the command
to run. See [Merging](#merging).

What gets committed: the skill itself never stages files. When you ask in plain words and nothing is
staged, Claude stages the changed files you mean first and names them. When some files are staged,
only those are committed. A typed `/productivity:git commit` with nothing staged stops and asks you
to stage.
`clarify` runs only when you type it. See [Plain language](#plain-language).

## Install

```
/plugin marketplace add arveekay-co/agentry   # once per machine
/plugin install productivity@agentry
/reload-plugins
```

Installing this pulls in [`crew`](../crew/README.md) automatically. To run your in-progress edits
instead of the published release, use the dev channel: [`plugins/README.md`](../README.md#dev-channel).

PR mode and a host merge also need the CLI for the repository's host, authenticated against the remote:

| Remote | CLI |
|---|---|
| GitHub, and GitHub Enterprise hosts that `gh` is authenticated to | GitHub CLI, `gh` |
| Bitbucket Cloud | Atlassian's `twg` (`twg bitbucket …`), with a Bitbucket token from `twg setup bitbucket` or `TWG_BBC_USER`/`TWG_BBC_TOKEN` |

The host comes from the remote of the repository the session is working in — the innermost one when
repositories are nested. Any other host (GitLab, Bitbucket Data Center, a local-path remote) stops PR
mode and a host merge with a one-line error.

On Bitbucket the PR opens inside the remote's own repository; `twg` cannot open a PR from a fork into
its parent. On both hosts a branch and base pair has one open PR.

## Branch names

Names follow [Conventional Branch](https://conventional-branch.github.io/) 1.1.0:
`<type>/<description>`, in lowercase letters, digits, and hyphens, with a dot only in a version
number. The skill writes five types. The type comes from the type of the commit header line, or in
branch mode from the work you describe:

| Commit type | Branch type |
|---|---|
| `feat` | `feature/` |
| `fix` | `bugfix/`, or `hotfix/` when you call the fix urgent or a hotfix |
| any, when you name a release and its version | `release/`, with the version as given: `release/v1.2.0` |
| every other type | `chore/` |

The rest of the name is the description of the header line, in 50 characters or fewer, with an issue
reference from your context first. `fix(auth): reject expired refresh tokens` gives
`bugfix/reject-expired-refresh-tokens`. A valid name that you give is used as given, including the
other types of the specification, such as `feat/`, `fix/`, and `claude/`. In branch mode, a name you
give that is not valid creates nothing: the run prints the problems and one valid name, and stops.

**On `main`, `master`, or `develop`.** Commit mode creates a branch named from the header line and
commits there. To stay on the trunk branch, say so in the request ("commit this on `main`") or in a
project instruction file. Commit mode also stays for the first commit of a repository, and when git
cannot switch because an operation such as a merge is not complete.

PR mode creates a branch for the commits that the remote trunk branch does not have, and uses the
trunk branch as the base. Your local trunk branch keeps those commits; the report says how many. PR
mode keeps the trunk branch with `--update`, with a base that is another branch
(`/productivity:git pr main` on `develop`), or when you say to stay.

**A name that is not valid.** A commit or a PR on a branch such as `feature-a` still runs. The report
adds a flag line:

```
branch: feature-a is not a valid Conventional Branch name.
To rename it: git branch -m <valid name>
```

The second line appears only in commit mode, and only for a branch that has no upstream. A rename
leaves a remote branch and its PR behind. The skill never renames a branch; run the printed command
yourself.

## Merging

```
/productivity:git merge <local|host> [branch] --into <base> --squash|--merge-commit
```

`local` merges in this repository. `host` merges the open PR from the branch into the base. The
branch is the current one unless you name it.

**Approval.** A merge runs only when your own message is this command with the place (`local` or
`host`), `--into`, and the method flag. Every other case prints a plan and stops: a command with a
part missing, a request in plain words with any amount of detail, a run that Claude started itself,
and a "yes" after a plan.

```
merge plan
  place:  host
  branch: feature/login
  base:   develop
  method: squash
To run it: /productivity:git merge host feature/login --into develop --squash
```

With no place, the plan prints one command for `local` and one for `host`. With a base or a method
that the workflow cannot fill, it prints no command and says which value to add.

**The workflow** fills the values that you leave out of a plan. It never fills a run.

| Branch | Base | Method |
|---|---|---|
| `develop`, `release/…`, `hotfix/…` | `main` | merge commit |
| `main` | `develop` | merge commit |
| any other branch | `develop` | squash |

A squash gives `develop` one Conventional Commit for each change. A merge commit keeps the commits,
so `main` and `develop` share one history. The workflow needs `main` and `develop`: when the one a
plan needs is missing, the plan names it and no other branch takes its place.

A custom base is yours to give: a branch that started from `feature/a` merges back with
`--into feature/a`. When a typed base or method differs from the workflow, the merge runs and the
report adds a `note:` line. After a merge into `main`, the report prints the command that merges
`main` into `develop`.

**A local merge** stops before it changes anything when the working tree has changes other than
untracked files, the checkout is detached, the branch or the base does not exist locally, or the
base already has every commit of the branch. A squash drafts one Conventional Commits message from
the range, then runs `git switch <base>`, `git merge --squash`, and the commit. A merge commit runs
`git merge --no-ff --no-edit` and keeps git's default message.

Afterwards HEAD is on the base and nothing is pushed. The report gives the hash that the base was at
before the merge and, when the remote has the base, how many commits the local base is ahead. The
remote can refuse a direct push to the base.

If a command fails after the switch, a conflict for example, the skill shows git's output and stops
with HEAD on the base. It does not resolve the conflict or undo the merge. It prints the undo:

| Method | Undo |
|---|---|
| merge commit | `git merge --abort`, then `git switch <branch>` |
| squash | `git reset --merge`, then `git switch <branch>` |

**A host merge** stops in these cases:

- No PR is open from the branch into the base. The run prints `/productivity:git pr <base>`.
- The PR is a draft. The skill does not mark a PR ready.
- The local branch is not at the head commit of the PR, so the PR lacks commits you have not pushed.
- The method is squash and the PR title is not a valid header line. The run prints
  `/productivity:git pr --update`.
- The checkout is detached and you named no branch.

Otherwise it runs one `gh pr merge` or `twg bitbucket pull-requests merge`. On GitHub, a squashed
commit gets the PR title with ` (#<number>)` as its header line and the PR body as its body. For a
merge commit, the host writes the message. The report says `merged` only when the host's output says
so; for auto-merge or a merge queue it says `not merged yet`. Your local base does not have the merge
until you fetch.

Merge mode never pushes, never deletes the source branch, and never uses `--admin`, `--auto`, or
`--force`.

## How `git` works

The skill runs in the main session, so the message can use what the conversation says about *why*
the work was done.

- **Main session:** runs the short checks (anything staged, the branch and its name, the remote and
  its host, the base, an open PR), drafts the text, and runs `git commit`, `git switch`,
  `git merge`, `git push`, and the host CLI's PR create, update, or merge (`gh pr …` on GitHub,
  `twg bitbucket pull-requests …` on Bitbucket Cloud). PR mode reads the commits and the diff
  against the base on the remote when the remote has it, because the host compares against that.
- **Explorer subagent (`crew:balanced`):** reads a large change and sends back short, fixed-format
  findings. It only reads, and it keeps a large diff out of the main session. The main session reads
  a small change itself.

Every mode starts by recording the repository (`git rev-parse --absolute-git-dir`) and checks it
again before every write: `git switch`, `git merge`, commit, push, PR create or update, and the host
merge. Outside a git repository the run stops. If the working directory has moved to a different
repository mid-run, it stops without writing.

**Permissions.** When you type `/productivity:git …`, the skill's `allowed-tools` pre-approves its
commands for that turn, including the explorer's. That covers the branch and merge writes:
`git switch`, `git merge --squash`, `git merge --no-ff --no-edit`, `gh pr merge --squash` or
`--merge`, and `twg bitbucket pull-requests merge`. When Claude starts the skill on its own, Claude
Code applies no pre-approval. The writes (`git commit`, `git switch`, `git push`, `gh` or `twg`)
then ask for permission like any other command. In PR mode, so do the skill's scripts, the PR steps
file, and a few git queries.
Auto mode handles these without prompts. To skip the commit prompt in default mode, add
`Bash(git commit --cleanup=whitespace -F - *)` to your `permissions.allow`.

The skill follows the [Agent Skills](https://agentskills.io/specification) layout:

- `build/skills/git/SKILL.md`: the rules and commit mode.
- `references/pr.md`: PR mode, loaded only for a PR.
- `references/branch.md`: the branch name rules and branch mode, loaded for branch mode and when the
  current branch is a trunk branch or has a name that is not valid.
- `references/merge.md`: merge mode, loaded only for a merge.
- `assets/explorer-brief.md`: the subagent prompt, loaded only for a large change.
- `scripts/check-message.sh`: checks a draft message before the write: the header line (format,
  type, 72 characters) and the breaking-change mark in both directions. A `!` needs a
  `BREAKING CHANGE:` footer in the last paragraph, and the footer needs the `!`. It accepts
  `BREAKING-CHANGE:` as the same footer. With `--title` it checks only the header line.
- `scripts/check-branch.sh`: checks a branch name. It prints `trunk` for `main`, `master`, and
  `develop`, `branch` for any other valid name, and one line for each problem otherwise.
- `scripts/resolve-base.sh`: ranks the possible PR bases.
- `scripts/detect-host.sh`: reads a remote and prints its host (`github` or `bitbucket`) and its
  `<owner>/<name>` repository.

Each script prints its usage with `--help`.

The generated prose uses sentence rules based on ASD-STE100 (Simplified Technical English): short
sentences, the active voice, and one term for one thing.

## Plain language

`clarify` has two modes, and it runs only from a command that you type.

**`/productivity:clarify speak`** holds every later reply in the session to one set of rules. The
reader is an engineer who switches between tasks and remembers none of the file names, record IDs,
or earlier decisions. A reply starts with the subject and the answer. Each name says what it does
the first time it appears. Each instruction names the file, the place, the change, and how to know
that it worked. Other text after `speak` is ignored.

**`/productivity:clarify write <file>`** rewrites the prose of one file in place. The path can
contain spaces. The run keeps the facts, the headings, the tables, the links, and the line wrap of
the file, and it copies code, commands, and quoted text character for character. In a source file
it changes only the comments. It divides a step that has several actions. It refuses a missing
file, a binary file, a data file, a generated file, a license, and text that is not in English.
It does not look at the git state of the file, and it does not stage or commit. Review the result
with `git diff`. A write run does not start speak mode, and it does not end one. Type the
`productivity:` prefix for speak mode: the hook that keeps speak mode after a compaction looks for
the full name `/productivity:clarify speak`.

The rules are in [`build/skills/clarify/SKILL.md`](build/skills/clarify/SKILL.md). The most
important one comes first: the meaning outranks every style rule. A sentence that is too long is
divided, and no fact, condition, or word of certainty (`may`, `must`, "usually") is removed to
make it shorter.

### Speak mode after a compaction

Claude Code puts back only part of a skill's text after it compacts the context, so the plugin
ships two hooks ([`build/hooks/hooks.json`](build/hooks/hooks.json)) that run
[`build/scripts/clarify-speak.sh`](build/scripts/clarify-speak.sh):

- When you type `/productivity:clarify speak`, the script records the session. The record is an
  empty file under the plugin's data directory, and the script deletes records older than 30 days.
- After each compaction, the script puts a short form of the rules back into the context, for a
  recorded session only. In any other session both hooks do nothing.

The script needs bash and the standard tools `sed`, `grep`, and `find`. Speak mode has no off
switch: it ends with the session.

### ASD-STE100

The sentence rules are based on the principles of ASD-STE100 Simplified Technical English: short
sentences, one instruction in each sentence, the active voice, simple tenses, one name for one
thing, and no semicolons. The skill is not an STE checker and its output is not STE. It has no
STE dictionary, and it keeps words that STE replaces, such as `may` and `should`, because
their difference is a fact in software writing. ASD-STE100 is a copyright and a trademark of ASD,
Brussels, which gives the standard free of charge at [asd-ste100.org](https://www.asd-ste100.org/).
ASD does not endorse this plugin.

## Limits

- A PR body ends with its footers, and a requested attribution line comes after them. When
  `BREAKING CHANGE:` is the last footer, with no issue footer after it, a changelog parser can fold
  the attribution line into the breaking-change note.
- A Bitbucket squash carries the title only. The PR body stays in the PR.
- A squashed PR body keeps its `## Summary` and `## Test plan` headings in the commit. A later
  `git commit --amend` with git's default cleanup drops every line that starts with `#`.
- A plain "yes" after a merge plan does not run the merge. Run the printed command.

## Repository setup

**GitHub squash merges.** In the repository settings, under Pull Requests, set the default commit
message of "Allow squash merging" to "Default to pull request title and description". A PR squashed from the GitHub page then lands
as a Conventional Commit, with the title as the header line and the PR body as the body.

**CI checks.** `check-message.sh` and `check-branch.sh` are plain bash with no dependencies, and
both read stdin. Copy them from
[`build/skills/git/scripts/`](https://github.com/arveekay-co/agentry/tree/main/plugins/productivity/build/skills/git/scripts)
into your repository, for example to
`.github/scripts/`, and run them on the PR title and the head branch:

```yaml
name: conventions
on:
  pull_request:
    types: [opened, edited, reopened, synchronize]
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: PR title is a Conventional Commits header line
        env:
          TITLE: ${{ github.event.pull_request.title }}
        run: printf '%s\n' "$TITLE" | bash .github/scripts/check-message.sh --title
      - name: Head branch has a Conventional Branch name
        env:
          BRANCH: ${{ github.head_ref }}
        run: printf '%s\n' "$BRANCH" | bash .github/scripts/check-branch.sh
```

Each script prints one line for each problem and exits 1, which fails the step.

## The crew dependency

The explorer is `crew:balanced`, dispatched through the Agent tool. That tier ships in
[`crew`](../crew/README.md), declared here:

```json
"dependencies": [
  { "name": "crew", "version": ">=3.0.0 <5.0.0" }
]
```

Installing `productivity` installs `crew` with it, so the explorer runs at the same pinned model and
effort on every machine. From crew 4, a session that hands work to a subagent
also picks a crew tier by itself, by the shape of the work
([how](../crew/README.md#how-a-tier-gets-picked)).

**Write the tier as `crew:balanced`, never `balanced`.** Claude Code registers a plugin's agents
under `<plugin>:<name>`.

## Evals

[`evals/`](evals/) tests `git` end to end. Each run builds a throwaway repository, runs headless
Claude Code (`claude -p`) with the working-tree plugins on one prompt, and then checks the
transcript and the repository. Recording shims in [`evals/bin/`](evals/bin/) stand in for `gh` and
`twg` at the front of `PATH`. The run's environment carries no credential variables and points
both CLIs at empty configuration directories, so a PR case reaches neither host. A run also fails
when a host call bypasses the shims, when a PR is written before its branch is pushed, and when a
create rewrites an open PR. [`evals/cases.mjs`](evals/cases.mjs) lists the cases and what each one
checks; the PR cases cover both hosts, nested repositories, a subdirectory, an unsupported host, a
failed login, a working directory that moves mid-run, and a run outside a repository. The `branch`
cases cover branch mode and what commit and PR mode do on a trunk branch. The `merge` cases cover
both places, each workflow row, most stops, and the plan that a merge prints when no typed command
allows it. A merge on the shims is recorded, not performed: a check reads the recorded call.

One path has no case, because a run is one prompt: a plain "yes" after a printed merge plan.

- `typed` cases type `/productivity:git …` and check the process. They run in default permission
  mode, so any denial means `allowed-tools` is missing a command.
- `auto` cases send plain words in auto permission mode. `fire` cases must start the skill. `skip`
  cases are near-misses, such as staging, amending, or rebasing, that must not start it.

Run from the repo root. Each run is a real Claude Code session: it needs an authenticated `claude`
CLI and spends real usage, and a full pass at 3 runs each takes hours. `--jobs N` sets how many
runs go in parallel (default 4); `--keep` keeps every run's directory, where only failed runs keep
theirs by default. Stage it: the typed cases once, then one tag at a time, then 3 runs for the tags you changed.

```bash
node plugins/productivity/evals/run.mjs --tag typed --runs 1   # finds a missing allowed-tools entry
node plugins/productivity/evals/run.mjs --tag merge --runs 3   # one tag: commit, pr, branch, merge, auto
node plugins/productivity/evals/run.mjs --case commit-small --runs 1
node plugins/productivity/evals/run.mjs                        # every case, 3 runs each
```

The runner prints one line per case with its passed runs, such as `3/3`. For a failed run, it adds
the first reason and the kept directory, which holds `repo/`, `transcript.jsonl`, and, when a shim ran, its `host-log.jsonl` and `host-state.json`. It exits 0 only
when every run of every case passed.

To add a case, add an entry to `evals/cases.mjs`. If it needs a new starting repository, add a
builder function to [`evals/fixtures.sh`](evals/fixtures.sh).

### `clarify`

[`evals/clarify/`](evals/clarify/) tests `clarify`. Each run copies a small fictional project
([`fixtures/project/`](evals/clarify/fixtures/project/)) to a throwaway directory and runs one
case in one arm. An arm is a way to ask: with no instruction (`none`), with the text of the
`speak-human` command that `clarify` replaced, or with `clarify`. The other arms show whether
the skill changes anything, and whether it is as good as what it replaced.

Three layers check each result:

- [`lint.mjs`](evals/clarify/lint.mjs) counts the sentence rules. A word limit fails a text only
  as a rate, because the skill lets the meaning outrank a limit.
- [`facts.mjs`](evals/clarify/facts.mjs) checks that exact text and numbers survive, and that
  each fact a case plants is still there with its condition and its certainty.
- [`judge.mjs`](evals/clarify/judge.mjs) asks a model whether the text keeps the meaning of its
  source or of the answer key. A change of meaning fails the run.

The judge also says which of two texts serves the reader better, in both orders, and only two
verdicts that agree count. This verdict is advisory and never fails a run. The judge is Claude and
it reads text that Claude wrote, so it can prefer the model's default style (compact, idiomatic,
several ideas in a sentence) to the rules. The rules are the measure, because they are what makes
the text easier for a person to read.

[`cases.mjs`](evals/clarify/cases.mjs) lists the cases. `speak` cases grade a reply against an
answer key. `persist` cases grade a reply after seven turns of other work and after a real
compaction. `write` cases rewrite a document that breaks the rules on purpose. `mechanics`
cases check the arguments, the refusals, and the speak record.

```bash
node --test "plugins/productivity/evals/clarify/*.test.mjs"            # the checkers' own tests, not in the gate
node plugins/productivity/evals/clarify/judge.mjs --calibrate           # the judge against samples with a known verdict
node plugins/productivity/evals/clarify/run.mjs --tag mechanics         # one tag: speak, write, persist, mechanics
node plugins/productivity/evals/clarify/run.mjs --case write-findings --runs 1
node plugins/productivity/evals/clarify/run.mjs                         # every case and arm, 3 runs each
```

Run the calibration after any change to the judge's instructions, and trust the judge only when
every sample has the expected verdict. The runner prints the number of sessions and judge calls
before it starts. It keeps every transcript and every graded text under `.tmp/clarify-evals/`,
with a `report.md`. It exits 0 only when the `clarify` arm passes every rule check and every
meaning check in every run. The report also gives the rule compliance of each arm.

Read the graded texts, not only the counts. When a text reads wrong and the checks passed, add the
missing fact to the case, or a sample to [`calibration.mjs`](evals/clarify/calibration.mjs).

## Maintaining it

Components live under [`build/`](build/); everything else in this directory is repo-side and is not
fetched by the marketplace. Editing, versioning, and releasing follow the standard plugin flow in
[`plugins/README.md`](../README.md) — bump `version` in
[`build/.claude-plugin/plugin.json`](build/.claude-plugin/plugin.json) per semver, and merging to
`main` triggers the release. Re-run the evals after changing a skill. The shipped scripts' tests
that the gate runs live in [`scripts/test/`](../../scripts/test/).
