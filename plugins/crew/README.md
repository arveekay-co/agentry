# crew

Generic capability-tier subagents, for reuse across plugins and pipelines. Claude Code only: Codex
plugins cannot ship subagents.

Five subagents that differ from each other **only** in which model and effort level they run at.
Each is a capability tier, and the brief you hand it decides what the work is. A plugin author picks
a tier instead of choosing a model and an effort level for every step, and gets the same pinned
configuration on every machine.

## The tiers

A tier is picked by facts about the work, never by its subject. Code, copy, a spreadsheet, a
research question, and a browser task all go through the same table. Read the rows in order; the
first row whose facts all hold is the tier.

| # | Facts about the work | Tier | Model | Effort |
|---|---|---|---|---|
| 1 | A long run of actions where each depends on the one before, **and** it runs to the end with nobody watching | `exhaustive` | Opus 5.6 | `xhigh` |
| 2 | A decision, a diagnosis, or a design, **and** nothing checks it before it is relied on | `deep` | Opus 5.6 | `high` |
| 3 | One given rule applied to many independent items, **and** a later step, test, or person checks the output | `minimal` | Sonnet 5.6 | `medium` |
| 4 | One question about one thing, with a short answer, that is not a decision, a diagnosis, or a design. One long input read to answer it counts | `light` | Opus 5.6 | `low` |
| 5 | All other work: several parts, something to produce, a result that can be checked, a review | `balanced` | Opus 5.6 | `medium` |

`balanced` is the default, and it runs at Opus 5.6's own default effort. Adjectives move nothing:
"critical" and "complex" are not facts, and "nobody reads this before it goes to the client" is.

What a pick costs:

- **Each step up multiplies the wait before the first answer.** `deep` and `exhaustive` answer
  several times slower than `balanced`.
- **`minimal` is the only tier on a smaller model.** A wrong pick there gives a confident wrong
  answer, which is why its row needs both facts.
- **Review runs at `balanced`** unless the caller names a tier.

The agent files are numbered `1-minimal.md` … `5-exhaustive.md`, cheapest and fastest first.

## Install

```
/plugin marketplace add arveekay-co/agentry   # once per machine
/plugin install crew@agentry
/reload-plugins
```

To run your in-progress edits instead of the published release, use the dev channel — see
[`plugins/README.md`](../README.md#dev-channel).

### Requirements

- crew 4.1.0 and later require Claude Code 2.1.354 or later, the minimum for both models. If
  `claude update` cannot reach that version on the `stable` channel, set `autoUpdatesChannel` to
  `latest` or wait until `stable` catches up.
- Opus 5.6 requires 30-day data retention. In zero data retention (ZDR) organizations, all four Opus
  tiers fail with an error unless Anthropic confirms Opus 5.6 eligibility under ZDR and the
  organization accepts any required terms. `minimal` uses Sonnet 5.6, which requires no data
  retention.
- Enterprise organizations must allow Opus 5.6 before anyone can use it.
- If Opus 5.6 is unavailable, set `CLAUDE_CODE_SUBAGENT_MODEL=claude-opus-5-5` and
  `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1`. This runs all subagents, including `minimal` and
  subagents from other plugins, on Opus 5.5, except forked conversations, which inherit their
  parent's model. Tiers retain their effort levels.

## How a tier gets picked

**At run time, by the session.** Each tier's description states the facts that select it, so a
session that hands work to a subagent picks a tier from the brief. With crew installed, `balanced`
takes delegated general work in place of `general-purpose`, whatever model and effort the session
itself runs at. A session counts only the facts the brief states, so `minimal`, `deep`, and
`exhaustive` are reached when the brief states both of their facts.

**At authoring time, with the `tier` skill.** The author of a pipeline knows facts a brief leaves
out: whether a later step checks the output, and whether the step runs unattended. Ask which tier a
step needs, and the skill names the `crew:<tier>` to hard-code, or `none` when the step is too
small to dispatch or belongs to a specialist agent. `/crew:tier <the step>` names the tier and
stops; `/crew:tier <the work> and run it` also dispatches the work to that tier.

**By name.** Write the tier's name in the request: "use the deep agent to …". The name outranks the
table.

## Dispatching a tier from a plugin

Write the tier plugin-qualified as `crew:<tier>`. Through the Agent tool that is
`subagent_type: crew:deep`. From a skill, set both fields:

```yaml
---
name: my-skill
description: …
context: fork
agent: crew:balanced
---
```

Two ways to get `general-purpose` by accident, both silent — same output, none of the pinning:

- **Omitting `context: fork`.** The `agent:` field is inert without it.
- **Writing the bare tier name.** `agent: balanced` matches no agent, because a plugin registers its
  agents under `<plugin>:<name>`.

**What a tier expects from a brief.** Every tier carries the same standing contract: do what the
brief asks and stop there, cover every part of it, treat the final message as the entire
deliverable, separate what was verified from what was inferred, and send blockers back rather than
routing around them. **The brief outranks the tier body** where they disagree — so a brief that
needs a different output format, or that must forbid edits, says so and wins.

Leave `tools`, `skills` and `memory` unset if you fork or subclass one of these. A tier inherits
everything and carries no preloaded material, which is what keeps it generic; persistent memory
would undercut the fresh-context guarantee callers rely on.

## Depending on crew from another plugin

Add it to the depending plugin's manifest:

```json
{
  "name": "your-plugin",
  "dependencies": [
    { "name": "crew", "version": "^4.0.0" }
  ]
}
```

Installing that plugin then pulls `crew` in automatically, and its users get the tiers and the
`tier` skill in every session. The resolver reads agentry's `crew--v<version>` release tags, which
CI pushes on every release. A plugin that dispatches tiers only by name works on crew 3 and 4 and
can say `>=3.0.0 <5.0.0`. A plugin in a *different* marketplace also needs `crew`'s marketplace
listed in its `allowCrossMarketplaceDependenciesOn`.

Full dependency handling came with Claude Code 2.1.143. The tiers themselves need a later version:
[Requirements](#requirements).

## Evals

[`evals/`](evals/) tests which tier gets picked. Each run starts headless Claude Code (`claude -p`)
on one task with the working-tree build loaded and records the subagent the session dispatches. A
hook ends the run at the first dispatch, so a routing run takes a few seconds.

**The evals show that the pick follows the table. They do not show that a tier's model and effort
are the right ones for the work** — that needs a quality and speed comparison, which the task files
are built to be reused for.

A task records facts about the work (`shape`), and [`evals/derive.mjs`](evals/derive.mjs) derives the
expected tier from them. Each task has two expectations: one for a session that sees only the
brief, and one for an author who also knows the task's `pipeline` facts.

| Set | Tasks | What it measures |
|---|---|---|
| `core` | 100, 20 per tier | The pick for each tier across 13 domains. Half is `dev`, for tuning the descriptions; half is `holdout` |
| `mix` | 40 | Ordinary work at a realistic ratio, mostly `balanced`: does the pick drift upward |
| `trap` | 15 | Tier words used casually, and a deciding sentence attached to the wrong kind of work |
| `named` | 10 | A tier named in the request |
| `none` | 15 | Plugin steps that should dispatch no tier |
| `natural` | 20 | No instruction to delegate: does the session keep small work to itself |
| `binding` | 6 | Each tier runs on its pinned model and effort, through the Agent tool and through a forked skill |

```bash
node plugins/crew/evals/run.mjs --set core --split dev --runs 1     # after a description change
node plugins/crew/evals/run.mjs --set core --split dev --frame author --runs 1
node plugins/crew/evals/run.mjs --set binding                       # after a Claude Code update
node plugins/crew/evals/tasks.mjs                                   # check the task files
```

Run from the repo root. Runs need an authenticated `claude` CLI and spend real usage; a full pass
over every set is several hundred sessions. Frames, arms, and every flag are in the header of
[`evals/run.mjs`](evals/run.mjs). Results go to `.tmp/crew-evals/results/`.

Tune descriptions on `core` `dev` only, and run `holdout` and the other sets once on the final
wording, 3 runs each for `holdout` and `mix`. These counts gate a release of changed descriptions.
A task counts by the outcome of most of its runs:

- `binding` passes every case, and every `named` task picks the named tier.
- No task that does not expect `minimal` picks it, and no task that does not expect `exhaustive`
  picks it. The report prints both as run counts, which must be 0.
- On `core` `holdout`: at least 38 of 50 tasks pick the expected tier, and at most 3 go to a
  non-crew agent.
- On `mix`: at most 4 tasks that do not expect `deep` pick it.

4.0.0 shipped with one accepted miss against the `minimal` gate; it and the follow-up are recorded
in [`docs/README.md`](docs/README.md#roster-of-record-2026-08-04).

The task fields and the rules for writing a task are in [`evals/README.md`](evals/README.md).

## Re-check these when Claude Code updates

The roster is only worth what the harness honours. `--set binding` checks the first two.

- **`effort:` binding.** If the field is ignored, every tier runs at session effort and the lineup
  means nothing.
- **Model pinning.** Opus 5.6 and Sonnet 5.6 have no dated model IDs, so `claude-opus-5-6` and
  `claude-sonnet-5-6` are as pinned as the IDs allow. Switch to dated IDs once they ship.
- **Two environment variables outrank frontmatter.** `CLAUDE_CODE_EFFORT_LEVEL` puts every tier on
  one effort level, and `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` puts every tier on one model.
  `CLAUDE_CODE_SUBAGENT_MODEL` without it is only a default: since Claude Code 2.1.251, the tier's
  own model wins.
- **A dispatch can carry its own `model`.** The Agent tool accepts one, and the eval runner records
  each dispatch that names a crew tier with a model as a pin violation.
- **Effort ladders re-base every model generation.** A setting carried across a model bump is a
  carried-over cost, not a carried-over quality level. The tiers keep the effort levels chosen on
  Opus 5 and Sonnet 5; they have not been re-measured on the 5.5 or 5.6 models.

## Where the roster came from

[`docs/`](docs/) holds the research that seated these five pairs and the record of what changed
since: [`docs/README.md`](docs/README.md). It is repo-side only — the marketplace fetches `build/`
and nothing else, and nothing under `build/` cites it.

## Editing the agents

Everything between the `# <name>` heading and the `## This tier` heading is **byte-identical across
all five files**, so a caller can swap one tier name for another and change nothing else about the
brief. Change that block in all five together, or not at all.

The frontmatter and the closing `## This tier` section are per-tier. The description is what a
session reads to pick the tier, so it states the row of the table and that `balanced` is the
default; the `tier` skill holds the whole table. Change a row in every place that states it, then re-run the evals: the description and the
`## This tier` section of the agent file, the skill, the table above, and `evals/derive.mjs` with
its tests.

Bump `version` in `build/.claude-plugin/plugin.json` per semver; merging to `main` is what triggers
the release. Flow: [`plugins/README.md`](../README.md#releasing-a-plugin).
