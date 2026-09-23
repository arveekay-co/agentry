# productivity

Day-to-day workflow helpers for a Claude Code session — independent conveniences that install
together. Claude Code only: the skills run in forked subagents and dispatch `crew` tiers, which Codex
does not support.

There is no pipeline here and nothing to configure. Each component does one recurring chore that is
otherwise done by hand every time, and they do not depend on each other.

| Invoke | What it does |
|---|---|
| `/productivity:git-commit [extra context]` | Reads the staged diff, drafts a Conventional Commits message from it, and commits. Refuses to stage anything itself — what you staged is what gets committed. |
| `/productivity:git-pr [base] [--update\|--new] [--ready] [extra context]` | Pushes the current branch and opens a pull request into **the branch it was cut from**, inferred from commit topology rather than defaulting to `main`. Title and description are drafted from the commits and the diff that separate the two. An already-open PR on the branch stops the run and hands you the choice. |
| `/productivity:double-check [focus]` | Sends work that already exists to a critic that never sees your reasoning, rules on each finding against the artifact, applies only what survives, then verifies the fixes landed. Two subagents, two rounds, stop. |
| `/productivity:speak-human` | Sets a standing rule for the rest of the session: answer as if the reader just walked in — plain words first, every identifier glossed, every instruction runnable without a decision. |

**The `productivity:` prefix is required** — Claude Code namespaces a plugin's skills and commands
under its plugin name, and a bare `/speak-human` is an unknown command.

`git-commit` is also model-invocable: asking Claude to "commit this" in plain language fires it. The
other three run only when you type them.

## Install

```
/plugin marketplace add arveekay-co/agentry   # once per machine
/plugin install productivity@agentry
/reload-plugins
```

Installing this pulls in [`crew`](../crew/README.md) automatically — see below. To run your
in-progress edits instead of the published release, use the dev channel:
[`plugins/README.md`](../README.md#dev-channel).

`git-pr` additionally needs the GitHub CLI (`gh`) authenticated against the remote. Nothing else here
has a dependency outside `git`.

## What runs where

`git-commit` and `git-pr` are forked skills (`context: fork`): each runs in its own subagent with a
narrow tool allowlist, so the git work never touches the main session's context and the skill cannot
edit a file. `double-check` runs in the main session and dispatches its critic and verifier as
subagents. `speak-human` is a slash command that only changes how the session answers.

## The crew dependency

The three skills that dispatch subagents address them by plugin-qualified name — `crew:balanced` for
the forked git skills, `crew:deep` then `crew:balanced` for the two rounds of `double-check`. Those
tiers ship in [`crew`](../crew/README.md), declared here:

```json
"dependencies": [
  { "name": "crew", "version": "^3.0.0" }
]
```

Installing `productivity` installs `crew` with it, so the tiers resolve to the same pinned model and
effort on every machine.

**The `crew:` prefix is load-bearing.** Claude Code registers a plugin's agents under
`<plugin>:<name>` and resolves a skill's `agent:` field by exact match, falling back to
`general-purpose` with no warning. A bare `agent: balanced` therefore still runs — at the session's
own model and effort, silently unpinned. Anything added here that dispatches a tier writes it
qualified.

## Maintaining it

Components live under [`build/`](build/); everything else in this directory is repo-side and is not
fetched by the marketplace. Editing, versioning, and releasing follow the standard plugin flow in
[`plugins/README.md`](../README.md) — bump `version` in
[`build/.claude-plugin/plugin.json`](build/.claude-plugin/plugin.json) per semver, and merging to
`main` triggers the release.
