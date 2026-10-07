# productivity

Day-to-day workflow helpers for a Claude Code session — independent conveniences that install
together. Claude Code only: the `git` skill dispatches a `crew` subagent and pre-approves its
commands with `allowed-tools`, and Codex supports neither.

| Invoke | What it does |
|---|---|
| `/productivity:git commit [extra context]` | Reads the staged diff, drafts a Conventional Commits message from it, and commits. It never stages anything itself: what you staged is what gets committed. |
| `/productivity:git pr [base] [--update\|--new] [--ready] [extra context]` | Pushes the current branch and opens a draft pull request on GitHub or Bitbucket Cloud into **the branch it was cut from**, not `main` by default. The title and description come from the commits and the diff. If a PR is already open on the branch, the run stops and gives you the choice. |
| `/productivity:speak-human` | Sets a standing rule for the rest of the session: answer as if the reader just walked in — plain words first, every identifier glossed, every instruction runnable without a decision. |

**The `productivity:` prefix is required.** Claude Code namespaces a plugin's skills and commands
under its plugin name, so a bare `/speak-human` is an unknown command.

You don't have to type `git`. Claude also runs it when you ask in plain words ("commit this", "open a
PR") and when its own task reaches a commit or PR step. With no mode word, it runs commit mode. The
skill decides *how* to commit or open a PR; your session's usual rules still decide *whether* to.

What gets committed: the skill itself never stages files. When you ask in plain words and nothing is
staged, Claude stages the changed files you mean first and names them. When some files are staged,
only those are committed. A typed `/productivity:git commit` with nothing staged stops and asks you
to stage.
`speak-human` runs only when you type it.

## Install

```
/plugin marketplace add arveekay-co/agentry   # once per machine
/plugin install productivity@agentry
/reload-plugins
```

Installing this pulls in [`crew`](../crew/README.md) automatically. To run your in-progress edits
instead of the published release, use the dev channel: [`plugins/README.md`](../README.md#dev-channel).

PR mode also needs the CLI for the repository's host, authenticated against the remote:

| Remote | CLI |
|---|---|
| GitHub, and GitHub Enterprise hosts that `gh` is authenticated to | GitHub CLI, `gh` |
| Bitbucket Cloud | Atlassian's `twg` (`twg bitbucket …`), with a Bitbucket token from `twg setup bitbucket` or `TWG_BBC_USER`/`TWG_BBC_TOKEN` |

The host comes from the remote of the repository the session is working in — the innermost one when
repositories are nested. Any other host (GitLab, Bitbucket Data Center, a local-path remote) stops PR
mode with a one-line error.

On Bitbucket the PR opens inside the remote's own repository; `twg` cannot open a PR from a fork into
its parent. On both hosts a branch and base pair has one open PR.

## How `git` works

The skill runs in the main session, so the message can use what the conversation says about *why*
the work was done.

- **Main session:** runs the short checks (anything staged, the branch, the remote and its host, the
  base, an open PR), drafts the text, and runs `git commit`, `git push`, and the host CLI's PR
  create or update (`gh pr …` on GitHub, `twg bitbucket pull-requests …` on Bitbucket Cloud).
- **Explorer subagent (`crew:balanced`):** reads a large change and sends back short, fixed-format
  findings. It only reads, and it keeps a large diff out of the main session. The main session reads
  a small change itself.

Both modes start by recording the repository (`git rev-parse --absolute-git-dir`) and check it again
before every write: commit, push, PR create or update. Outside a git repository the run stops. If the
working directory has moved to a different repository mid-run, it stops without writing.

**Permissions.** When you type `/productivity:git …`, the skill's `allowed-tools` pre-approves its
commands for that turn, including the explorer's. When Claude starts the skill on its own, Claude
Code applies no pre-approval. The writes (`git commit`, `git push`, `gh` or `twg`) then ask for permission
like any other command. In PR mode, so do the skill's scripts, the PR steps file, and a few git queries.
Auto mode handles these without prompts. To skip the commit prompt in default mode, add
`Bash(git commit --cleanup=whitespace -F - *)` to your `permissions.allow`.

The skill follows the [Agent Skills](https://agentskills.io/specification) layout:

- `build/skills/git/SKILL.md`: the rules and commit mode.
- `references/pr.md`: PR mode, loaded only for a PR.
- `assets/explorer-brief.md`: the subagent prompt, loaded only for a large change.
- `scripts/check-message.sh`: checks a draft header line (format, type, 72 characters, breaking
  footer) before the write.
- `scripts/resolve-base.sh`: ranks the possible PR bases.
- `scripts/detect-host.sh`: reads a remote and prints its host (`github` or `bitbucket`) and its
  `<owner>/<name>` repository.

Each script prints its usage with `--help`.

The generated prose follows ASD-STE100 (Simplified Technical English) sentence rules: short
sentences, the active voice, and one term for one thing.

## The crew dependency

The explorer is `crew:balanced`, dispatched through the Agent tool. That tier ships in
[`crew`](../crew/README.md), declared here:

```json
"dependencies": [
  { "name": "crew", "version": "^3.0.0" }
]
```

Installing `productivity` installs `crew` with it, so the explorer runs at the same pinned model and
effort on every machine. **Write the tier as `crew:balanced`, never `balanced`.** Claude Code
registers a plugin's agents under `<plugin>:<name>`.

## Evals

[`evals/`](evals/) tests `git` end to end. Each run builds a throwaway repository, runs headless
Claude Code (`claude -p`) with the working-tree plugins on one prompt, and then checks the
transcript and the repository. Recording shims in [`evals/bin/`](evals/bin/) stand in for `gh` and
`twg` at the front of `PATH`. The run's environment carries no credential variables and points
both CLIs at empty configuration directories, so a PR case reaches neither host. A run also fails
when a host call bypasses the shims, when a PR is written before its branch is pushed, and when a
create rewrites an open PR. [`evals/cases.mjs`](evals/cases.mjs) lists the cases and what each one
checks; the PR cases cover both hosts, nested repositories, a subdirectory, an unsupported host, a
failed login, a working directory that moves mid-run, and a run outside a repository.

- `typed` cases type `/productivity:git …` and check the process. They run in default permission
  mode, so any denial means `allowed-tools` is missing a command.
- `auto` cases send plain words in auto permission mode. `fire` cases must start the skill. `skip`
  cases are near-misses, such as staging, amending, or rebasing, that must not start it.

Run from the repo root. Each run is a real Claude Code session, so a full pass takes a few minutes
and a few dollars.

```bash
node plugins/productivity/evals/run.mjs                        # every case, 3 runs each
node plugins/productivity/evals/run.mjs --tag auto --runs 5    # triggering only, 5 runs
node plugins/productivity/evals/run.mjs --case commit-small --runs 1
```

The runner prints one line per case with its passed runs, such as `3/3`. For a failed run, it adds
the first reason and the kept directory, which holds `repo/`, `transcript.jsonl`, and, when a shim ran, its `host-log.jsonl` and `host-state.json`. It exits 0 only
when every run of every case passed.

To add a case, add an entry to `evals/cases.mjs`. If it needs a new starting repository, add a
builder function to [`evals/fixtures.sh`](evals/fixtures.sh).

## Maintaining it

Components live under [`build/`](build/); everything else in this directory is repo-side and is not
fetched by the marketplace. Editing, versioning, and releasing follow the standard plugin flow in
[`plugins/README.md`](../README.md) — bump `version` in
[`build/.claude-plugin/plugin.json`](build/.claude-plugin/plugin.json) per semver, and merging to
`main` triggers the release. Re-run the evals after changing the skill. The shipped scripts' tests
that the gate runs live in [`scripts/test/`](../../scripts/test/).
