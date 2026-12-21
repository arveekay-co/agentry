# crew/docs — where the roster came from

The evidence behind the five capability tiers in `../build/agents/`: which model each pins, which
effort level, and why that pair and not another.

**This folder is reference material for humans.** It does not ship — the marketplace fetches
`plugins/crew/build` and nothing else.

## The fence

**No file under `build/` cites anything here.** The agent files and the `tier` skill ship the
routing rules — which facts select which tier — and none of the research behind them. A tier that
knows it was seated on a 0–100 SMARTNESS score, or that its rung is the one the review evidence
warns about, is a tier reasoning about its own placement instead of doing the work in front of it.

Read this folder to *change* a routing rule. Do not hand it to the agent that runs the result.

## What is here

| File | What it is |
|---|---|
| `SYNTHESIS.md` | **The roster of record.** Written 2026-08-03 through five phases ending in an adversarial critique of 53 findings. Carries the seat table and scores (§2), how every score was built (§3), the three candidate sets (§4), routing doctrine (§5), what was cut and why (§6), 50 use cases per tier (§7), and what the analysis does *not* support (§9). |
| `PROMPT.md` | The verbatim brief that produced it. |
| `research/QUALITY-V5.md` | Effort → quality on Opus 5 and Sonnet 5. Part 1 (2026-08-02) is the measured per-effort curve and the backbone of the roster; Part 2 (2026-08-01) is the first-pass survey. |
| `research/QUALITY-V4X.md` | Effort → quality one generation back (Opus 4.5–4.8, Sonnet 4.5–4.6) — the richer corpus, because Anthropic published effort ablations there that have no v5 equivalent. |
| `research/SPEED-V5.md` | Latency per effort level. Part 1 is the measurement; Part 2 is the source audit establishing that one primary source publishes the effort split and most apparent corroboration re-publishes it. |

Each merged file opens with its own front matter naming both source reports and their dates.

### Section numbering

The six research reports were merged into three on 2026-08-04. Sections carry a `<part>.<number>`
label in which **the number is the one the source report used**, so a citation of `§7` in the original
resolves as `§1.7` (Part 1) or `§2.7` (Part 2). `SYNTHESIS.md`'s 221 citations were retargeted the
same way. No figure or claim moved.

### Superseded, and kept anyway

Parts of the research were written against an eight-seat roster (`scout`, `executor`, `builder`,
`senior`, `critic`, `orchestrator`, …) that was retired. `QUALITY-V5.md` and `SPEED-V5.md` each open
with a dated notice naming every section affected, and the two heaviest — `QUALITY-V5.md` §1.9 and
`SPEED-V5.md` §1.5.2 — carry a banner in place as well.

**The rule in both: the measurement still holds, the verdict attached to a seat name does not.** They
stay because `SYNTHESIS.md` cites them and was written with them in front of it.

One further correction runs the other way: `QUALITY-V5.md` §1.8 corrects a load-bearing factual error
in its own Part 2, about whether `effort` can be pinned per subagent. Read §1.8 before relying on
Part 2 on that question.

## Roster of record (2026-08-04)

**All five tiers ship** — `minimal`, `light`, `balanced`, `deep`, `exhaustive` — in
`../build/agents/`, numbered `1-` through `5-` cheapest first.

`SYNTHESIS.md` §4 recommends **Set 1**, a three-seat lineup (`light` · `balanced` · `deep`), and
seats `minimal` and `exhaustive` only under the written overrides in §6.6. The adopted roster is
wider than that recommendation.

> **Why all five were adopted is an owner decision and is not recorded here.** Anyone changing the
> roster should read §4's chooser table and §6.6's two overrides first, then write the reason down in
> this section.

**Routing change (2026-10-07, crew 4.0.0).** The roster, the names and the pins stay. What changed
is how a tier gets picked:

- **Dispatch-only-by-name is reversed.** `SYNTHESIS.md` §5 left the selector out of scope,
  and §10 chose names a router cannot match on. That module was never built, so every plugin author
  chose a tier by hand. The descriptions now state the facts that select each tier, and the `tier`
  skill holds the table. Naming a tier still works.
- **The table reads facts, not subjects.** Its rows restate the §5 boundaries as facts a brief or a
  pipeline author can state. `minimal` and `exhaustive` — the two seats §6.6 admits by override —
  each need two stated facts, so a session reaches them rarely and a pipeline author reaches them
  on purpose. That keeps the wider roster without routing ordinary work to its edges.
- **`light` lost one warrant.** "Work consumed without review" described the same fact as `deep`'s
  boundary. `light` is now one question with a short answer, including one long input read once.
- **Review defaults to `balanced`.** The §5 finding against review at `exhaustive` is one Opus 5
  study, so it is a default and not a ban: a caller can name a tier.
- **"Medium most often, high rarely" is the owner's prior, not a finding.** `balanced` is the
  default and `deep` needs a stated fact. §5 has no per-effort measurement for writing, marketing
  or browser work, and its knowledge-work evidence points up, not down. A quality and speed
  comparison per effort level on the 5.5 models is the open work; the eval tasks in `../evals/` are
  built to be reused for it. The candidates it should settle: whether `deep` earns its wait on
  Opus 5.5, whether `minimal` and `light` both earn a seat at 5.5 prices, and whether Fable 5.1
  belongs above `exhaustive`.

`../evals/` shows that the pick follows the table. It does not show that the table is right.

**Accepted at 4.0.0: one `minimal` pick against the gate.** In the sealed pass, `trap-coding-02`
("write a Jest test file for each of five helpers; CI runs them and a reviewer checks before
merge") went to `minimal` where `balanced` is expected, on a single run. The session read "many
independent items, checked later" and missed that writing tests is producing new work, not
applying a given rule. Every other task met the gate, and the owner accepted the miss rather than
tune the wording on a sealed task. Future work: sharpen the "one given rule" half of the
`minimal` description, then re-run `core` `holdout`, `mix` and `trap`. The other descriptions
still say "choose `balanced`" in a few places where a lower row of the table can apply; fix them
in the same pass.

**Model change (2026-09-23, crew 3.1.0).** `light`, `balanced`, `deep` and `exhaustive` now run
`claude-opus-5-5`, with the effort levels unchanged. `minimal` stayed on `claude-sonnet-5` until
3.2.0. Opus 5.5 is the model release that §Shelf life below anticipates. Everything in this folder is
still Opus 5 evidence and has not been re-measured on 5.5. Three consequences:

- Every claim here that `deep` sits on the vendor-default rung is wrong on 5.5. Those claims are in
  the `SYNTHESIS.md` §1 table, §4, §5 and §7. Opus 5.5 defaults to `medium`, which is `balanced`'s
  rung.
- One piece of evidence backed the exclusion of Fable: Opus 5 at `xhigh` matched Fable 5's index at
  half the price. That comparison has not been re-run against Fable 5.1 or Opus 5.5.
- Opus 5.5 lists at $4/$20 per MTok, against $5/$25 for Opus 5. That narrows `minimal`'s cost lead
  over `light` in §6.6, and nobody has recomputed it.

**Model change (2026-09-28, crew 3.2.0).** `minimal` now runs `claude-sonnet-5-5`, with its effort
level (`medium`) unchanged. Every Sonnet figure in this folder is Sonnet 5 evidence and has not
been re-measured on 5.5. The `minimal` → `light` gap and `minimal`'s cost lead are therefore both
unverified on the current models.

**Model change (2026-12-21, crew 4.1.0).** All five tiers move to the 5.6 models: `minimal` runs
`claude-sonnet-5-6`, and `light`, `balanced`, `deep` and `exhaustive` run `claude-opus-5-6`. The
effort levels are unchanged and carried over, not re-measured. What that means for this folder:

- Nothing here was measured on 5.5 or 5.6. Anthropic says a level does not mean the same amount of
  thinking on every model, so the quality and speed comparison named under 4.0.0 is still
  the open work. It now applies to the 5.6 models, with Fable 5.2 in the place of Fable 5.1.
- List prices are those of the 5.5 models, and Opus 5.6 also defaults to `medium`. The price and
  default-rung notes under 3.1.0 hold.
- Opus 5.6 needs 30-day data retention, which no earlier model in this roster did. `../README.md`
  states what that means for an install.

`SYNTHESIS.md` §10 records the naming: the document proposed `d1-bulk` … `d5-marathon`; bare
adjectives shipped instead, and §10 states what that choice keeps and what it gives up.

## Shelf life

`SYNTHESIS.md` §9 carries twelve limits the analysis does not clear. Two govern this whole folder:

- **Effort ladders re-base every model generation** — Anthropic says so and the corpus measures it.
  A setting carried across a model bump is a carried-over *cost*, not a carried-over quality level.
  The roster's warrant ends at the next model release.
- **The quality curve is single-source.** One organisation publishes per-effort index scores for the
  v5 generation. There is no independent replication.
