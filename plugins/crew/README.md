# crew

Generic capability-tier subagents, for reuse across plugins and pipelines.

Five subagents that differ from each other **only** in which model and effort level they run at. None
of them is a critic, a validator, or an executor — each is a capability tier and nothing more, and the
brief you hand it decides what the work is. The same activity shows up at several tiers, differing by
difficulty, stakes, and how long a chain has to hold.

The point of shipping them as a plugin is that other plugins can **depend** on them: a skill in
another plugin dispatches `crew:deep` or `crew:balanced` by name and gets the same pinned
configuration on every machine, instead of each plugin inventing its own agent roster.

## The tiers

| Tier | Model | Effort | Reach for it when |
|---|---|---|---|
| `minimal` | Sonnet 5.5 | `medium` | Transcription-shaped output, each item standing alone, a later stage checking the result. Its whole warrant is price and latency on that shape. |
| `light` | Opus 5.5 | `low` | Answers consumed without review, or a context large enough that re-sending it to Sonnet costs more than Sonnet saves. |
| `balanced` | Opus 5.5 | `medium` | The default working tier. Wide-and-shallow work with many independent findings, and review-shaped work. |
| `deep` | Opus 5.5 | `high` | A step with no local verifier and no cheap test. |
| `exhaustive` | Opus 5.5 | `xhigh` | A chain that runs unattended to completion where every step must hold. |

Listed cheapest-and-fastest first; the files are numbered `1-minimal.md` … `5-exhaustive.md` so the
ordering survives in the filesystem. Going down the list buys quality and chain reliability and spends
latency and money.

**Four things worth knowing before you route work.** The figures here were measured on Opus 5 and
Sonnet 5 and have not been re-measured on the 5.5 models:

- **`minimal` → `light` is the largest step on the board**, and it is where the model changes. It is
  also the only step where a mis-route produces a confidently wrong answer rather than a slow one.
- **`deep` costs roughly 3× the time to a first answer token against `balanced` for about 5% more
  quality.** Poor value on short or mechanical work.
- **`exhaustive` is not a general "best" tier, and is specifically wrong for review.** Measured on
  review work it found *fewer* real defects than the tier below while producing about 4× the
  nitpicks. Its case is unattended chain length, not depth.
- **Effort is a latency dial, not a throughput dial.** Raising it barely changes streaming speed; it
  multiplies the wait before the first answer token — 22× across the Opus ladder.

Full score table, the six configurations that were cut, and 50 worked use cases per tier:
[`docs/SYNTHESIS.md`](docs/SYNTHESIS.md).

## Install

```
/plugin marketplace add arveekay-co/agentry   # once per machine
/plugin install crew@agentry
/reload-plugins
```

To run your in-progress edits instead of the published release, use the dev channel — see
[`plugins/README.md`](../README.md#dev-channel).

## Dispatching a tier

**By name, from a session.** Write the tier's name in the request. The agent descriptions are written
to be non-diagnostic — they describe no domain and no task type — so Claude will not select one by
inferring a fit from the work. Naming it is the mechanism.

**From a skill.** Set both fields, and write the tier plugin-qualified as `crew:<tier>`.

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
  agents under `<plugin>:<name>`. Claude Code resolves `agent:` by exact match and falls back to
  `general-purpose` with no warning. Verified on 2.1.220 (2026-08-04): `agent: crew:balanced` ran
  `claude-opus-5` at `effort: medium` against a session set to `high`, while `agent: balanced` ran
  `claude-opus-5` at the session's `high`.

Dispatching a tier through the Agent tool takes the same qualified name — `crew:deep`, not `deep`.

**What a tier expects from a brief.** Every tier carries the same standing contract: do what the brief
asks and stop there, cover every part of it, treat the final message as the entire deliverable,
separate what was verified from what was inferred, and send blockers back rather than routing around
them. **The brief outranks the tier body** where they disagree — so a brief that needs a different
output format, or that must forbid edits, says so and wins.

Leave `tools`, `skills` and `memory` unset if you fork or subclass one of these. A tier inherits
everything and carries no preloaded material, which is what keeps it generic; persistent memory would
undercut the fresh-context guarantee callers rely on.

## Depending on crew from another plugin

Add it to the depending plugin's manifest:

```json
{
  "name": "your-plugin",
  "dependencies": [
    { "name": "crew", "version": "^3.0.0" }
  ]
}
```

Installing that plugin then pulls `crew` in automatically. The resolver reads agentry's
`crew--v<version>` release tags, which CI pushes on every release. A plugin in a *different*
marketplace also needs `crew`'s marketplace listed in its `allowCrossMarketplaceDependenciesOn`.

Requires Claude Code ≥ 2.1.143 for full dependency handling.

## Re-check these when Claude Code updates

The roster is only worth what the harness honours.

- **`effort:` binding.** If the field is ignored, every tier runs at session effort and the lineup
  means nothing. Verified binding on Claude Code 2.1.220 (2026-08-03). To re-verify, dispatch two
  tiers and read the `effort` field on the assistant entries in
  `~/.claude/projects/<project>/<session-id>/subagents/agent-<agentId>.jsonl`. Do **not** verify by
  comparing durations — a trivial prompt spends no thinking budget at any rung.
- **Model pinning.** Opus 5.5 and Sonnet 5.5 have no dated model IDs, so `claude-opus-5-5` and
  `claude-sonnet-5-5` are as pinned as the IDs allow. Switch to dated IDs once they ship.
- **`CLAUDE_CODE_SUBAGENT_MODEL` outranks frontmatter.** Set anywhere, every tier collapses onto one
  model and the lineup stops meaning anything.
- **Effort ladders re-base every model generation.** A setting carried across a model bump is a
  carried-over cost, not a carried-over quality level. Re-run the roster's reasoning at the next
  model release rather than assuming it transferred. **Outstanding as of 3.2.0:** the Opus tiers moved
  to Opus 5.5 and `minimal` to Sonnet 5.5, all keeping the effort levels chosen on Opus 5 and Sonnet 5. Opus 5.5 defaults to `medium`, so `balanced` now runs at the model's default effort, not `deep`.

## Where the roster came from

[`docs/`](docs/) holds the research: the synthesis that seated these five pairs, the brief that
produced it, and the three consolidated evidence reports behind it. It is repo-side only — the
marketplace fetches `build/` and nothing else.

**Nothing under `build/` cites it, deliberately.** A tier that knows how it was benchmarked is a tier
reasoning about its own placement instead of doing the work in front of it. Read `docs/` to make a
routing decision; do not hand it to the agent that runs the result.

## Editing the agents

Everything between the `# <name>` heading and the `## This tier` heading is **byte-identical across
all five files**, so a caller can swap one tier name for another and change nothing else about the
brief. Change that block in all five together, or not at all.

Only the frontmatter values and the closing `## This tier` section are per-tier. That section names
the rung's documented failure mode and what to do about it — a tier cannot re-route itself, but it can
flag a mis-fit in its report.

Bump `version` in `build/.claude-plugin/plugin.json` per semver; merging to `main` is what triggers
the release. Flow: [`plugins/README.md`](../README.md#releasing-a-plugin).
