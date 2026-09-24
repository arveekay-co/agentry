# Generic subagent lineups — three recommended sets of (model × effort) pairings

**Written 2026-08-03.** Source evidence: the six research reports available at the time, since
consolidated into the three in `research/` — `QUALITY-V5.md`, `QUALITY-V4X.md` and `SPEED-V5.md`,
each carrying its two source reports as Part 1 and Part 2. Every figure here traces to one of them or
to arithmetic shown in §3. Nothing outside that evidence folder was read and no network access
occurred.

**Citations were retargeted on 2026-08-04** when the six reports were merged into three. Section
numbers preserve the originals behind a part prefix: what this document cited as `QUALITY-2.md §7`
now reads `QUALITY-V5.md §1.7`. No figure, claim or conclusion moved.

**What this document is.** A *subagent seat* here is a reusable configuration you can dispatch work
to. Its entire identity is a pair: which model runs it (**Opus 5** or **Sonnet 5**) and which **effort
level** it is pinned at. Effort is Anthropic's single request-level dial controlling how many tokens
the model spends on thinking, text and tool calls; the ladder is `low` · `medium` · `high` · `xhigh` ·
`max`, plus a non-reasoning variant on Sonnet 5. There is no `min` rung (`SPEED-V5.md` §1.4 flags the
secondary sources claiming one as unreliable). `high` is the default for both models. No seat below
carries a task role, a prompt, a tool policy or a persona — the pair is the whole seat, which is the
requesting user's own emphasised constraint.

This report was written through five phases ending in an adversarial critique of 53 findings and an
independent adjudication of every one. Appendix A records what was challenged and what changed.

---

## 1. The short version

Opus 5 and Sonnet 5 offer **eleven dispatchable configurations** between them. **Five are worth
building a seat around.** The other six either lose on every axis to something already in the lineup
or sit so close to a neighbour that a separate seat buys nothing.

| Seat | Model | Effort | One-line identity |
|---|---|---|---|
| `minimal` | Sonnet 5 | `medium` | The throughput floor. Cheap and fast on turn-matched mechanical volume, and nothing else. **Conditional.** |
| `light` | Opus 5 | `low` | Opus-grade judgment at minimum deliberation. The cheapest priced cell on the grid on hard multi-turn work. |
| `balanced` | Opus 5 | `medium` | The workhorse. Best quality-per-dollar rung on the ladder, at $112 per index point. |
| `deep` | Opus 5 | `high` | The vendor default rung. Hard single steps with no cheap local verifier. |
| `exhaustive` | Opus 5 | `xhigh` | Chains that run unattended and must hold at every step. **Conditional.** |

The three sets are three **different generating rules** over those five cells, not three quality
levels. No set is a subset of another, and their seat counts differ.

- **Set 1 — THE MEASURED CORE** (`light` · `balanced` · `deep`): seat only the cells the cut rule
  leaves standing on their own, with no written override and no estimated quality figure anywhere.
  **Recommended default.**
- **Set 2 — THE BARBELL** (`minimal` · `light` · `balanced` · `exhaustive`): buy the two Opus rungs
  the v5 measurements actually name as peaks, plus a throughput floor. Widest span, most exposure to
  estimates.
- **Set 3 — THE TWO-BUCKET** (`minimal` · `deep`): one boundary, answerable before the task runs.
  Minimises routing error, accepts structural overpayment.

**Three findings drive the whole design.**

1. **Effort is a latency dial, not a throughput dial.** Raising it barely changes streaming speed
   (Opus 5 moves 51.3 → 54.3 tokens/sec across the entire ladder; Sonnet 5 moves 62.1 → 74.2) but
   multiplies the wait before the first answer token by **22× on Opus 5** (3.30 s → 73.74 s) and
   **99× on Sonnet 5** (1.71 s → 168.57 s) (`SPEED-V5.md` §1.2). Every latency trade below is a thinking
   trade.
2. **Effort's value scales with how many sequential steps must all succeed, not with how hard any
   single step is** (`QUALITY-V5.md` §1.7). On wide-and-shallow work more effort measurably makes results
   *worse* — three separate v5 instruments show non-monotonicity (`QUALITY-V5.md` §1.6). On one long
   agentic chain, a single effort rung moved first-try-perfect completion from **28% to 89%**
   (`QUALITY-V5.md` §1.7, prior-generation study). This is why LONG-HORIZON is its own column and not a
   restatement of quality.
3. **Sonnet's cost advantage inverts on hard multi-turn work.** Backing token volumes out of the
   published dollar figures shows Sonnet re-sending context **2.81× more often** than Opus 5 `low` on
   the same benchmark suite (§3.4). At standard pricing the Sonnet floor seat therefore costs *more*
   than the Opus rung above it on hard work, and less only on turn-matched mechanical volume. **The
   floor seat earns its place on exactly the workload it is routed and nowhere else.**

**Two configurations that look attractive and are not.** **Sonnet 5 `max`** is beaten by Opus 5
`medium` on all five columns — 53 vs 56 index, $6,015 vs $1,115 to run the same suite at standard
pricing, 179.4 s vs 21.6 s per turn. It is also the pair the requesting user named himself, and the
one place his own 5×-slowdown rule fires (§6.2). **Opus 5 `max`** buys +1 index point over
`exhaustive` for $926, 29 s more per turn and a *lower* long-horizon score; it fails two independent
gates.

**The recommendation is Set 1**, on the reader assumption that dispatch is attended, workload
difficulty is mixed, no single workload class dominates volume, and you would rather not deploy a seat
whose case rests on an estimate. Switch to Set 2 if your workload is genuinely bimodal, to Set 3 if
your task metadata is poor.

---

## 2. The seats and their scores

### 2.1 Direction and anchors — read before the table

All four score columns are **relative across the full eleven-cell grid**, including the six cells that
were cut, so a score means the same thing everywhere in this document. Every anchor is a real cell
inside that grid, so no score falls outside 0–100.

| Column | Range | Better direction | Anchor at 0 | Anchor at 100 |
|---|---|---|---|---|
| **SPEED** | 0–100 | **higher = faster** | Sonnet 5 `max`, 179.4 s per turn | Sonnet 5 non-reasoning, 14.2 s per turn |
| **SMARTNESS** | 0–100 | **higher = smarter** | AA Intelligence Index v4.1 = 42 (measured grid floor) | index = 61 (measured grid ceiling) |
| **COST** *(canonical)* | 0–100 | **higher = MORE EXPENSIVE — high is bad** | $0 | Sonnet 5 `max`, $6,015 to run the index suite at standard pricing |
| **COST-TM** *(supplementary)* | 0–100 | **higher = MORE EXPENSIVE — high is bad** | $0 | same anchor, turn-matched workload |
| **LONG-HORIZON** | 0–100 | **higher = more reliable** | 0% chance of finishing a 20-step chain with no human correction | 100% chance |

**COST is the canonical cost column** — it answers the requested "relative COST (0–100)" literally.
**COST-TM** is a supplementary workload counterfactual, printed because it is the only place the floor
seat's case is visible. A downstream module asked for "the cost score" takes COST.

**Label key, carried on every cell.** **M** measured · **D** derived (arithmetic on measured figures) ·
**D(M)** derived by a stated transform from a measured input · **E** estimated (interpolated; range
given) · **X** modelled (stated model, estimated parameters; band given).

### 2.2 The five seats

| Seat | Model | Effort | SPEED | SMARTNESS | COST *(canonical)* | COST-TM | LONG-HORIZON |
|---|---|---|---|---|---|---|---|
| `minimal` *(conditional)* | Sonnet 5 | `medium` | **99** D | **16** E *(11–32)* | **11** D(E) | **6** D(E) *(6–7)* | **38** X *(7–38)* |
| `light` *(core)* | Opus 5 | `low` | **89** D | **47** D(M) | **9** D(M) | **9** D | **62** X *(0–62)* |
| `balanced` *(core)* | Opus 5 | `medium` | **83** D | **74** D(M) | **19** D(M) | **16** D | **79** X *(7–79)* |
| `deep` *(core)* | Opus 5 | `high` | **65** D | **89** D(M) | **33** D(M) | **26** D | **89** X *(28–89)* |
| `exhaustive` *(conditional)* | Opus 5 | `xhigh` | **44** D | **95** D(M) | **48** D(M) | **36** D | **94** X *(53–94)* |

*Higher is better on SPEED, SMARTNESS and LONG-HORIZON. Higher is **worse** on COST and COST-TM.
Conversions: +5.26 SMARTNESS = +1 index point ≈ +1.8% relative quality at mid-ladder; −10 SPEED ≈
1.29× slower. The LONG-HORIZON parentheses are a band, not a confidence interval — the low end is the
no-generational-transfer reading (§3.5).*

**"Core" versus "conditional" is not a fifth score.** A core seat survives the cut rule of §6 on its
own. A conditional seat is cut by the rule and readmitted by a written override that names an
operator-observable property the columns cannot express. Two of the five are conditional, and both are
absent from the recommended default set.

### 2.3 The two rows that shape the design

- **`minimal` → `light` is the largest single step on the board**: +31 SMARTNESS, +24
  LONG-HORIZON, and it is also the model boundary. It is the only step where a mis-route turns into a
  silently wrong answer rather than a slow one.
- **`deep` → `exhaustive` is +5.3 SMARTNESS, but the modelled chain-failure rate halves**, 11.3%
  → 5.8% over 20 steps. That seat split is justified by task *shape*, not by depth, and it is the
  least-supported claim in this report (§9).

### 2.4 The six configurations that were cut, for context

Same scales, same anchors. Three Sonnet cells carry no cost score because `QUALITY-V5.md` §1.3 publishes
no token volume for them; each is cut on a test that does not need one (§6.4).

| Cut cell | SPEED | SMARTNESS | COST | COST-TM | LONG-HORIZON | Cut by |
|---|---|---|---|---|---|---|
| Sonnet 5 non-reasoning | 100 D | 0 M | 11 D(M) | 6 D | 2 X | Test 3 — merged into `minimal` |
| Sonnet 5 `low` | 99 D | 11 E | — | — | 14 X | Test 1 |
| Sonnet 5 `high` | 95 D | 26 E | — | — | 62 X | Test 2 |
| Sonnet 5 `xhigh` | 57 D | 42 E | — | — | 47 X | Test 1 (also Test 2) |
| Sonnet 5 `max` | 0 D | 58 M | 100 D(M) | 77 D | 30 X | Test 1 (also **T3**, the user's own rule) |
| Opus 5 `max` | 28 D | 100 M | 64 D(M) | 46 D | 85 X | Test 4 (also fails T1) |

---

## 3. How each score was built

Everything below is recomputable from the raw table in §3.1 plus four formulas. Where a cell is
estimated it says so and carries a range; where a column is modelled it states the model.

### 3.1 The raw units, all eleven cells

Latency: `SPEED-V5.md` §1.2–§1.3. Index: `QUALITY-V5.md` §1.2 (Opus, measured at every rung), §3 (Sonnet
measured endpoints), §4 (Sonnet mid-ladder estimates). Dollars: `QUALITY-V5.md` §1.2–§1.3, repriced and
back-derived as in §3.4.

| Cell | Output tok/s M | TTFAT (s) M | Per-turn @800 tok (s) D | AA index | $ suite (standard) | $ turn-matched D |
|---|---|---|---|---|---|---|
| Sonnet 5 non-reasoning | 62.1 | 1.35 | 14.2 | 42 M | $641.00 D(M) | $364 |
| Sonnet 5 `low` | 62.6 | 1.71 | 14.5 | ~44 E *(43–46)* | — | — |
| Sonnet 5 `medium` | 64.0 | 2.13 | 14.6 | ~45 E *(44–48)* | ~$660 D(E) *(645–680)* | ~$379 D(E) |
| Sonnet 5 `high` | 69.1 | 4.62 | 16.2 | ~47 E anchored *(46–51)* | — | — |
| Sonnet 5 `xhigh` | 67.7 | 30.48 | 42.3 | ~50 E *(48–52)* | — | — |
| Sonnet 5 `max` | 74.2 | 168.57 | 179.4 | 53 M | $6,015.18 D(M) | $4,654 |
| Opus 5 `low` | 51.3 | 3.30 | 18.9 | 51 M | $556.06 M | $556 |
| Opus 5 `medium` | 51.3 | 6.04 | 21.6 | 56 M | $1,114.96 M | $981 |
| Opus 5 `high` | 51.8 | 19.19 | 34.6 | 59 M | $1,973.77 M | $1,556 |
| Opus 5 `xhigh` | 52.0 | 44.11 | 59.5 | 60 M | $2,909.91 M | $2,156 |
| Opus 5 `max` | 54.3 | 73.74 | 88.5 | 61 M | $3,835.51 M | $2,756 |

**TTFAT** is *time to first answer token* — seconds from request sent to the first token of the
**answer**, i.e. after all thinking finishes. This is the figure Artificial Analysis (AA) publishes on
Claude 5 model pages, and it is provably thinking-inclusive: prefill cannot vary with effort on the
same input, yet the number moves 22× across the Opus ladder (`SPEED-V5.md` §1.1). Test conditions:
~10,000 input tokens, ≥1,500 output tokens, sampled 8×/day, reported as the median over the trailing
72 hours. Every latency row appears twice in the sources — on its own model page and again on AA's
consolidated provider table.

### 3.2 SPEED — 0–100, higher = faster

**Metric.** Per-turn latency for an 800-token answer: `TTFAT + 800 ÷ output tok/s`. Both inputs are AA
medians on Anthropic's first-party API, published per effort level for both models — twelve cells
(`SPEED-V5.md` §1.2). The 800-token composite is published as a derived column in `SPEED-V5.md` §1.3.

**Construction: logarithmic.**

```
SPEED = 100 × ln(179.4 ÷ t) ÷ ln(179.4 ÷ 14.2)        [ ln(12.634) = 2.5364 ]
```

Log rather than linear because the stated tolerance is multiplicative ("two times or fifty percent
slower"), so equal ratios must be equal distances on the scale.

**Worked example.** Opus 5 `high`: `t = 19.19 + 800 ÷ 51.8 = 34.63 s`; `ln(179.4 ÷ 34.63) = 1.6449`;
`100 × 1.6449 ÷ 2.5364 = 64.9` → **65**.

**Label: D throughout.** The two inputs are M; the composite and the normalisation are arithmetic.

**Conversion.** Ten SPEED points is a fixed ratio anywhere on the scale: `12.634^0.1 = 1.289`, so
**−10 SPEED ≈ 1.29× slower**.

**Three things this column understates, each with a magnitude.**

1. **The 800-token answer size is a free parameter and it changes ratios.** At 800 tokens the
   streaming term is 12–16 s on every cell and compresses the effort difference. The TTFAT column in
   §3.1 is the uncompressed view: `light`→`balanced` is 1.14× per-turn but **1.83× on TTFAT**. Both
   are printed so a reader with short-output work can use the right one — and one routing verdict
   flips between them (§6.2).
2. **This is P50 with no published P95.** The one tail measurement in the corpus — Digital Applied,
   10,000 probes per model-provider pair over 90 days — puts Opus 4.7 max-thinking at **67 s P95
   against 28 s P50, a 2.4× tail** (`SPEED-V5.md` §1.4, §1.6) **[4.x]**. Budget ~2.4× at `high` and above.
3. **Every ratio here is a lower bound on agentic work.** AA's harness is single-turn, ~10k input, no
   tool use (`SPEED-V5.md` §1.6). Effort inflates **turn count** as well as per-turn latency — measured
   at **6× from `low` to `max` on Sonnet 5** on GDPval-AA (`SPEED-V5.md` §1.4), which composites to a
   ~75× wall-clock spread where the per-turn spread is 12× (`SPEED-V5.md` §1.5.1). **No Opus 5 turn-count
   figure exists at any rung.** Absolutes also drift ±10–15% between retrievals (`SPEED-V5.md` §2.3):
   ordering is robust, decimals are not.

### 3.3 SMARTNESS — 0–100, higher = smarter

**Metric.** The AA Intelligence Index **v4.1**, a composite of nine evaluations: GDPval-AA v2,
τ³-Banking, Terminal-Bench v2.1, SciCode, Humanity's Last Exam, GPQA Diamond, CritPt, AA-Omniscience
and AA-LCR (`QUALITY-V5.md` §1.1). It is run identically at every effort level on first-party API, and AA
publishes the output-token count and dollar cost of each run — which is what makes a real
quality-per-dollar curve possible. **At most two of the nine components are coding-specific**
(Terminal-Bench v2.1 and SciCode), by enumeration of that list; this is not a coding benchmark.

**Construction: linear.**

```
SMARTNESS = (index − 42) × 100 ÷ 19
```

**Anchors: the extremes of the considered grid.** Index 42 = 0 (Sonnet 5 non-reasoning, the measured
floor); index 61 = 100 (Opus 5 `max`, the measured ceiling) (`QUALITY-V5.md` §1.2–§1.3).

**Sources per cell.** Opus 5 at `low`/`medium`/`high`/`xhigh`/`max` = **51 / 56 / 59 / 60 / 61,
measured at every rung** and independently reproduced on AA's consolidated leaderboard
(`QUALITY-V5.md` §1.2). Sonnet 5 is measured at exactly two points — non-reasoning **42** and `max`
**53** — and **not scored at all** at `low`/`medium`/`high`/`xhigh`; `QUALITY-V5.md` §1.3 establishes
that absence by fetching all six pages individually *and* by the leaderboard's explicit statement,
rather than inferring it from one failed fetch. The mid-ladder cells are that report's own estimates
(`QUALITY-V5.md` §1.4): `low` ~44 (43–46), `medium` ~45 (44–48), `high` ~47 **anchored** on Sonnet 4.6
`max` = 47 via Anthropic's stated equivalence, `xhigh` ~50 (48–52). Stated confidence: **medium-low**,
with a warning that `low`/`medium` may be **1–2 points optimistic** because Sonnet's token curve is
back-loaded.

**Three things a reader must hold about this column.**

1. **A 100-point spread represents 19 index points.** One index point = 5.26 SMARTNESS points. Do not
   read a SMARTNESS difference as a percentage quality difference: the whole Opus ladder is worth
   **10 index points, +19.6% relative from `low` to `max`** (`QUALITY-V5.md` §1.2). No 0–100 stretch adds
   information to that. Set 1's 47 → 89 spread is a transform of just 8 index points.
2. **The composite compresses effort by construction**, because averaging nine evaluations averages
   away an effect that is enormous on some task shapes and absent on others (`QUALITY-V5.md` §1.1,
   explicitly). Two agentic instruments say a rung buys more than the composite shows: Terminal-Bench
   2.0 on Opus 4.6 — 89 tasks × 15 runs × 3 batches, **1,335 trials** — gives `low` 55.1% → `medium`
   61.1%, **+6.0 points, for 17 points of the token saving given up** (`QUALITY-V4X.md` §1.1–§1.2)
   **[4.x]**; and Frontier-Bench v0.1 puts `low`→`medium` at **~9 points for ~$3** (`QUALITY-V5.md` §2.3,
   **[-1 only]**).
3. **SMARTNESS 100 is anchored on a cell the doctrine routes against.** Opus 5 `max` is cut (§6), so
   the highest score achievable in any offered set is 95 — 100 is not a live target.

**Marginal cost of quality up the Opus ladder** (`QUALITY-V5.md` §1.2, derived there): **$112 → $286 →
$936 → $926** per index point, an 8.4× rise. `medium` is the bargain rung; `high` is the inflection —
above it a point costs roughly 3.3× what it costs below.

### 3.4 COST and COST-TM — 0–100, higher = MORE EXPENSIVE

**Why two columns.** Per-token price does not determine per-task price, because Sonnet re-sends
context far more often. One column cannot carry two workload regimes: on hard multi-turn work the
Sonnet floor is *dearer* than the Opus rung above it, and on turn-matched mechanical work it is
cheaper. Both are printed so the floor seat's case is visible in the table rather than only in prose.

**Metric (COST, canonical).** Dollars to run the whole AA Intelligence Index suite — per-token price ×
token volume × turn count, together. The workload it assumes is **hard, multi-turn, agentic work with
a growing context**.

**Metric (COST-TM, supplementary).** The same suite with **input tokens held at 51.2M for every
configuration** — Opus 5 `low`'s measured input volume. That removes turn inflation and leaves
per-token price × output volume. The workload it assumes is **turn-matched mechanical dispatch**:
short, independent turns whose context does not grow. It is **half turn-matched** — input is held,
output is left free. A fully matched variant is reported as a sensitivity in §6.6, not folded into the
scores.

**Construction: linear through zero on both.**

```
COST = $ ÷ 6,015.18 × 100
```

**Pricing base: standard rates** — $3/$15 per million input/output tokens for Sonnet 5, $5/$25 for
Opus 5. Sonnet's $2/$10 introductory price expires **2026-08-31** (`QUALITY-V5.md` §2.6) and this roster
is meant to be durable, so the promotional price is not the base case. The two measured Sonnet dollar
figures are therefore **repriced from measured** (×1.5 on both input and output): $427.33 → $641.00
and $4,010.12 → $6,015.18. Opus figures need no repricing.

**The token back-out (D).** Input volume backs out of the published dollars and output tokens:

| Cell | Output tokens M | Input tokens D | $ suite (standard) |
|---|---|---|---|
| Sonnet 5 non-reasoning | 14M | **143.7M** | $641.00 (repriced from measured) |
| Sonnet 5 `medium` | ~14–16M E | ~143.7–150M E | **~$660** D(E), bracket $645–$680 |
| Opus 5 `low` | 12M | **51.2M** | $556.06 M |
| Opus 5 `medium` | 29M | 78.0M | $1,114.96 M |
| Opus 5 `high` | 52M | 134.8M | $1,973.77 M |
| Opus 5 `xhigh` | 76M | 202.0M | $2,909.91 M |
| Opus 5 `max` | 100M | 267.1M | $3,835.51 M |
| Sonnet 5 `max` | 300M | 505.1M | $6,015.18 (repriced from measured) |

*Check on Opus `low`:* `12 × 25 = 300`; `556.06 − 300 = 256.06`; `÷ 5 = 51.2M`.
*Check on Sonnet non-reasoning at intro price:* `143.7 × 2 + 14 × 10 = $427.4` against the measured
$427.33. **Sonnet re-sends context 2.81× more often than Opus 5 `low`** on the same suite
(143.7 ÷ 51.2).

*Sonnet 5 `medium`'s bracket:* output is bounded below by the measured non-reasoning 14M, and the
thinking addition at `medium` is only ~50 tokens per turn against ~12,400 at `max` (`SPEED-V5.md` §1.3),
so the whole $645–$680 bracket leaves the COST score at **11** and COST-TM at **6–7**. The estimate
that is genuinely load-bearing on this seat is its **quality** figure, not its cost figure.

**COST-TM arithmetic, input fixed at 51.2M.** Sonnet `medium`: `51.2 × 3 + 15 × 15 = $378.6`. Opus
`low`: `51.2 × 5 + 12 × 25 = $556`. Then Opus `medium` $981, `high` $1,556, `xhigh` $2,156, `max`
$2,756; Sonnet non-reasoning $364; Sonnet `max` $4,654.

**The cache condition, with its sign.** Both dollar columns are computed at list input price with **no
cache hits** — `SPEED-V5.md` §2.6 confirms AA's harness has none, and `QUALITY-V5.md` §2.6 prices cache hits
at 10% of input. Solving for the input cache-hit rate *h* at which Sonnet `medium` and Opus `low` cost
the same on hard work:

```
435(1 − 0.9h) + 225 = 256(1 − 0.9h) + 300   →   179(1 − 0.9h) = 75   →   h ≈ 0.65
```

Because Sonnet carries the larger input bill ($435 against $256), a cache discount removes *more* from
Sonnet. So: **Opus 5 `low` is the cheapest priced cell on the grid on hard multi-turn work below a
~65% input cache-hit rate; above it Sonnet 5 `medium` is cheaper there too.** On COST-TM the input is
held equal, so the discount applies to both and the ratio moves 1.47× → 1.35× without ever inverting.

**Two honest qualifications.** Three of the eleven cells are **unpriced**, so "cheapest cell on the
grid" is always "cheapest **priced** cell". And at the introductory pricing in force through
2026-08-31, Sonnet non-reasoning ran the suite for **$427.33 — cheaper than Opus `low`'s $556.06** —
so the claim is specific to standard, post-2026-08-31 pricing.

**Corroboration and spread.** AA's own per-task analysis reaches the same inversion independently:
Sonnet 5 at $2.29/task against Opus 4.8 at $1.99/task — the newer, cheaper-per-token model is ~15%
*more* expensive per task (`QUALITY-V5.md` §1.3). AA's separate cost-per-task metric (`SPEED-V5.md` §2.2,
**[-1 only]**) reproduces the Opus ladder to ~3.2 points, but it is the same organisation and the same
runs, so it is an **internal consistency check, not independent corroboration**. A third instrument
(CursorBench per-task dollars, `QUALITY-V5.md` §1.2, secondary) agrees on ordering and disagrees on
spacing by up to 2×. **Read this column as ordering plus bands, never as decimals.**

### 3.5 LONG-HORIZON — 0–100, higher = more reliable

**Definition.** The predicted probability that a configuration finishes, **with no human correction**,
a chain that Opus 5 completes in 20 steps:

```
LONG-HORIZON = 100 × p^N
```

where *p* is per-step reliability and *N* is step count. This column is **modelled (X)**, not
measured. Both inputs are published below so a reader can re-run it.

**N.** **N = 20 for every cell whose *p* was fitted end-to-end at N = 20** — that is all of them
except the two Sonnet rungs above `high`. This matters: the calibration points are *end-to-end
completion rates*, which already embed however many steps that model took, so multiplying N by a
separate turn-inflation ratio would charge the same effect twice. Above Sonnet `high` the measured
within-Sonnet turn inflation is genuinely additional information and is applied — 6× from `low` to
`max` on GDPval-AA (`SPEED-V5.md` §1.4; `QUALITY-V5.md` §1.3), read geometrically across the four rung-steps
(`6^¼ = 1.565×` per rung), giving N = 31 at Sonnet `xhigh` and N = 49 at Sonnet `max`. **No per-effort
Opus turn-count figure exists at any rung**, which both authoritative reports name as a gap.

**p — the calibration.** Two measured points, both **[4.x]**, from one controlled agentic study: 90
independent agent runs building a real-time app against a fixed 14-criterion rubric, of which 36 runs
form the effort contrast. Opus 4.7 at `high` returned **28% first-try-perfect (5/18)** and at `xhigh`
**89% (16/18)** (`QUALITY-V5.md` §1.7; `QUALITY-V4X.md` §1.2 Table A). Over 20 decision points those
imply `p = 0.938` and `p = 0.994` — the arithmetic the study's own authors state. The same study moved
the pooled rubric mean only 41.0 → 41.8 out of 42, which is the whole point: **averages hide the
property a subagent seat is selected for.**

**Placement on the v5 ladder (E — the most consequential estimate in this document).** Opus 5 `high`
is set at the anchor's `xhigh` reliability, `p = 0.994` (failure 0.6%) — **one rung** of generational
transfer. Two bridges say a generation is worth roughly a whole ladder (Opus 4.8 at minimum effort
matches Opus 4.7 at maximum on SWE-bench Pro, `QUALITY-V4X.md` §1.2; Opus 5 `medium` = Opus 4.8 `max`
= 56 on the same index, `QUALITY-V4X.md` §2.3.2 **[-1 only]** with `QUALITY-V5.md` §1.2), but index
score and chain survival demonstrably decouple, so only one rung is transferred rather than the whole
ladder.

**Per-rung factor k = 2.** The measured 4.x one-rung effect cuts per-step failure by 10.6×
(6.2% → 0.6%). It is compressed to a factor of 2 per rung on the v5 ladder on one sourced ground:
Opus 5's own measured index gains at the top are +1 and +1 against +5 and +3 at the bottom
(`QUALITY-V5.md` §1.2), so a compressed per-rung reliability factor is what that curve supports.

**`max` gets a penalty, not a bonus.** Opus 5 `max` is assigned failure 0.8% — *worse* than `high`.
Ground: Vending-Bench, a long-horizon business simulation, measured Opus 4.8 at `max` **losing to
`high`**, with a stated mechanism — `max` used ~5× the reasoning tokens, causing more than twice as
many context compactions (`QUALITY-V4X.md` §1.2, §1.4) **[4.x]**. `QUALITY-V4X.md` §1.5 rates "`xhigh`
is the peak for long-horizon agentic" as *Moderate — 3 measurements, 1 study*, and specifically **not**
`max`.

**The Sonnet anchor.** Anthropic's own equivalence places Sonnet 5 `medium` at Sonnet 4.6 `high`
(`QUALITY-V5.md` §1.4). The one measurement putting a Sonnet and an Opus on the same long-horizon rubric
gives Sonnet 4.6 `high` **38% first-try-perfect (3/8)** — *higher* than Opus 4.7 `high`'s 28% (5/18)
(`QUALITY-V4X.md` §1.2–§1.3) **[4.x, n=8, weak]**. So `p(Sonnet 5 medium) = 0.953`, fitted the same way
at N = 20, with k = 2 applied down and up to `high`. Above `high`, *p* is **held flat**, because
Sonnet 4.6's measured quality *declines* above `high` on both benchmarks that tested it (ARC-AGI-2
60.42% → 58.3%; OpenRCA 27.9% → 26.4%, `QUALITY-V4X.md` §1.3).

**The resulting column.**

| Cell | failure/step E | N | `p^N` | LONG-HORIZON X |
|---|---|---|---|---|
| Sonnet 5 non-reasoning | 18.9% | 20 | 0.811²⁰ = 0.0152 | **2** |
| Sonnet 5 `low` | 9.4% | 20 | 0.906²⁰ = 0.1388 | **14** |
| Sonnet 5 `medium` | 4.7% | 20 | 0.953²⁰ = 0.3802 | **38** |
| Sonnet 5 `high` | 2.4% | 20 | 0.976²⁰ = 0.6152 | **62** |
| Sonnet 5 `xhigh` | 2.4% | 31 | 0.976³¹ = 0.4709 | **47** |
| Sonnet 5 `max` | 2.4% | 49 | 0.976⁴⁹ = 0.3041 | **30** |
| Opus 5 `low` | 2.4% | 20 | 0.976²⁰ = 0.6152 | **62** |
| Opus 5 `medium` | 1.2% | 20 | 0.988²⁰ = 0.7855 | **79** |
| Opus 5 `high` | 0.6% | 20 | 0.994²⁰ = 0.8866 | **89** |
| Opus 5 `xhigh` | 0.3% | 20 | 0.997²⁰ = 0.9417 | **94** |
| Opus 5 `max` | 0.8% | 20 | 0.992²⁰ = 0.8515 | **85** |

**Its band, stated plainly — this is the weakest of the four columns.** If no generational transfer is
granted (Opus 5 `high` = Opus 4.7 `high`), the Opus column reads **0 / 7 / 28 / 53 / 18** instead of
62 / 79 / 89 / 94 / 85. Per-seat bands are printed in every table. **Use its ordering and its shape;
do not use its absolute values.** The ordering, including the `xhigh` peak and the `max` regression,
is stable across the whole band.

**What this column does and does not contribute.** It is **rank-identical to SMARTNESS across all five
seated cells** (38/62/79/89/94 against 16/47/74/89/95), so a reader looking only at the seated rows
will see two columns that order the same way. What differs is **spacing** and **framing**, and it is
non-monotone against SMARTNESS in three places inside the full grid: Sonnet peaks at `high` (62) then
falls to 47 and 30 while SMARTNESS climbs 26 → 42 → 58; Opus `max` reads 85 against `xhigh`'s 94 while
holding top SMARTNESS; and Sonnet `high` **ties** Opus `low` at 62 with 21 fewer SMARTNESS points, so
the column does not track SMARTNESS across the model boundary either. **It changes no cut — every one
was re-checked — but it is the entire warrant for `exhaustive`, whose case is invisible in SMARTNESS
(+1 index point) and legible only as chain failure (11.3% → 5.8% over 20 steps).**

**Two mechanisms the model does not capture, both pointing the same way.** Effort governs tool-call
volume and instruction-following, not only thinking depth, and Opus "thinks more at higher effort
levels, particularly on later turns in agentic settings" (`QUALITY-V4X.md` §2.3) **[4.x]** — so
higher rungs may take *more* steps, cutting against their own advantage. And low effort carries a
documented tendency to follow the system prompt less thoroughly and scope work narrowly
(`QUALITY-V4X.md` §2.2.5) **[4.x]**, a risk on multi-part instructions that neither *p* nor
*N* represents.

### 3.6 Where the anchors compress and where they stretch

Anchoring all four columns on the extremes of the considered grid is the least shoppable rule
available — the endpoints are fixed by the data, not by which seats look good — but it is not neutral,
and the effect runs one way. Against the pre-critique version of this report, the same rule **widens
SMARTNESS by 11%** while **compressing SPEED by 28% and COST by 37%**. All three changes flatter
higher rungs. The rule is kept because every alternative requires choosing endpoints, which is exactly
the anchor-shopping to be avoided; the bias is disclosed instead of removed.

---

## 4. The three sets

Each set is generated by a **different rule** applied to the same eleven-cell grid, and each answers a
different reader assumption. A configuration carries **identical scores in every set it appears in**,
and no two seats within a set share a (model, effort) pair. Polarity, anchors and label key are as
§2.1.

### SET 1 — THE MEASURED CORE · 3 seats · **recommended default**

| Seat | Model | Effort | SPEED | SMARTNESS | COST | COST-TM | LONG-HORIZON |
|---|---|---|---|---|---|---|---|
| `light` | Opus 5 | `low` | 89 D | 47 D(M) | 9 D(M) | 9 D | 62 X *(0–62)* |
| `balanced` | Opus 5 | `medium` | 83 D | 74 D(M) | 19 D(M) | 16 D | 79 X *(7–79)* |
| `deep` | Opus 5 | `high` | 65 D | 89 D(M) | 33 D(M) | 26 D | 89 X *(28–89)* |

*Higher is better on SPEED, SMARTNESS and LONG-HORIZON; higher is **worse** on COST and COST-TM.
SPEED 0 = 179.4 s/turn, 100 = 14.2 s/turn. SMARTNESS 0 = index 42, 100 = index 61. COST 0 = $0,
100 = $6,015. LONG-HORIZON 0 = 0% chain survival, 100 = 100%. Conversions: +5.26 SMARTNESS = +1 index
point ≈ +1.8% relative quality; −10 SPEED ≈ 1.29× slower.*

**Generating rule.** Seat only the cells the cut rule of §6 leaves standing **on their own** — no
override, no conditional seat. One rung of the Opus ladder per seat, contiguous, `low` through the
vendor default.

**How it differs from the other two.** It is the only set in which **every seat's quality is a
measured number**, and the only set that seats **no cell requiring a written override** — so nothing
in it depends on the LONG-HORIZON placement estimate, on the turn-matched cost counterfactual, or on
an interpolated index. Set 2 makes the opposite choice on both conditional seats and drops the vendor
default rung; Set 3 makes the opposite choice on granularity, collapsing three boundaries to one.
Membership differs from Set 2 in both directions (`deep` ∉ Set 2; `minimal`, `exhaustive` ∉ Set 1)
and from Set 3 in both directions (`light`, `balanced` ∉ Set 3; `minimal` ∉ Set 1).

**Separation argued on the unstretched axes.** Set 1's quality spread of 47 → 89 SMARTNESS is a
transform of just **8 index points** (51 → 59, +15.7% relative, against the whole ladder's +19.6%), so
its separation case rests on latency and dollars, where the gaps are large and untransformed:
**1.83× TTFAT and 2.01× canonical COST** from `light` to `balanced`; **3.18× TTFAT and 1.77× COST**
from `balanced` to `deep`. On quality alone this is the narrowest of the three lineups, and that is
conceded rather than argued around.

**Operational consequence.** Every dispatch lands on Opus 5; the router's only decisions are how many
steps must all succeed and how hard the hardest single step is. Because Opus 5 `low` is the cheapest
*priced* cell on the grid on hard multi-turn work at standard pricing, **this is not the expensive
lineup on judgment-dense work — it is the cheap one.** It becomes the expensive one only on
high-volume turn-matched fan-out. Its canonical cost range is 3.55× ($1,974 ÷ $556).

**Reader assumption.** Dispatch is attended, workload difficulty is mixed, no single workload class
dominates volume, and the operator will not deploy a seat whose case rests on an estimate.

**Limitation.** No fan-out floor and no unattended ceiling. Bulk mechanical dispatch costs ~1.47× more
per turn-matched unit and runs 1.29× slower per turn than with a Sonnet floor. Chains past the
modelled 20 steps must be decomposed into caller-gated segments on `deep`. And its top step is the
roster's most metric-sensitive: measured on TTFAT rather than per-turn latency, `balanced`→`deep`
fails the proportionality formula (§6.2) — **for short-output dispatch, `deep` may be buying
nothing.**

### SET 2 — THE BARBELL · 4 seats

| Seat | Model | Effort | SPEED | SMARTNESS | COST | COST-TM | LONG-HORIZON |
|---|---|---|---|---|---|---|---|
| `minimal` | Sonnet 5 | `medium` | 99 D | 16 E *(11–32)* | 11 D(E) | 6 D(E) | 38 X *(7–38)* |
| `light` | Opus 5 | `low` | 89 D | 47 D(M) | 9 D(M) | 9 D | 62 X *(0–62)* |
| `balanced` | Opus 5 | `medium` | 83 D | 74 D(M) | 19 D(M) | 16 D | 79 X *(7–79)* |
| `exhaustive` | Opus 5 | `xhigh` | 44 D | 95 D(M) | 48 D(M) | 36 D | 94 X *(53–94)* |

*Same polarity, anchors and conversions as Set 1: higher SPEED/SMARTNESS/LONG-HORIZON is better,
higher COST and COST-TM is worse.*

**Generating rule.** Buy the rungs the **v5 instruments actually name as peaks**, at both ends of the
grid, and adopt both conditional seats. FrontierCode v1.1 and CodeRabbit put Opus 5's peak at
`medium`; Frontier-Bench puts it at `xhigh` (`QUALITY-V5.md` §1.2, §1.6). Those are precisely the two Opus
rungs seated here. The throughput floor is added because turn-matched volume is a distinct regime, and
`high` — which no v5 instrument selects — is declined.

**How it differs.** It is the only set spanning both extremes of the grid, and the only one that omits
the vendor default rung. **That omission is a preference held under acknowledged counter-evidence, and
it is stated rather than hidden:** no *v5* task-level benchmark names `high` as its peak — the v5
instruments bracket it without ever selecting it — but the **4.x corpus names `high` as the measured
peak on eight instruments, five of them against `max`** (`QUALITY-V4X.md` §1.2–§1.3: MCP-Atlas 62.7% vs
59.5%; ARC-AGI-2 on Opus 4.6 69.2% vs 68.8%; Deep Research Bench on Opus 4.6 +1.9; Vending-Bench on
Opus 4.8; an n=1 design prompt 72/82/92; Deep Research Bench on Sonnet 4.6 +4.5; ARC-AGI-2 on Sonnet
4.6 60.42% vs 58.3%; OpenRCA 27.9% vs 26.4%), and `QUALITY-V5.md` §1.2 calls `high` "the inflection."
Set 1 and Set 3 take the other side of exactly that bet — which is what makes the three genuinely
alternative rather than three spacings over one pool.

**Operational consequence.** The canonical cost range widens from 3.55× (Set 1) to **5.23×**
($2,910 ÷ $556), so routing accuracy matters more in money terms: a mis-route from `minimal` to
`exhaustive` is a 4.4× cost error and a 4.1× latency error. In exchange, high-volume fan-out gets a
seat built for it and unattended chains get the rung the vendor designates for them.

**Reader assumption.** The workload is bimodal — a large share of turn-matched mechanical dispatch
plus genuinely unattended multi-step chains — and comparatively little hard-but-short single-shot
work.

**Limitation.** It carries the roster's **two least-evidenced seats** and no measured-only fallback
between them; **two of its four seats are seated by written override rather than derived from the
score table.** Hard-but-short single-shot work either under-runs at `balanced` (three index points
short of `deep`) or overpays at `exhaustive` (2.755× latency, 2.610× cost). It is the set most
exposed to the probes of §8: if `effort:` pins do not bind, or if the LONG-HORIZON placement estimate
is wrong in the pessimistic direction, this set loses a seat.

### SET 3 — THE TWO-BUCKET · 2 seats

| Seat | Model | Effort | SPEED | SMARTNESS | COST | COST-TM | LONG-HORIZON |
|---|---|---|---|---|---|---|---|
| `minimal` | Sonnet 5 | `medium` | 99 D | 16 E *(11–32)* | 11 D(E) | 6 D(E) | 38 X *(7–38)* |
| `deep` | Opus 5 | `high` | 65 D | 89 D(M) | 33 D(M) | 26 D | 89 X *(28–89)* |

*Same polarity, anchors and conversions as Set 1: higher SPEED/SMARTNESS/LONG-HORIZON is better,
higher COST and COST-TM is worse.*

**Generating rule.** Minimise routing error rather than overpayment. One boundary, evaluable from
pre-task observables alone, with the Opus seat at the **vendor default effort** so a mis-route
downward never under-runs.

**How it differs.** It has one boundary instead of two or three, and that boundary is the only one on
the grid answerable *without* estimating step count: **is this turn-matched mechanical volume, or is
it not?** Every other boundary in Sets 1 and 2 keys on how many sequential steps must all succeed. It
is also the only set whose Opus seat is Anthropic's own default rung — Opus 5's default effort is
`high` (`SPEED-V5.md` §1.2), Anthropic's guidance is *"start at the default, high, and adjust in either
direction"* (`QUALITY-V5.md` §2.3), `QUALITY-V5.md` §1.2 calls `high` the inflection, and the 4.x corpus
names it the peak on eight instruments. It is therefore the exact counterpart to Set 2's bet.

**Operational consequence.** The gap across the single boundary is **+73 SMARTNESS, 2.370× per-turn
latency and 2.991× canonical cost**, so a mis-route is unmistakable in the output rather than a quiet
degradation. Routing cost drops to one binary question. Overpayment on easy-but-not-mechanical work is
accepted as the price. T2's ≥3× cost trigger is met on this step (4.11× on COST-TM) and is run
explicitly: it does **not** fire, because +31.1% relative quality is not "a very minor bump" (§6.2).

**Reader assumption.** Task metadata is poor and a wrong route must be obvious rather than subtle —
the operator would rather overpay than mis-route.

**Limitation.** The roster's largest structural overpayment: short judgment work pays 34.6 s per turn
instead of `light`'s 18.9 s, and $1,974-scale suite cost instead of $556. No unattended
long-horizon seat, so 20+ step chains must decompose under a caller gate. And with only two seats the
lineup's quality floor is `minimal`'s **estimated** index — the single least-evidenced cell on the
roster — with no measured seat beneath `deep` to fall back to.

### No set is a subset of another — checked explicitly

| Pair | Only in the first | Only in the second | Verdict |
|---|---|---|---|
| Set 1 vs Set 2 | `deep` | `minimal`, `exhaustive` | neither is a subset |
| Set 1 vs Set 3 | `light`, `balanced` | `minimal` | neither is a subset |
| Set 2 vs Set 3 | `light`, `balanced`, `exhaustive` | `deep` | neither is a subset |

Seat counts differ (3 / 4 / 2), each falls out of its own generating rule, and each pair differs in
both directions. This is why the obvious fourth candidate lineup — `{minimal, light, balanced,
deep}`, the one the cut rule most nearly supports — is **not** offered as Set 2: adopting it would
make Set 1 a strict subset of Set 2, and adding `exhaustive` to fix that gives the full five-seat
union, which is Set 1 ⊂ Set 2 again.

### Choosing between them

| If… | Pick |
|---|---|
| Attended dispatch, mixed difficulty, no seat allowed to rest on an estimate | **Set 1** *(default)* |
| Workload is bimodal — large mechanical fan-out **and** unattended long chains | **Set 2** |
| Task metadata is poor, or a mis-route must be obvious rather than subtle | **Set 3** |
| Cost is genuinely capped and the work is hard | **Set 1** — Opus `low` is the cheapest priced cell on hard multi-turn work, and the set's ceiling stops at the last rung under $286 per marginal index point |
| High-volume mechanical fan-out is a large share of the work | **Set 2 or Set 3** (both carry the Sonnet floor) |
| You want both a mechanical floor **and** the vendor-default rung | **Set 2**, accepting that hard-but-short work runs at `balanced`, three index points short of `deep`; or **Set 3**, at the cost of granularity |

---

## 5. Routing doctrine — when one seat over another

This is **not** a selection algorithm; building the module that picks a seat is explicitly out of
scope. What follows is a per-seat boundary statement plus the cross-seat trade-offs, with every
boundary phrased as a **pre-task observable** — something evaluable from the request itself, never
from the outcome of the alternative.

### 5.1 Per-seat boundaries

**`minimal` — Sonnet 5 `medium`.**
*Reach for it over `light` when* the dispatch is turn-matched mechanical volume: output is
transcription-shaped, **context does not grow across turns**, and a wrong answer is caught by the next
stage rather than propagating. Its warrant is **price and latency on that workload and nothing else**
— ~1.47× cheaper per turn-matched unit and 1.29× faster per turn.
*Reach for `light` instead when* the context grows across turns (the 2.81× re-send rate makes this
seat 1.19× *dearer* on the canonical column), or when more than a handful of sequential steps must all
succeed — modelled 20-step survival is **38% against 62%**, and the gap widens with length: at 40
steps it is **15% against 38%**.
*Where the tier gap is narrowest:* terminal-shaped work. The v5 like-for-like gap is **8.7 points** on
Terminal-Bench 2.1 (Opus 5 89.1% against Sonnet 5 80.4%) versus **16 points** on SWE-bench Pro (79.2%
against 63.2%) (`QUALITY-V5.md` §2.5); one generation back the fixed-effort Sonnet-to-Opus gap was ≈0
points on web research and 8.8 on abstract reasoning (`QUALITY-V4X.md` §1.2–§1.3) **[4.x]**. **The tier
gap is task-shaped; the single 31-point SMARTNESS gap in the table is an average across shapes.** The
browser-use rows in `QUALITY-V5.md` §2.5 are **not** comparable (Opus 5's 70.6% is OSWorld 2.0, Sonnet
5's 81.2% is OSWorld-Verified — different harnesses) and support no seat claim in either direction.

**`light` — Opus 5 `low`.**
*Reach for it over `minimal` whenever* the answer is consumed without review or the context is large —
it is the cheapest **priced** cell on the grid on hard multi-turn work at standard pricing, below a
~65% input cache-hit rate. Anthropic names `low` for *"Simpler tasks that need the best speed and
lowest costs, such as subagents"* (`QUALITY-V4X.md` §2.3) **[4.x]** — a direct vendor
endorsement of this rung for exactly this use.
*Reach for `balanced` instead when* the caller's instruction has more than one part — low effort has a
documented tendency to follow the system prompt less thoroughly and scope work narrowly
(`QUALITY-V4X.md` §2.2.5) **[4.x]** — or when the caller has specified more than a few
sequential deliverables.

**`balanced` — Opus 5 `medium`.**
The workhorse rung: `low`→`medium` is the bargain of the ladder at **$112 per index point**, and two
independent agentic instruments say it buys more than the composite shows (+6.0 points on 1,335
Terminal-Bench trials, `QUALITY-V4X.md` §1.1–§1.2 **[4.x]**; ~9 points on Frontier-Bench,
`QUALITY-V5.md` §2.3 **[-1 only]**).
*Reach for it over `deep` when* the work is wide-and-shallow — many independent findings, no
compounding — or when each step has a cheap local verifier. Both v5 wide-and-shallow measurements peak
at `medium` (`QUALITY-V5.md` §1.6), and Anthropic states Opus 5 does code review and bug-finding while
*"staying accurate at lower effort levels"* (`QUALITY-V5.md` §1.6, vendor-primary).
*Reach for `deep` instead when* the step has no local verifier and no cheap test.
*Reach for `exhaustive` instead when* — this is Set 2's actual router decision — the caller has
specified a chain that runs unattended to completion: 2.755× per-turn latency and 2.610× canonical
cost buy the chain-survival difference of 79 → 94, at +7.14% relative quality, a pass under the
proportionality formula of §6.2.

**`deep` — Opus 5 `high`.**
Opus 5's **default** effort rung; a zero-config Opus seat gets it, and the 4.x corpus names it the
measured peak on eight instruments (`QUALITY-V4X.md` §1.2–§1.3).
*Reach for it over `balanced` when* the step has no local verifier and no cheap test.
*Reach for `balanced` instead when* the work is review-shaped or wide-and-shallow, when the step is
cheap to verify, **or when dispatches are short** — on TTFAT this step fails the proportionality
formula (3.18×, requires 6.36%, delivers 5.36%), so for short-output work it may be buying nothing.

**`exhaustive` — Opus 5 `xhigh`.**
*Reach for it over `balanced`/`deep` only when* the caller has specified a chain that runs unattended
and every sequential step must hold — the modelled failure rate falls **11.3% → 5.8%** for +1 index
point, and Anthropic designates `xhigh` for *"Long agentic/coding (>30 min, token budgets in the
millions)"* (`QUALITY-V4X.md` §2.3) **[4.x]**.
*Reach for `deep` or `balanced` instead when* the work is review-shaped, adversarial-reading or
exhaustive-enumeration: the one v5 primary study measured the `xhigh` arm trading recall (55.2%
against a 61.1% baseline) for precision (39.3% against 35.2%) and producing ~4× the nitpicks
(`QUALITY-V5.md` §1.6). **Never a general "best" seat.**

### 5.2 How the same activity appears at several seats

Repeating a use case across seats is expected and permitted; what must never be missing is the
statement of *when you'd reach for one over the other*. The rule that makes this work without turning
a seat into a job role:

> A domain item at a seat is an instance **of that domain at that seat's difficulty and horizon**,
> never the domain in general. Adversarial critique at `exhaustive` is "audit a 40-file migration for
> cross-file consistency in one unattended pass"; at `balanced` it is "review a pull request for logic
> errors"; at `minimal` it is "flag every line in a 2,000-row export that violates one stated format
> rule." Same domain, three difficulty/horizon regimes, three seats — which is the genericness
> constraint honoured, not evaded.

The use-case catalogues in §7 are written to that rule: **50 per unique (model, effort)
configuration**, at least one item from each of the eleven named domains, no single domain exceeding
20 of the 50, and every item discriminating enough that a different seat would plausibly be the wrong
choice for it.

### 5.3 Cross-cutting properties

- **Effort's value scales with how many sequential steps must all succeed, not with how hard any
  single step is** (`QUALITY-V5.md` §1.7). The corpus's cleanest operating rule, and the reason
  LONG-HORIZON exists as a separate column.
- **On wide-and-shallow work more effort measurably makes results worse — but the corpus does not
  locate the peak.** Four v5 benchmarks put it at `medium`, `medium`, `xhigh` and `max`; the 4.x
  corpus points at `high` on eight instruments. **This is an absence and a disagreement, not a cap.**
  Anthropic frames the measured recall drop as *"likely a harness effect, not a capability
  regression"* (`QUALITY-V5.md` §1.10). The one domain-level counter-signal points *up* the ladder: on
  GDPval-AA v2 the `xhigh` configuration reportedly beat every other model while using 25% fewer
  output tokens than `max` (`QUALITY-V5.md` §2.3, **[-1 only]**). Coding evidence points down;
  knowledge-work evidence points up.
- **There is no research-work exception to the Sonnet ceiling.** Sonnet 4.6 was the most
  effort-responsive model measured *in its generation* — 4.x curve-shape evidence that Sonnet's ladder
  is back-loaded — but the same benchmark reports Opus dominating Sonnet at every operating point
  (`QUALITY-V4X.md` §2.3.4), and the mechanism is rated *may not generalise*.
- **Parallel fan-out multiplies cost linearly and leaves wall clock unchanged** (wall clock is the
  slowest child). Before dropping a rung on a fan-out budget breach, note that **Batch is 50% off**
  (`QUALITY-V5.md` §2.6) and non-interactive fan-out is the Batch case. Whether Claude Code subagent
  dispatch can reach the Batch API is not established anywhere in the corpus.
- **Fast mode is orthogonal and cannot rescue a slow rung.** Same weights, **up to** 2.5× output
  tokens/sec (a ceiling, not a point estimate), $10/$50, Opus-only, and *"speed benefits are focused
  on output tokens per second, not time to first token"* (`SPEED-V5.md` §1.5.4) — while effort-driven
  latency is thinking time *before* the answer. At the bottom of the ladder it is interesting:
  `light` in fast mode approaches ~9.5 s per turn, faster than the Sonnet floor, at 2× Opus token
  price. Named here rather than seated, because a third configuration axis would breach the model ×
  effort identity rule.
- **Budget for tails.** SPEED is P50 with no published P95; the one tail measurement in the corpus is
  a **2.4×** tail (`SPEED-V5.md` §1.4, §1.6) **[4.x]**. Budget ~2.4× at `high` and above.
- **Default against routing to Opus `max`**, with deep research named as the one measured exception
  (`QUALITY-V4X.md` Table A: DRACO, 100 tasks, peak = `max` at 80.4%).

### 5.4 Per-set fallbacks where a set omits a seat the doctrine names

| Set | Omits | Fallback |
|---|---|---|
| **Set 1** | `minimal`, `exhaustive` | Turn-matched fan-out goes to `light` — ~1.47× the unit cost on that workload, but **cheaper** on hard multi-turn work, so the premium applies only to genuinely mechanical volume. Unattended 20+ step chains decompose into caller-gated segments on `deep`; on the evidence that is not a consolation prize but the other way of buying the same reliability. |
| **Set 2** | `deep` | Hard-but-short single-shot work goes to `balanced`, three index points short, which the two v5 wide-and-shallow measurements support; if the step is genuinely irreducible, `exhaustive` at 2.755× latency and 2.610× cost. An operator who wants both a floor and the vendor-default rung is served by Set 2 with that three-point shortfall named, or by Set 3 at the cost of granularity. |
| **Set 3** | `light`, `balanced`, `exhaustive` | All non-mechanical work goes to `deep`, overpaying on latency by design. Unattended 20+ step chains decompose under a caller gate. Short judgment work has no cheap home — that is the set's stated price. |

### 5.5 Preconditions that void the roster regardless of set

None of these differentiates a seat; they are harness mechanics that must hold for any of it to mean
anything.

1. **`effort:` must bind in subagent frontmatter.** It is documented as a per-subagent field that
   overrides the session level (`QUALITY-V5.md` §1.8, explicitly correcting `QUALITY-V5.md` on this
   point), but it has **never been measured binding on this host** — only `model:` pins were verified.
   This is the single risk that would void everything. Probe 1 in §8 closes it in minutes.
2. **`CLAUDE_CODE_SUBAGENT_MODEL` overrides everything.** Resolution order: env var → per-invocation
   model → frontmatter → main model (`QUALITY-V5.md` §2.7, **[-1 only]**). If it is set anywhere, every
   seat in all three sets silently collapses to one model.
3. **Version gates.** Effort limits require Claude Code v2.1.195+; Opus 5 requires v2.1.219+ to appear
   at all (`QUALITY-V5.md` §2.7, **[-1 only]**).
4. **`max_tokens` at the top rungs.** It is a hard cap on thinking *plus* response; Anthropic
   recommends starting at **64k** at `xhigh`/`max` (`QUALITY-V5.md` §2.7). A truncation hazard on
   `exhaustive` that no score column captures.
5. **Fixed effort per seat is the cache-correct design** — changing effort mid-conversation
   invalidates the prompt cache (`QUALITY-V5.md` §2.9), which is quiet support for the roster's
   whole shape and a warning against any router that re-efforts inside a session.

---

## 6. What was cut, and why

### 6.1 The user's own trade rules, and the two conversions they need

Three trade rules were given, as rebuttable presumptions rather than hard gates: a configuration that
fails one may still be seated, but only with an explicit written justification.

| Rule | Verbatim | Operative reading |
|---|---|---|
| **T1** | "If we get only three percent increase in quality, but it's two times or fifty percent slower in execution, then it's likely not worth it." | A ~3% relative quality gain does not justify a slowdown in the 1.5×–2× band; larger multipliers demand proportionally larger gains. |
| **T2** | "if we get a very minor bump in quality or speed or performance, but it costs three times more, it's also not worth it." | A ≥3× cost increase buying only a minor gain is refused. |
| **T3** | "If Sonnet 5 Max… performs the same way as Opus five low, but Sonnet 5 is five times slower then probably is not worth it. However, if Opus were to cost twenty times more than Sonnet 5 max, then maybe it is." | At equal quality a 5× slowdown is refused — unless the slower option is roughly 20× cheaper. |

**T1's threshold reading: 1.5×**, the stricter of the two magnitudes the sentence names. Reason: every
step that passes at 1.5× also passes at 2×, so the lineup is robust to the ambiguity in one direction
and not the other. **The lineup turns out to be invariant to it anyway** — both steps that fail at
1.5× also fail at 2.0× (§6.2).

**"3% quality" on the SMARTNESS scale.** Two readings exist and both are computed.
**(a)** 3% *relative on the AA index* — the reading adopted, because `QUALITY-V5.md` §1.2 supplies the
denominator directly ("low→max is 51→61, +19.6% relative"). Under (a), 3% relative is 7.1 SMARTNESS
points at index 45, 8.1 at 51, 8.8 at 56 and 9.3 at 59.
**(b)** 3% *of the 0–100 SMARTNESS range* = 0.57 index points, under which almost every step passes.
**The roster is identical under both readings.** Only whether Override 2 is *needed* changes: under
(b), `deep`→`exhaustive` requires 3.44 SMARTNESS points and delivers 5.26, so it passes T1 and the
cell is then cut on Test 4 alone.

### 6.2 Proportionality, stated as a formula and run over every step

The presumption in T1 is a ratio, not a fixed threshold, so it is written as one — calibrated so that
a 1.5× slowdown demands exactly the user's 3%:

```
required relative quality gain = 3% × (× per-turn latency ÷ 1.5)
```

Δ quality is relative on the AA index; per-turn latency is `TTFAT + 800 ÷ tok/s` from §3.1.

| Step | ×per-turn | required | achieved | verdict |
|---|---|---|---|---|
| `minimal` → `light` | 1.294× | 2.59% | +13.33% | **pass** |
| `light` → `balanced` | 1.143× | 2.29% | +9.80% | **pass** |
| `balanced` → `deep` | 1.602× | 3.20% | +5.36% | **pass** (1.67× margin) |
| `balanced` → `exhaustive` *(Set 2's step)* | 2.755× | 5.51% | +7.14% | **pass** (1.30× margin) |
| `minimal` → `deep` *(Set 3's step)* | 2.370× | 4.74% | +31.11% | **pass** |
| `deep` → `exhaustive` *(adjacent in no set)* | 1.720× | 3.44% | +1.70% | **FAIL** |
| Opus `xhigh` → `max` *(cut)* | 1.487× | 2.97% | +1.67% | **FAIL** |
| Sonnet `medium` → `high` *(cut)* | 1.110× | 2.22% | +4.44% | pass — cut on Test 2 instead |

**Robustness to the 1.5×-vs-2× ambiguity.** Under the 2× reading every requirement drops 25%:
`deep`→`exhaustive` still fails (2.58% required against 1.70% achieved) and `xhigh`→`max` still
fails (2.23% against 1.67%).

**Metric disclosure, and the one verdict that flips.** The formula runs on **per-turn latency at an
800-token answer**, because the user's trades concern completed dispatches rather than first-token
wait. On TTFAT the requirements are far harsher and **`balanced`→`deep` flips** (3.18× → requires
6.36%, achieves 5.36%). That is printed as a sensitivity and is why `deep` is the most
metric-sensitive seat on the roster.

**T2, run rather than waved through.** The only step on the grid meeting T2's ≥3× cost trigger is
Set 3's `minimal`→`deep`, at **4.11× on COST-TM** ($1,556 ÷ $378.6). **T2 does not fire, because
+31.1% relative quality is not "a very minor bump."** The additional cost discipline is the marginal
dollar per index point up the Opus ladder — **$112 → $286 → $936 → $926** — with `medium` the bargain
rung and `high` the inflection.

**T3 fires exactly once, on the pair the user named.** Sonnet 5 `max` against Opus 5 `low`: index
**53 measured against 51 measured** — a 2-point gap, measured on both sides. Speed: 179.4 s against
18.9 s per turn = **9.5×**; 168.57 s against 3.30 s TTFAT = **51×**. The cost escape hatch is closed
by measurement rather than assumption: Opus is not 20× dearer, it is **cheaper outright** ($556 against
$6,015 repriced, or $4,010 as measured at introductory pricing). So T3 applies with its exemption
removed and **it cuts Sonnet 5 `max`** — a cut already made by Test 1, now over-determined by the
user's own rule.

### 6.3 The Sonnet-high versus Opus-low seam — the live question, argued

The requesting user spent a paragraph here, and his sentence is internally contradictory: Sonnet at
high effort "gets close to the Opus five on lower levels," then "Sonnet 5 on higher levels will be
much lower than Opus five on lower levels."

**The reading adopted: the second clause refers to speed, not quality.** Three reasons. It is the
reading under which both clauses are true; it is consistent with the sentence that immediately follows
("Sonnet 5 is five times slower"); and it is what the measurements show — Sonnet's higher rungs land
far below Opus's lower ones on latency (Sonnet `xhigh` 30.48 s and `max` 168.57 s against Opus `low`
3.30 s, i.e. 9× and 51× slower). Under a quality reading the second clause would contradict the first,
and the corpus supports the first: Sonnet 5 `high` ≈ 47 against Opus 5 `low` = 51 is close.

**Speed — the first lever.** Opus `low` is faster to first answer token (3.30 s against 4.62 s) and
Sonnet `high` is faster to finish a long answer (16.2 s against 18.9 s per turn at 800 tokens),
because Sonnet streams at 69.1 tok/s against Opus's 51.3. The crossover is derivable but
**snapshot-dependent**: solving `3.30 + N/51.3 = 4.62 + N/69.1` on the authoritative snapshot gives
**N ≈ 263 tokens**; on the earlier snapshot in `SPEED-V5.md` §2.2 (Sonnet `high` at 7.95 s / 63 tok/s)
the same solve gives **N ≈ 1,280 tokens**. **The seam verdict does not depend on which is right.**
Under the later snapshot Sonnet `high` wins long-answer throughput and is cut by Test 2; under the
earlier one it loses that axis too and is simply dominated. Both readings cut it.

**Cost — the second lever.** Sonnet 5 `high` has no measured dollar figure at all. Three reads
converge: the authoritative report calls the seam **"roughly a wash"**, interpolating Sonnet `high`'s
token curve into the same order of magnitude as Opus `low`'s $556 (`QUALITY-V5.md` §1.5 Seam 1); the
sticker multiplier is **1.67×** at standard pricing, not 20× (`QUALITY-V5.md` §2.6); and at the analogous
prior-generation seam on Deep Research Bench, Opus 4.6 `high` beat Sonnet 4.6 `high` by 0.1 points at
**+20% cost**, with the benchmark's own authors noting Sonnet "is not on the cost/speed Pareto
frontier — Opus dominates it at every operating point" (`QUALITY-V4X.md` §2.3.4;
`QUALITY-V4X.md` §1.3) **[4.x]**. *(Runtime figures from that source are deliberately not used:
`QUALITY-V4X.md` §1.6 expressly disqualifies them, because two FutureSearch articles report identical
accuracy and cost for the same runs but different runtimes.)*

**Verdict.** Opus 5 `low` is smarter (51 measured against ~47 anchored, the ranges touching only at
Sonnet `high`'s optimistic ceiling of 51), faster to first token, faster on any answer under the
crossover, and within a factor of ~1.7 on sticker price — and a *measured* score beats an *anchored
estimate* at a tie. The one axis Sonnet `high` can win is long-answer throughput, and that is exactly
the axis the floor seat exists for, where **Sonnet `medium` wins it more cheaply and 1.11× faster
still.** Sonnet `high` is squeezed from both sides, which is what Test 2 encodes.

**A consequence for the doctrine.** Both authoritative reports draw the Sonnet ceiling at `high`
(`QUALITY-V4X.md` §1.5, "Never run a Sonnet seat above `high`"; `QUALITY-V5.md` §1.5 Seam 2, "Sonnet 5
above `high` has no defensible use case"). This roster cuts `high` as well. That is a **lineup**
decision, not an evidence one, and it is labelled as such.

**Why an all-Sonnet lineup is not offered.** Not "by construction". Sonnet 5's measured ceiling is
index 53 at `max`, which is **above** Opus 5 `low`'s 51. It is excluded because the cell providing
that ceiling is the slowest configuration on the grid (168.57 s to first answer token), the most
expensive at standard pricing ($6,015 — more than Opus `max`), and emits 300M output tokens to run the
suite, 3× Opus 5 `max` (`QUALITY-V5.md` §1.3). The exclusion rests on the same four tests as everything
else, applied to cells rather than to a prior about the model.

### 6.4 The cut rule — four tests, applied in order

**Declared unit: all four tests run on the printed 0–100 scores of §2**, with raw units cited only
where a test names one explicitly (Test 2's TTFAT, Test 3's latency and dollar ratios, Test 4's
multipliers). That declaration matters and it is defensible: the one raw-unit lead it overrides is
14.5 s against 14.6 s — a **0.7%** difference — while `SPEED-V5.md` §2.3 documents ±10–15% latency drift
between retrievals on this dataset. A cut rule that turns on noise is worse than one that turns on a
rounded score.

- **Test 1 — DOMINATED.** Cut a cell if another beats or ties it on **every comparable published
  column** (≥3 columns compared, ≥1 strict win).
- **Test 2 — BOUNDARY SQUEEZE.** Cut any cell that another cell beats on **both SMARTNESS and
  time-to-first-answer-token**.
- **Test 3 — OPERATIONAL MERGE.** Two cells within **1.15× on per-turn latency and within 1.15× on
  both cost columns** are one seat. Keep the higher-SMARTNESS cell.
- **Test 4 — MARGINAL DOMINATION.** Cut a cell if another beats it on **≥3 of the five columns** and
  **every one of its own remaining leads is below the separation thresholds** — <10 SMARTNESS points
  (≈1.9 index points), <10 LONG-HORIZON points, <1.5× per-turn latency, <1.5× on either cost column.
  **Band rule:** a lead separates only if it clears its threshold **across its own stated uncertainty
  band**. A lead that clears at one end of a disclosed bracket and fails at the other has not been
  shown to separate.

**The trace, so a reader can re-run it.**

*Test 1.* Sonnet `max` (0/58/100/77/30) loses to Opus `medium` (83/74/19/16/79) on all five → **cut**.
Sonnet `xhigh` (57/42/—/—/47) loses to Opus `medium` on all three comparable columns → **cut**. Sonnet
`low` (99/11/—/—/14) against Sonnet `medium` (99/16/11/6/38): tie on SPEED, strict losses on SMARTNESS
and LONG-HORIZON, three columns compared → **cut**. Nothing else is dominated — Sonnet non-reasoning
holds top SPEED, Sonnet `high` beats Opus `low` on SPEED (95 > 89), Opus `low` holds the cheapest
COST, Opus `max` holds top SMARTNESS. *Survivors: 8.*

*Test 2.* Opus `low` (47 SMART, 3.30 s TTFAT) beats Sonnet `high` (26, 4.62 s) on both → **cut**.
Sonnet non-reasoning (1.35 s) and `medium` (2.13 s) answer sooner than every smarter cell and survive;
each Opus rung has no cell that is both faster to first answer token and smarter. *Survivors: 7.*

*Test 3.* Sonnet non-reasoning (14.2 s, $641, $364) and Sonnet `medium` (14.6 s, ~$660, ~$379) sit
within **1.03× on latency, 1.03× on COST and 1.04× on COST-TM** → one seat; keep the higher SMARTNESS,
**Sonnet `medium`**. Non-reasoning **cut**. No Opus pair merges: `low`/`medium` is 1.14× on latency but
2.01× on COST; every other Opus pair exceeds 1.15× on latency. Sonnet `medium` against Opus `low` is
1.29× on latency — no merge. *Survivors: 6.*

*Test 4.*
- **Opus `max`** against Opus `xhigh`: beaten on SPEED (1.487×), COST (1.318×), COST-TM (1.278×) and
  LONG-HORIZON (85 < 94) — four columns. Sole lead SMARTNESS +5.3 < 10 → **CUT.**
- **Opus `xhigh`** against Opus `high`: beaten on SPEED (1.720×), COST (1.474×), COST-TM (1.386×).
  Leads: SMARTNESS +5.3 < 10, LONG-HORIZON +5 < 10 → **cut from the core, readmitted under
  Override 2.**
- **Sonnet `medium`** against Opus `low`: beaten on SMARTNESS (16 < 47), COST (11 > 9) and
  LONG-HORIZON (38 < 62). Leads: SPEED 1.294× < 1.5×; COST-TM 1.41×–1.53× across its own output
  bracket, which under the band rule does not separate → **cut from the core, readmitted under
  Override 1.**
- **Opus `high`** against Opus `medium`: beaten on three columns, but SMARTNESS lead +15.8 ≥ 10 →
  **survives** (5.8 points of margin).
- **Opus `medium`** against Opus `low`: beaten on three columns, SMARTNESS lead +26.3 ≥ 10 →
  **survives.**
- **Opus `low`**: beaten by Sonnet `medium` on only two columns (SPEED, COST-TM) → **survives.**

### 6.5 The full considered grid and the cut list

Eleven cells — {Opus 5, Sonnet 5} × every effort rung the research names — each with its outcome.

| # | Cell | SPEED | SMART | COST | COST-TM | LONG-HORIZON | Outcome |
|---|---|---|---|---|---|---|---|
| 1 | Sonnet 5 non-reasoning | 100 | 0 | 11 | 6 | 2 | cut — Test 3 (merged into `minimal`) |
| 2 | Sonnet 5 `low` | 99 | 11 | — | — | 14 | cut — Test 1 |
| 3 | Sonnet 5 `medium` | 99 | 16 | 11 | 6 | 38 | **seated — conditional** (`minimal`) |
| 4 | Sonnet 5 `high` | 95 | 26 | — | — | 62 | cut — Test 2 |
| 5 | Sonnet 5 `xhigh` | 57 | 42 | — | — | 47 | cut — Test 1 (also Test 2) |
| 6 | Sonnet 5 `max` | 0 | 58 | 100 | 77 | 30 | cut — Test 1 (also **T3**, the user's own rule) |
| 7 | Opus 5 `low` | 89 | 47 | 9 | 9 | 62 | **seated — core** (`light`) |
| 8 | Opus 5 `medium` | 83 | 74 | 19 | 16 | 79 | **seated — core** (`balanced`) |
| 9 | Opus 5 `high` | 65 | 89 | 33 | 26 | 89 | **seated — core** (`deep`) |
| 10 | Opus 5 `xhigh` | 44 | 95 | 48 | 36 | 94 | **seated — conditional** (`exhaustive`) |
| 11 | Opus 5 `max` | 28 | 100 | 64 | 46 | 85 | cut — Test 4 (also fails T1 under §6.2) |

**Count check.** 11 cells in = 6 cut outright + 2 demoted-and-readmitted + 3 core = 11. **Roster = 5
seats; cut list = 6 cells.** Every cut names a test evaluable from published figures alone — no cell is
cut on a number the corpus does not contain.

**Honesty note.** The pre-critique version of this report seated the same five cells. The claim "no
step of the rule was adjusted after the lineup was chosen" is **struck**, because it cannot be
demonstrated. What can be demonstrated, and is, is that a stricter rule re-run from scratch on
corrected scores reaches the same cells.

**Outside the grid.** **Haiku 4.5 does not support the effort parameter at all** (`QUALITY-V5.md` §2.1),
so it cannot be a member of a model × effort roster — but for pure turn-matched mechanical volume it
remains a cheaper non-effort option outside this roster's scope, ~15× cheaper per token than Opus
(`QUALITY-V5.md` §2.6). **Fable 5** is out of model scope and separately dominated (index 60, identical
to Opus 5 `xhigh`, at 2× the price and 80.65 s TTFAT, `QUALITY-V5.md` §1.5). **Fast mode** is a real third
axis (same weights, up to 2.5× output tok/s, $10/$50, Opus-only) and is excluded because seating it
would make a seat differ by something other than model × effort; it is named as a doctrine lever in
§5.3 instead.

### 6.6 The two overrides — the 40% of the roster the scores do not produce

**Override 1 — `minimal` (Sonnet 5 `medium`).** Test 4's 1.5× separation threshold asks whether a
distinction is worth its own dispatch boundary. That question is workload-relative and the roster
cannot answer it: a 1.47× unit gap is not worth a boundary on a line item that is 2% of spend, and is
clearly worth one on a line that is 40%. The seat is admitted for operators whose turn-matched
mechanical dispatch is a large enough share of total spend that a ~1.5× unit gap on it clears **their**
bar — the threshold is theirs, not the roster's. Supporting evidence: the vendor equivalence places
Sonnet 5 `medium` at Sonnet 4.6 `high` (`QUALITY-V5.md` §1.4), the one prior-generation Sonnet rung
measured on five separate instruments (`QUALITY-V4X.md` §1.3); and thinking-on beats thinking-off
measurably on Sonnet (GMMLU, `max` +7.0 pp over the thinking-off baseline, `QUALITY-V4X.md` §1.3)
**[4.x]**, which is why the merged Sonnet seat sits at `medium` rather than at non-reasoning. Note
also that `medium` was **Anthropic's recommended setting for Sonnet 4.6**; for Sonnet 5 the docs
describe `medium` as a *"cost-saving step-down from the default"* with `high` the default
(`QUALITY-V5.md` §2.4) — a generational distinction the earlier draft of this report elided.
**Voids when** context grows across turns — the 2.81× re-send rate inverts the saving and the seat
becomes 1.19× *dearer* on the canonical column. **Disclosed:** the lead is 1.47× at the bracket
midpoint against a 1.5× threshold, closer in relative terms than the `xhigh`→`max` near-miss this
document already flags.

*The `minimal` sensitivity, printed in full:* its COST-TM lead is **1.53× at the bottom of its output
bracket (14M), 1.47× at the midpoint (15M), 1.41× at the top (16M), and 1.67× on a fully matched
workload** (output also held at 12M). Under the band rule it does not separate, so the seat is
conditional — **but an operator who measures output at or below 14M on their own bulk work has a core
seat instead.** Three further reasons the conditional status does not hang on that knife edge: the
seat carries the roster's only non-measured quality figure, rated *medium-low* confidence and warned
to be 1–2 points optimistic; its case rests on COST-TM, which is explicitly non-canonical, and a seat
whose warrant lives in a supplementary column is conditional by construction; and the fully-matched
variant is a *different workload definition*, not a point inside the bracket.

*One claim removed from this seat.* An earlier version argued the tier gap narrows enough on terminal
work to count as an affirmative capability win, quoting Sonnet 5's 80.4% against **Opus 4.8's** 74.6%
on Terminal-Bench 2.1. The like-for-like v5 number sits on the same source row and runs the other way:
Opus 5 **89.1%** against Sonnet 5 80.4% (`QUALITY-V5.md` §2.5). **`minimal`'s warrant is price and
latency on turn-matched mechanical volume, and nothing else.** The task-shape gradient (≈0 / 8.7 / 16
points across web research, terminal work and hard coding) survives as a doctrine observation about
which work degrades least at the floor — not as a claim that the floor seat wins anything.

**Override 2 — `exhaustive` (Opus 5 `xhigh`).** This override justifies **seating the cell**, not
rescuing a step: the `balanced`→`exhaustive` step passes the proportionality formula outright (§6.2).
The cell is cut from the core at Test 4 on two sub-10-point leads and readmitted — into the one set
whose reader assumption is unattended chains — on evidence the SMARTNESS column cannot see: over the
modelled 20-step chain the failure rate falls **11.3% → 5.8%, a 1.9× reduction in reruns**, for +1
index point. Anthropic designates `xhigh` the long-horizon rung — *"Long agentic/coding (>30 min,
token budgets in the millions)"* (`QUALITY-V4X.md` §2.3) **[4.x]** — and `QUALITY-V4X.md` §1.5
rates "`xhigh` is the peak for long-horizon agentic" as *Moderate — 3 measurements, 1 study*, and
specifically **not** `max`. The obvious substitute was measured and failed: adding a testing tool
*"raised cost by 42 to 68 percent without improving functional score or reliability"* (`QUALITY-V5.md`
§1.7). **Caveat, stated on the seat:** all of that is 4.x; the effort contrast in the anchor study is 36
runs inside a 90-run single-application observational study whose own authors say it is not
randomised; and whether this seat belongs in the core rather than as a conditional is decided almost
entirely by the LONG-HORIZON placement estimate.

**Why Opus 5 `max` gets no override.** It fails **two** independent gates — the proportionality
formula (requires 2.97%, delivers 1.67%) and Test 4 (four columns lost, sole lead +5.3). Every
candidate override is contradicted. As a quality ceiling it was the measured peak **twice** across
4.5–4.8 (Terminal-Bench, where `high` was not tested; and DRACO deep research at 80.4%) and lost
outright four times — note that `QUALITY-V4X.md` §1.5 says "exactly once" while its own Table A
contradicts it, so twice is the correct tally. As a long-horizon seat, Vending-Bench measured the top
rung *losing* on exactly that workload, with a stated compaction mechanism. And Anthropic's docs say
`max` "adds significant cost for relatively small quality gains" and can cause overthinking
(`QUALITY-V5.md` §1.6). **Default against routing to Opus `max`, with deep research named as the one
measured exception.** Checked under the most pro-`max` reading available (no compaction penalty,
failure 0.15%): its LONG-HORIZON rises to ~97, its lead over `xhigh` is +3 — still under 10 — and it
is still beaten on SPEED, COST and COST-TM. **Test 4 cuts Opus `max` under every reading.**

---

## 7. Use cases

**250 entries — 50 for each of the five seats.** A seat's capability is entirely its (model, effort)
pair, so a seat that appears in two sets is the same seat in both and its catalogue is written once.
What changes between sets is the work a seat *inherits* when its set omits a neighbouring rung; each
catalogue states its own set membership and names the fallback its sets provide (§5.3).

**How to read an entry.** Each names the score or the finding that puts the work at that seat, using
the final numbers of §2 — and carries an explicit trade-off clause, `*Not <seat>: …*`, against the
neighbouring rung. That clause is the point of the catalogue: the same task can appear under two
seats, and the clause is where the choice between them is argued.

**Where the reasoning is task shape rather than measurement.** Four of the named domains — writing,
browser use, marketing, and copywriting/creative — have no domain-separable per-effort measurement
anywhere in the corpus (§9, item 12). Their headings carry a `*[shape]*` marker and their entries
reason from task shape openly rather than dressing the reasoning up as measurement.

---

### `minimal` — Sonnet 5 · medium

**SPEED / SMARTNESS / COST / COST-TM / LONG-HORIZON: 99 / 16 (11–32) / 11 / 6 / 38 (7–38)**

The turn-matched mechanical floor. Present in **Set 2** and **Set 3**; absent from **Set 1**, where
turn-matched fan-out goes to `light` at ~1.47× the unit cost *on that workload* — and `light` is
**cheaper** on hard multi-turn work, so the premium a Set 1 operator pays applies only to genuinely
mechanical volume (§5.3). It is a **conditional** seat: Test 4 cuts the cell — beaten on SMARTNESS
(16 against 47), on canonical COST (11 against 9) and on LONG-HORIZON (38 against 62) — because
neither of its leads separates: SPEED is 1.294× against a 1.5× threshold, and COST-TM is
**1.41×–1.53× across its own output bracket**, which under the band rule does not clear 1.5×.
**Override 1 readmits it**, and readmits it on a threshold that belongs to the operator, not to this
roster: a ~1.47× unit gap is not worth its own dispatch boundary on a line item that is 2% of spend
and is clearly worth one on a line that is 40% (§6.6).

**The warrant, stated once and not exceeded: price and latency on turn-matched mechanical volume, and
nothing else.** 14.6 s per turn against `light`'s 18.9 s, and $378.6 against $556 on the
turn-matched suite (§3.1, §3.4). **Nothing below is routed here because Sonnet is better at anything.**
The like-for-like v5 numbers run the other way at every shape the corpus measures — Opus 5 leads by
**8.7 points** on Terminal-Bench 2.1 (89.1% against 80.4%) and by **16 points** on SWE-bench Pro
(79.2% against 63.2%) (`QUALITY-V5.md` §2.5). One generation back the fixed-effort tier gap was ≈0 points
on web research (Deep Research Bench, Opus 4.6 `high` 55.0% against Sonnet 4.6 `high` 54.9%,
`QUALITY-V4X.md` §1.2–§1.3) **[4.x]**. That gradient — ≈0 / 8.7 / 16 across web research, terminal work
and hard coding — is a doctrine observation about **which work degrades least at the floor**, never a
claim that the floor wins anything. Every item below is work where judgment does not bind, and every
item says *why* it does not: a supplied rule, a supplied mapping, a deterministic oracle downstream,
or a decision already spent upstream.

**Three void conditions. Work that trips one is not routed here at any volume.** *(§5.1, §6.6.)*
**(1) Context that grows across turns** — Sonnet re-sends context **2.81× more often** than Opus 5
`low` on the same suite (143.7M against 51.2M input, §3.4), which inverts the saving and makes this
seat **1.19× dearer** on the canonical column. **(2) More than a handful of sequential steps that must
all succeed** — modelled 20-step survival is **38% against `light`'s 62%**, and the gap widens with
length: **15% against 38% at 40 steps**. `QUALITY-V5.md` §1.9 draws the same line operationally at
**~10–15 sequential calls** for this exact cell. **(3) A wrong answer that is not caught by the next
stage.** Where an item looks mechanical but trips one of these, it says so and routes away.

**Read the chain-length boundary as ordinal, not as a percentage.** LONG-HORIZON 38 is modelled, band
7–38, and its Sonnet rows rest on **n=8** — Sonnet 4.6 `high`'s 38% first-try-perfect, 3 of 8 runs,
whose 95% interval overlaps almost entirely with Opus 4.7 `high`'s 28% at 5 of 18 (§9 item 5). The
ordering is stable across the band; the numbers are not. **And SMARTNESS 16 is the only estimated
quality figure on the board** — index ~45, range 44–48, interpolated, rated *medium-low* confidence
and warned to be 1–2 points optimistic (`QUALITY-V5.md` §1.4). Both of those cut against this seat, which
is why the entries lean on the two columns that are arithmetic on measurements.

**The seat sits at `medium` rather than at non-reasoning by Test 3**, which merged the two (within
1.03× on latency, 1.03× on COST and 1.04× on COST-TM) and kept the higher-SMARTNESS cell; thinking-on
beats thinking-off measurably on Sonnet (GMMLU, `max` **+7.0 pp** over the thinking-off baseline,
`QUALITY-V4X.md` §1.3) **[4.x]**. Anthropic's own equivalence places Sonnet 5 `medium` at Sonnet 4.6
`high` (`QUALITY-V5.md` §1.4), and for Sonnet 5 the docs describe `medium` as a *"cost-saving step-down
from the default"* (`QUALITY-V5.md` §2.4).

**Reading the trade-off clauses across sets.** `light` is the adjacent rung and is named in most
items — it is in Set 2 but **not in Set 3**, where all non-mechanical work goes to `deep` and
overpays on latency by design (§5.3); that single Set 3 boundary is **2.370× per-turn latency and
4.11× on COST-TM for +31.11% relative quality**, which passes proportionality outright (§6.2). Where an
item names `deep`, a **Set 2** operator reads `balanced` and adds the three-index-point shortfall
§5.3 names.

**Where the reasoning is task shape rather than measurement.** Three of the sections below —
**browser & web automation**, **writing & documentation**, and **marketing, copywriting & creative** —
have no domain-separable per-effort measurement anywhere in the corpus (§9 item 12) and are marked
*[shape]*. The browser rows in `QUALITY-V5.md` §2.5 are additionally disqualified as a comparator: Opus
5's 70.6% is OSWorld 2.0 and Sonnet 5's 81.2% is OSWorld-Verified — different harnesses, supporting no
seat claim in either direction (§5.1).

#### 1. Coding & software engineering

1. **Generate a typed client method per path in a 45-operation OpenAPI spec, one function per operation, following a supplied exemplar file** — the spec fixes every name, parameter and return type, so there is no decision left for the estimated SMARTNESS 16 to get wrong, and the type checker rejects any stub that diverges: a wrong answer is caught by the next stage rather than propagating. The entire case is 14.6 s per turn against 18.9 s and $378.6 against $556 turn-matched (§3.1, §3.4). *Not `light`: identical stubs at 1.294× the per-turn latency and 1.47× the turn-matched unit cost — take it the moment an operation is under-specified and the shape must be inferred rather than read off. A Set 3 operator has no `light` and sends that work to `deep`, overpaying on latency by design (§5.3).*
2. **Add the same `@deprecated` annotation and one-line warning shim to the 60 exported functions named in a CSV** — one template instantiated 60 times against a supplied list; the 60 edits are independent, so the 20-step chain model behind LONG-HORIZON 38 has nothing to price, and every miss is a compile error. *Not `light`: its 47 SMARTNESS improves nothing when the annotation text is given verbatim, and this is exactly the line-item shape Override 1 exists for — worth its own boundary only if dispatch like it is a large share of spend, which is the operator's threshold to set, not the roster's (§6.6).*
3. **Write CRUD handlers for 12 new tables copying an existing handler file as the pattern** — the exemplar is the design, so each file is copy-and-substitute rather than architecture; the files are independent, which keeps this off the sequential-chain shape the 38-against-62 survival gap prices. *Not `balanced`: 21.6 s per turn and canonical COST 19 against 11 buy 74 SMARTNESS worth of design judgment that a pattern-following task never consumes. Set 3 carries neither seat — there the alternative is `deep` at 2.370× per-turn latency (§5.3).*
4. **Convert a 200-line service config from YAML to TOML preserving comments and key order, with a round-trip parse as the acceptance check** — pure transcription with a deterministic oracle at the end; SPEED 99 (14.6 s/turn) and COST-TM 6 apply at full strength because nothing in the task has an interpretive step. *Not `light`: the parse either round-trips or it does not, so the 31-point SMARTNESS gap has no channel through which to change the outcome — only the 1.294× latency and 1.47× unit cost change.*
5. **Run an already-written, already-tested codemod over 300 files and report every site it skipped with five lines of surrounding context** — the judgment was spent when the codemod was written and reviewed; this seat is the driver and the reporter, and the report is inspectable line by line. **Deciding what to do about the skipped sites is explicitly not routed here** — that is interpretation per occurrence, which is the shape the warrant excludes. *Not `light`: for driving and reporting it is 1.294× slower and 1.47× dearer for no change in the output; hand it the skip list afterwards, which is the split that keeps both seats in their lane.*

#### 2. Debugging & diagnosis

6. **Extract every stack trace matching a named exception class from a 4 GB log dump and group them by first non-library frame** — the class name and the grouping key are both supplied, so this is pattern extraction rather than hypothesis formation; volume, not depth, is the binding constraint and SPEED 99 is the only column that moves. *Not `light`: nothing in the task consumes 47 SMARTNESS, and at this volume the 1.47× turn-matched unit gap is the whole line item. Note the drift caveat on the speed claim — absolutes move ±10–15% between retrievals (`SPEED-V5.md` §2.3); the ordering is robust, the decimals are not.*
7. **Drive a scripted `git bisect` across 40 commits where a shell command returns the verdict, and report the first bad commit with its failing output** — the script is the oracle at every step, so no model judgment enters the walk, and the named commit is re-verifiable in one command afterwards. **If the reproducer is flaky and the model must judge each run, this stops being a scripted bisect and becomes 40 sequential model decisions** — modelled survival there is **15% against 38%** (§5.1), and it belongs at `light`, or in Set 2 with nobody watching, at `exhaustive`. *Not `light`: with the script deciding, it is 1.294× slower for an identical answer; with a flaky reproducer, it is the correct seat and this one is not.*
8. **Tabulate the resolved version of 25 dependencies across three lockfiles and name every mismatch against a stated field** — field extraction plus equality comparison, with the answer re-derivable from the files; each lockfile is read once, so context does not grow across turns and void condition (1) never fires. *Not `balanced`: if the files were large and re-read every turn, the 2.81× re-send rate would make this seat 1.19× **dearer** on the canonical column (§3.4) — three lockfiles read once is precisely the case where that inversion does not apply.*
9. **Reproduce a documented crash by running the five commands in the bug report and capturing exit codes, stderr and the environment** — the steps are written down, the chain is five steps long, and the artefacts are captured rather than interpreted; that sits well inside the ~10–15 sequential-call band `QUALITY-V5.md` §1.9 gives this cell. *Not `light`: the 3.30 s against 2.13 s time-to-first-answer-token difference (§3.1) is the only thing that changes on a transcription run, and it changes in this seat's favour.*

#### 3. Testing & QA

10. **Write one happy-path unit test per pure function for 35 documented signatures** — each test is independent and the runner verifies it the moment it is written, so a wrong answer is caught by the next stage rather than propagating; the deliverable is 35 short files, which is fan-out, not a chain. *Not `light`: designing edge cases is where the model boundary earns its 1.47× unit premium, and this brief explicitly excludes edge cases — the moment it does not, the seat changes.*
11. **Run the suite across five Node versions and five OS images and tabulate which tests fail where** — execution and tabulation with zero inference step; the table is a transcription of runner output. *Not `deep` (Set 3's alternative): 34.6 s per turn and canonical COST 33 against 11 buy 89 SMARTNESS of reasoning for a task whose entire content is reading exit codes into a grid.*
12. **Convert 80 manual QA steps from a document into one-to-one Gherkin scenarios** — a stated one-to-one mapping is what removes the judgment; the output is long and the decisions are zero, which is the shape the two cheap columns were built to price. **Route away the variant where the 80 steps must be de-duplicated, merged or re-ordered** — that is authorship, and the 31-point SMARTNESS gap applies at full strength. *Not `balanced`: for a faithful one-to-one conversion its 74 SMARTNESS has no axis to improve, since every deviation from the source is a defect rather than an upgrade.*
13. **Check 90 changed files against a written 12-rule lint checklist and list every violation by file and line** — the criteria are supplied in full, which is what makes this conformance rather than critique; `QUALITY-V5.md` §1.9 keeps a conformance role at exactly this cell on that ground. **This is not a claim that Sonnet reviews better** — Opus 5 leads by 16 points on SWE-bench Pro (`QUALITY-V5.md` §2.5); it is that a closed rule list leaves the gap nothing to bite on. *Not `balanced`: open critique against unstated criteria is its work and not this seat's — the moment the ask becomes "what else is wrong with this diff", 74 SMARTNESS against an estimated 16 is the whole answer.*

#### 4. File editing & refactoring

14. **Rename a symbol across 40 files and update every import, with the compiler as the gate** — one mechanical rule applied 40 times where every miss is a build error, so nothing propagates silently; the edits are independent, so the sequential-survival model behind 38 has nothing to act on. *Not `light`: identical diff, 1.294× longer per turn, 1.47× dearer turn-matched. If the rename has semantically distinct occurrences that must be judged one by one, the compiler stops being the gate and the seat is wrong.*
15. **Normalise frontmatter keys and casing across 120 markdown files to a fixed schema, with a schema validator as the acceptance check** — one rule, 120 independent applications, deterministic oracle; a failure is a validator error, not a silent wrong answer. *Not `light`: at 120 files the only two things that differ are 14.6 s against 18.9 s per turn and $378.6 against $556 turn-matched — which is the seat's entire case, and it is enough here precisely because there is no second axis.*
16. **Apply a 30-rule house-style find-and-replace list across a documentation tree** — each rule states its own replacement, so the rule list is the judgment and this seat is the applicator. **Route away the moment a substitution has to be judged per occurrence**; the warrant covers volume, not interpretation, and interpretation per occurrence is a silent-wrong-answer channel. *Not `balanced`: paying canonical COST 19 against 11 and 21.6 s against 14.6 s per turn to apply a rule that names its own output is spending judgment twice — Set 3 operators route the interpretive variant to `deep` instead (§5.3).*
17. **Split a 2,000-line file at boundaries already marked with `// SECTION:` comments, updating imports** — the boundaries are supplied, which is exactly what converts an architectural decision into mechanical cutting; each move is independently verifiable by the build. *Not `deep`: with the markers absent this is a decomposition task and `deep` at 89 SMARTNESS is right; with the markers present the +73-point gap across Set 3's single boundary buys nothing, at 2.370× per-turn latency and 4.11× on COST-TM (§6.2).*
18. **Strip a retired feature flag from every call site in a supplied grep list, leaving the enabled branch** — the list bounds the work, the transformation is identical at every site, and the compiler plus the test suite gate the result. **Not the variant where the two branches differ in behaviour per call site** — that is a judgment per site with no next-stage catch, which trips void condition (3). *Not `light`: on the mechanical variant it is 1.47× dearer per turn-matched unit for the same diff; on the behavioural variant it is the correct seat and the 31-point gap is why.*

#### 5. Terminal, shell & DevOps

19. **Write 15 near-identical CI job blocks from one working template with the matrix values swapped** — templating from a supplied exemplar, and a broken workflow fails loudly on the very next push, so the next stage is the catch. This is also the shape where the tier gap is narrowest — **8.7 points on Terminal-Bench 2.1 against 16 on SWE-bench Pro** (`QUALITY-V5.md` §2.5) — which is a statement about degrading least, not about winning: Opus 5 is ahead on both. *Not `light`: 1.294× slower per turn and 1.47× dearer turn-matched for output the template already determines.*
20. **Run `docker build` across 8 service directories and report image size, layer count and build duration in a table** — pure execution and tabulation across independent targets; wall clock is dominated by the builds, not by the model, so even the SPEED 99 advantage is partly moot and the case rests on COST-TM 6 against 9. *Not `balanced`: there is no inference step for 74 SMARTNESS to improve, and canonical COST 19 against 11 is paid for nothing. Set 3 has no `balanced`; its alternative is `deep`, which makes the overpayment larger and more obvious — which is that set's stated design (§5.3).*
21. **Rotate an environment variable name across every `.env.example`, Dockerfile and compose file** — a mechanical substitution whose misses surface at container start; the files are independent and none of them grow the context across turns, so both the chain condition and the re-send condition stay clear. *Not `light`: worth the rung only if some occurrences are semantically different from others and must be judged — and if they are, the 1.19× canonical-cost inversion (§3.4) starts working against this seat too.*
22. **Tail four service logs and write out every request ID with a non-200 response** — streaming extraction against a stated predicate, with 2.13 s to first answer token (§3.1) making an interactive loop feel immediate. **The neighbouring task is not this shape and must not come here: hardening a production host from a baseline audit** — firewall, users, sudoers, SSH policy — is an ordered chain where an early mistake locks the operator out, with no next-stage catch, and it belongs on an Opus seat. *Not `light`: on the extraction, its 3.30 s TTFAT is the worse end of the only axis that matters in a tight loop; on the hardening, it is the floor of the correct range and this seat is outside it.*

#### 6. Browser & web automation *[shape]*

23. **Fill and submit a 40-row data-entry form from a CSV with one column mapped per field** *[shape]* — the mapping is supplied and each row is an independent short interaction ending in a visible submit confirmation, so no 40-step chain has to hold; the reasoning is task shape, since the corpus's two browser scores come from different harnesses and support no seat claim (`QUALITY-V5.md` §2.5; this doc §5.1). *Not `light`: nothing per row consumes 47 SMARTNESS, so the model boundary adds 1.294× per-turn latency across 40 rows and 1.47× on the unit cost. Set 3 sends anything non-mechanical here to `deep` instead (§5.3).*
24. **Screenshot 25 product pages at three viewport widths and save them under a stated naming scheme** *[shape]* — deterministic navigate-and-capture where the failure mode is a missing file, visible on inspection; 75 captures is fan-out, not a chain. *Not `balanced`: with the naming scheme given there is no decision to improve. Watch the boundary though — if each page must be re-read into a growing context to decide what to capture, void condition (1) fires and the 2.81× re-send rate makes this seat 1.19× dearer on the canonical column (§3.4).*
25. **Scrape 60 pages of a paginated listing where the selector for every field is supplied** *[shape]* — the selectors remove all inference and each page is its own short chain rather than one 60-step chain that must hold end to end. **Route away the variant where selectors must be inferred mid-run**: a wrong inference produces silently empty rows that look like complete output, which is void condition (3) exactly. *Not `light`: with selectors given, its only effect is 1.294× per-turn latency across 60 pages; with selectors inferred, it is the floor of the correct range and 47 against an estimated 16 SMARTNESS is the reason.*
26. **Walk a documented 6-step checkout flow and confirm it still completes, capturing each confirmation** *[shape]* — the steps are written down and the final state is observable, keeping the chain far short of the ~10–15 sequential-call band `QUALITY-V5.md` §1.9 draws for this cell. *Not `light`: on a written-down flow the difference is 14.6 s against 18.9 s per turn and nothing else. If the flow's steps have to be discovered rather than followed, the shape flips to judgment work and this seat is wrong regardless of volume.*

#### 7. Research & information gathering

27. **Pull the published price and context window for 20 named model endpoints from their named pricing pages into a table** — both the sources and the fields are specified, which makes this extraction rather than research; the answer is checkable field by field against the source. *Not `light`: reserve it for the case where the figures must be interpreted or reconciled across inconsistent pages — reading two named fields off twenty named pages does not touch the 31-point gap.*
28. **Check 50 documentation links and report the status code and final redirect target for each** — the oracle is HTTP, so no answer here is a model opinion; the work is bounded, independent per link, and re-runnable. *Not `balanced`: canonical COST 19 against 11 and 21.6 s against 14.6 s per turn for a task whose correctness is decidable by a status code. Set 3 routes non-mechanical work to `deep`, which would make the same overpayment 2.370× on latency (§5.3) — the boundary question in both sets is only "is this mechanical", and here it plainly is.*
29. **Read the stated licence out of package metadata for 80 dependencies** — one field, one source per item, 80 independent lookups; this is the fan-out scale at which COST-TM 6 against 9 is a visible line item rather than a rounding difference, which is the only condition under which Override 1 grants the seat at all (§6.6). *Not `light`: reserve the rung for licences that must be **interpreted** — dual licences, custom terms, exception clauses — because interpretation is a silent wrong answer here and the metadata field is not.*
30. **Transcribe the release date and headline change for the last 30 versions of a library from its single changelog** — single-source transcription into a fixed shape, with the source sitting next to the output for checking. **"Which of these changes matters to us" is a different question**: that is interpretation against unstated criteria and belongs above the model boundary. *Not `light`: on transcription its 47 SMARTNESS has nothing to improve and its 18.9 s per turn is simply slower; on the interpretation question it is the right seat and this one is not.*

#### 8. Planning & decomposition

31. **Expand an approved 12-item feature list into one ticket per item on a fixed template** — the decomposition decision was made and approved upstream, so what remains is templating; the output is inspectable at a glance, which is the next-stage catch. *Not `balanced`: the judgment was already bought once when the list was approved, and 74 SMARTNESS at canonical COST 19 buys it a second time — the classic double-payment this seat exists to avoid.*
32. **Bucket a 300-item migration backlog into batches of 25 grouped by owning team from a stated ownership map** — bucketing against a supplied key with no prioritisation call anywhere in the brief; 300 items is where SPEED 99 (14.6 s/turn) and COST-TM 6 both act at full strength. *Not `light`: it earns its 1.47× unit premium when the ownership map is incomplete and owners must be inferred — with the map complete, the premium buys a lookup.*
33. **Convert a written project plan's prose into a dependency-ordered checklist where every dependency is already stated in the prose** — restructuring rather than inferring, and a wrong order is visibly wrong against the source paragraph it came from. *Not `deep`: if dependencies must be inferred from domain knowledge, this crosses into judgment and Set 3's single boundary is exactly that question — +73 SMARTNESS for 2.370× per-turn latency, which passes proportionality at +31.11% relative quality (§6.2). With the dependencies written down, the question answers itself the other way.*
34. **Measure current file and line counts for 20 planned refactors and tabulate the deltas against stated targets** — measurement plus arithmetic over independent items, every figure re-derivable by re-running the count. *Not `light`: no interpretive step exists for the model boundary to improve, and 20 independent measurements is not the sequential shape where its 62-against-38 survival advantage applies.*

#### 9. Adversarial critique & review

35. **Confirm every cross-reference and anchor in a 200-page spec resolves to an existing heading** — exhaustive mechanical enumeration with a deterministic oracle per link; the constraint is volume, and correctness is decidable by string match. *Not `deep`: 34.6 s per turn and canonical COST 33 against 11 for a task where the answer is computed rather than judged — this is the clearest case on the board for Set 3's boundary falling on the mechanical side.*
36. **Run every code block in a tutorial and flag the ones that error, with the error text attached** — the runtime is the judge, so SMARTNESS 16 never has to form an opinion; each block is independent, so nothing propagates. *Not `balanced`: deciding **why** a block errors and how to fix it is its work, and that is a separate dispatch — splitting the two is what keeps this one at the floor.*
37. **Flag every function in a diff that exceeds a stated line threshold or lacks a docstring** — threshold matching against a number and a presence check, both machine-verifiable. **The moment the ask becomes "is this function too complex", the seat changes**: that is judgment against unstated criteria and the 31-point SMARTNESS gap applies at full strength. *Not `light`: on the numeric rule it changes nothing but latency and unit cost; on the complexity question it is the floor of the correct range.*
38. **Check 200 spec records against the four structural rules of a published schema and list every violation with its record id** — conformance against explicit criteria, which is the shape `QUALITY-V5.md` §1.9 keeps at this cell, and every finding is re-verifiable against the schema. **Genuine adversarial reading — "what is wrong with this design that the schema cannot see" — is not this seat's work** and never becomes it at any volume. *Not `balanced`: for open critique it is the correct seat outright; for a closed four-rule check, 74 SMARTNESS at 21.6 s per turn is paying for recall against criteria that are already fully enumerated.*

#### 10. Writing & documentation *[shape]*

39. **Generate a reference page per CLI command from `--help` output for 40 commands on one page template** *[shape]* — transcription into a supplied template, output-heavy and decision-free; the reasoning is task shape, since no per-effort writing measurement exists anywhere in the corpus (§9 item 12). *Not `light`: identical pages at 1.294× the per-turn latency and 1.47× the turn-matched unit cost across 40 dispatches. Set 3 has no `light` — there, anything judged goes to `deep` and the overpayment is 2.370× on latency by design (§5.3).*
40. **Convert 60 wiki pages to markdown preserving headings, tables and links** *[shape]* — a fixed mapping with a faithful copy as the deliverable, so there is no quality axis for the SMARTNESS gap to move along: **every deviation from the source is a defect, not an improvement**. Volume and price are the whole argument, and COST-TM 6 against 9 is where it lands. *Not `balanced`: at 74 SMARTNESS the risk on a verbatim conversion runs the wrong way, and canonical COST 19 against 11 is paid to take it.*
41. **Update every code sample in the docs to a new import path and re-run each to confirm it still executes** *[shape]* — mechanical substitution with an executable check per sample, which is the next-stage catch that makes the floor safe; the samples are independent. *Not `light`: the substitution is stated and the runtime decides — its 47 SMARTNESS has no purchase on either half. If some samples need rewriting rather than substituting, split that subset out and send it up.*
42. **Build a release changelog by grouping merged PR titles under their conventional-commit prefixes** *[shape]* — the prefix is the classifier, supplied by the commit convention itself, so grouping is a lookup. **Writing the release narrative on top of it is authorship and is not routed here.** *Not `light`: for grouping by a stated key it changes nothing but latency and cost; for the narrative it is the correct seat, and that is a second dispatch, not this one.*

#### 11. Marketing, copywriting & creative *[shape]*

43. **Produce 40 headline variants by substituting a supplied product-and-benefit list into five approved templates** *[shape]* — the creative judgment lives in the approved templates and the approved list, so each variant is a combinatorial fill; the reasoning is task shape, with no per-effort creative measurement in the corpus (§9 item 12). Before committing the budget line, note that **non-interactive fan-out is the Batch case at 50% off** (`QUALITY-V5.md` §2.6) — though whether Claude Code subagent dispatch can reach Batch is **not established anywhere in the corpus** (§5.3). *Not `light`: the judgment was fixed upstream when the templates were approved, so the model boundary buys nothing per variant and costs 1.47× per turn-matched unit across 40 of them.*
44. **Trim one approved campaign message to eight channel-specific character limits** *[shape]* — the message is settled and each trim is short, independent and reviewable on sight, so nothing chains and nothing propagates. *Not `balanced`: originating the message is judgment work and belongs above the boundary — if the copy is **not** pre-approved, this seat is the wrong one and the 31-point SMARTNESS gap is why. Set 3 operators route the origination to `deep` (§5.3).*
45. **Fill a 30-row content calendar from a supplied topic list, posting cadence and channel matrix** *[shape]* — scheduling arithmetic against fully specified constraints, where a wrong cell is visible at a glance rather than silent. *Not `light`: the constraints are given and the arithmetic is trivial, so its 62-against-38 chain advantage has no chain to protect and its 18.9 s per turn is simply slower.*
46. **Extract every product claim from an existing brochure into a spreadsheet for legal review** *[shape]* — enumeration and transcription, with the downstream human reviewer as the judgment step; that reviewer is what makes the floor safe here. **This seat must not decide which claims are risky** — that decision is deliberately routed to a human, and routing it here instead would trip void condition (3). *Not `deep`: if the ask were "flag the claims that create legal exposure", 89 SMARTNESS against an estimated 16 is the entire answer and Set 3's single boundary lands on the other side.*

#### 12. Data & analysis

47. **Clean a 50,000-row export: trim whitespace, normalise dates to a stated format, drop rows failing a stated validity rule, and emit the rejects** — a deterministic transformation with an explicit rule, and every rejected row is re-checkable against that rule. *Not `light`: no interpretive step exists for the model boundary to improve. One honest qualification on the cost claim: both columns are computed with **no cache hits**, and above a **~65% input cache-hit rate** Opus 5 `low` stops being the cheaper cell even on hard multi-turn work (§3.4) — the turn-matched gap moves 1.47× → 1.35× under caching without ever inverting.*
48. **Compute per-category sums, means and counts over named columns and emit a summary table** — the cuts are named and the arithmetic is specified, so the numbers are re-derivable and nothing is judged. *Not `balanced`: deciding **which** cut matters is its work; computing the cuts that were asked for is not, and canonical COST 19 against 11 is the price of confusing the two.*
49. **Reshape 15 quarterly spreadsheets from wide to long format with a documented column mapping** — the mapping removes the schema decision and the 15 files are independent, so no file depends on the previous one and the sequential-survival gap has nothing to act on. *Not `light`: worth the rung only if the mapping had to be inferred per file — and if it did, the inference would be a silent wrong answer, not a slow one.*
50. **Split a 2M-row export into 80 partitions by a stated key and verify that partition row counts reconcile to the source total** — bucketing against a supplied key with an arithmetic check that closes or does not; at this volume COST-TM 6 against 9 is the whole line item, which is the only condition under which Override 1 seats this cell (§6.6). *Not `light`: 1.47× per turn-matched unit for an identical partitioning. And one honest note at this end of the ladder — for pure turn-matched mechanical volume, **Haiku 4.5 is ~15× cheaper per token than Opus** (`QUALITY-V5.md` §2.6) and sits outside this roster entirely because it **does not support the effort parameter at all** (`QUALITY-V5.md` §2.1); where the work never needs an effort dial, a model × effort roster is not the only option available (§6.5).*

---

### `light` — Opus 5 · low

**SPEED / SMARTNESS / COST / COST-TM / LONG-HORIZON: 89 / 47 / 9 / 9 / 62 (0–62)**

Opus-grade judgment at minimum deliberation, and the model boundary. Present in **Set 1** and **Set
2**; absent from Set 3, where every non-mechanical dispatch lands on `deep` (§5.3) — **34.6 s per
turn instead of 18.9 s, and $1,974-scale suite cost instead of $556**, which §4 names as the roster's
largest structural overpayment. It is a **core** seat: Test 4 leaves it standing on its own, because
the only cell that beats it on anything beats it on just two columns (SPEED and COST-TM) and loses on
SMARTNESS, COST and LONG-HORIZON (§6.4).

**The cheapest *priced* cell on the grid, and not where a reader would look for it.** COST 9 is the
lowest canonical score anywhere in the eleven-cell grid, the Sonnet floor included. The mechanism is
context re-sending, not per-token price: Sonnet emits **143.7M input tokens against Opus `low`'s
51.2M** to run the same suite — **2.81× more often** (§3.4) — so on hard multi-turn work with a
growing context `minimal` is **1.19× dearer**, not cheaper (§5.1). Two conditions bound the claim and
both are printed: it holds **below a ~65% input cache-hit rate**, above which Sonnet `medium` is
cheaper there too; and at the introductory Sonnet pricing in force **through 2026-08-31**, Sonnet
non-reasoning ran the suite for **$427.33 against this seat's $556.06** (§3.4). On genuinely
turn-matched mechanical dispatch the direction reverses — COST-TM 9 against 6, **~1.47×** — and that
reversal is the floor seat's entire warrant. Several items below exploit the first direction; a few
concede the second.

**The model boundary, and the only step on the board where a mis-route is silent.** `minimal` →
`light` is **+31 SMARTNESS and +24 LONG-HORIZON**, the largest single step in the lineup, and the
one place where the wrong choice returns a **wrong** answer rather than a slow one (§2.3). It is
task-shaped rather than uniform: the v5 like-for-like gap is **8.7 points on Terminal-Bench 2.1**
(89.1% against 80.4%) against **16 points on SWE-bench Pro** (79.2% against 63.2%) (`QUALITY-V5.md`
§2.5), and one generation back the fixed-effort gap was **≈0 points on web research and 8.8 on abstract
reasoning** (`QUALITY-V4X.md` §1.2–§1.3) **[4.x]**. Items below say which side of that gradient they sit
on rather than invoking the 31-point average.

**Single-intent, by construction.** At low effort the model *"scopes its work to what was asked"* and
carries a documented tendency to follow the system prompt less thoroughly (`QUALITY-V4X.md` §2.2.5) **[4.x]**. Every item here is **one intent with one deliverable**. A caller instruction
with more than one part, or more than a few sequential deliverables, is `balanced`'s boundary (§5.1) —
and where the seat must be held anyway, the corpus's own remedy is an explicit checklist rather than a
stronger prompt (`QUALITY-V4X.md` §2.4). Anthropic names this rung for precisely this
use: *"Simpler tasks that need the best speed and lowest costs, such as subagents"* (`QUALITY-V4X.md`
§2.3) **[4.x]**. Its horizon is short by design — LONG-HORIZON 62, band 0–62, modelled at 20 steps
(§3.5) — so read it as *a handful of sequential steps*, ordering stable across the band, absolutes not
(§9 item 4).

**Reading the trade-off clauses across sets.** The adjacent seats are `minimal` below and `balanced`
above. `balanced` is in both sets this seat belongs to, so those clauses read identically everywhere.
`minimal` **does not exist in Set 1**: where an item routes work down to it, a Set 1 operator keeps
that work here and pays **~1.47× the turn-matched unit cost** (§5.4) — a premium that applies only to
genuinely mechanical volume, since on hard multi-turn work this seat is the cheaper of the two.
`deep` is absent from Set 2, where hard-but-short single-shot work goes to `balanced` three index
points short; `exhaustive` is absent from Set 1, where 20+ step chains decompose into caller-gated
segments on `deep` (§5.3).

**Where the reasoning is task shape rather than measurement.** Three domain headings below carry
*[shape]* — **browser use, writing, and marketing/copywriting/creative** — because no domain-separable
per-effort measurement exists for them anywhere in the corpus (§9 item 12). The browser-use rows in
`QUALITY-V5.md` §2.5 are additionally disqualified as a comparator (OSWorld 2.0 against OSWorld-Verified,
different harnesses).

#### 1. Coding & software engineering

1. **Write a `parseDuration("2h30m")` helper with its type signature and doc comment, in one file** — one intent, one file, and the edge cases (negative spans, unitless input, overflow) are judgment rather than transcription: SMARTNESS 47 clears the model boundary and 3.30 s TTFAT returns the answer inside an 18.9 s turn (§3.1). *Not `minimal`: at 16 SMARTNESS the odd-unit branches come back written wrong and reading right — the +31-point step §2.3 calls the only silently-wrong mis-route on the board. In Set 1 the question never arises; this seat is the floor.*
2. **Add one `--exclude <glob>` flag to an existing CLI — parse it, thread it into the walker, list it in `--help`** — three sequential steps, comfortably inside what LONG-HORIZON 62 covers, and one intent throughout. *Not `balanced`: 1.143× per-turn latency and 2.01× canonical COST buy +9.80% relative quality (§6.2, §4) that a three-step change never spends; escalate the moment the ask grows a second, unrelated part, which is `balanced`'s stated boundary (§5.1).*
3. **Implement one pure function from a written spec that a unit test confirms immediately** — the hard-single-step-with-a-cheap-verifier shape, and §5.3's operating rule prices effort by how many sequential steps must all succeed, of which this has one. *Not `deep`: 89 SMARTNESS on a function its test settles in a second is the overpayment Set 3 accepts by design — in Set 3 this is literally what happens, at 34.6 s per turn instead of 18.9 s (§4).*
4. **Port one module from CommonJS to ESM: rewrite the imports, fix `__dirname`, update the package entry** — self-contained, with the build as the verifier, so the 62 horizon is never loaded. *Not `balanced`: there is no silent propagation here for the extra deliberation to prevent, and the step doubles the canonical cost column, 9 → 19.*
5. **Write one Express route handler with input validation and error responses, given the schema** — one file, one turn, judgment concentrated in the validation branches, at the grid's lowest canonical COST. *Not `exhaustive`: 44 SPEED and 59.5 s per turn against 18.9 s for a single handler inverts that rung's own doctrine — chain survival is its only warrant and there is no chain. Set 1 omits the rung entirely and gives up nothing here.*

#### 2. Debugging & diagnosis

6. **Read one stack trace plus the ~200-line function it points into and name the line that null-derefs** — the canonical long-input/short-judgment dispatch, and the one where COST 9 is a mechanism rather than a rounding artefact: 143.7M against 51.2M input tokens on the same suite (§3.4) means the large-context read is genuinely cheaper here than at the floor. *Not `minimal`: on this shape it is 1.19× dearer on the canonical column (§5.1) — its warrant is turn-matched volume whose context does not grow, and a growing read is the opposite. Set 1 operators never face the choice.*
7. **Diagnose why a Jest test passes alone and fails inside the suite, given both run logs** — one hard inference with nothing chained behind it; model tier, not effort rung, is what makes it come out right. *Not `minimal`: at 16 SMARTNESS the verdict lands on the assertion instead of the shared module state, and it reads as a finished answer — a wrong answer, not a slow one.*
8. **Explain what a 43-line regex actually matches and where it backtracks catastrophically** — dense single-step reasoning behind the fastest first answer token on the Opus ladder, 3.30 s, quicker than Sonnet `high`'s 4.62 s (`SPEED-V5.md` §1.5.3). *Not `balanced`: this step is 1.143× on per-turn latency but **1.83× on TTFAT** (§3.2), and TTFAT is the honest metric when the deliverable is two paragraphs rather than an 800-token answer.*
9. **Triage a CI failure into "flaky test", "real regression" or "infrastructure" from the job log** — a classifier over long input returning a short verdict, run dozens of times a day, where SPEED 89 compounds across dispatches. Worth noting that this is the one place on the roster where fast mode is interesting: `light` in fast mode approaches **~9.5 s per turn**, faster than the Sonnet floor, at 2× Opus token price (§5.3). *Not `balanced`: reserve the 21.6 s/turn rung for the triages that then branch into a 4–10 step fix — the band its 79 horizon is tuned for.*

#### 3. Testing & QA

10. **Write six unit tests for a date-range validator covering the boundary and inverted-range cases** — enumerating meaningful edge cases is judgment, and six independent short outputs are a fan-out rather than a chain. *Not `minimal`: at 16 SMARTNESS the six come back as six restatements of the happy path, and a green suite that asserts nothing is exactly the silent failure the model boundary exists to stop.*
11. **Given one failing assertion, decide whether the test or the implementation is wrong** — a single high-stakes call whose wrong answer becomes a permanently wrong test; one step, so the seat is fixed by the model boundary and nothing above it. *Not `deep`: this recurs many times an hour, at 34.6 s per turn against 18.9 s (§3.1) every time. Set 3 has no cheaper home for it and pays that premium knowingly (§5.4).*
12. **Convert a hand-written smoke checklist into a Playwright spec file** — transcription with one judgment seam (selectors and waits), and the spec either runs or errors on its first selector. *Not `minimal`: the transcription half is its shape exactly, and 8.7 points is the narrowest the v5 tier gap gets anywhere in the corpus (Terminal-Bench 2.1, `QUALITY-V5.md` §2.5) — but narrow is not zero, and selector inference sits on the judgment side of it.*
13. **Decide which three of a 40-case regression suite run as the pre-merge smoke** — one prioritisation judgment over a long input, consumed by a human who can see the choice. *Not `balanced`: `low`→`medium` is the bargain of the ladder at **$112 per index point** (§5.1) and this is still the wrong place to spend it — selection is the cheap half of the job and reading the failures is the expensive half.*

#### 4. File editing & refactoring

14. **Rename a symbol across 40 files and fix the imports** — mechanical in shape, but the 40-file context is one continuously growing input, which is where COST 9 beats the floor rather than merely matching it. *Not `minimal`: the 2.81× re-send rate applies precisely here, and "context does not grow across turns" is the floor seat's own stated warrant (§5.1) and Override 1's stated void condition (§6.6) — a 40-file sweep voids it.*
15. **Reorder a 900-line config file into grouped sections with comment headers, changing no values** — output-dominated, judgment confined to the grouping, every change visible in the diff. *Not `balanced`: on output-dominated turns the deciding number is streaming rate, and both Opus rungs stream at 51.3 tok/s (§3.1) — the entire step up is thinking time this job does not use.*
16. **Split a 600-line utils module into three files by concern and update every call site** — one grouping judgment plus mechanical follow-through, two to three steps. *Not `deep`: §5.1 puts that rung's boundary at steps with **no local verifier and no cheap test**, and the build is both; more deliberation here re-litigates the split instead of executing it.*
17. **Apply a reviewer's twelve line-level comments to a diff, one edit each** — twelve independent edits with no ordering constraint, so LONG-HORIZON 62 never binds. *Not `exhaustive`: fan-out is not a chain, and parallel fan-out multiplies cost linearly while leaving wall clock unchanged (§5.3) — Set 1, which omits that rung, loses nothing on this shape.*

#### 5. Terminal, shell & DevOps

18. **Write one `jq` pipeline that pulls failing-check names out of a `gh pr checks --json` blob** — a dense single expression where a subtly wrong filter emits well-formed JSON of the wrong field. *Not `minimal`: valid-but-wrong output is the silent propagation §2.3 names, and jq path semantics sit on the judgment side of the task-shape gradient rather than the command-transcription side.*
19. **Read a 2,000-line `npm install` failure log and state the one line that matters** — long input, one-line answer; the re-send arithmetic in §3.4 is the whole reason this is the cheap seat for it. *Not `minimal`: a log that size becomes a multi-read, and the floor's own horizon rule is stated as *"past ~10–15 sequential calls… escalate to Opus 5 `low`"* (`QUALITY-V5.md` §1.9) — this seat **is** that escalation.*
20. **Write a bash log-rotation script with a `--dry-run` flag** — destructive by nature, which floors it above the model boundary, but one file, proven by its own dry run. *Not `deep`: COST 33 against 9 for a 30-line script that ships with its test attached; §5.1 reserves that rung for steps with no cheap test.*
21. **Given `docker build` output, name the layer that invalidated the cache and why** — single-step diagnosis over long input, run repeatedly inside a build wait. *Not `balanced`: 18.9 s against 21.6 s per turn (§3.1) is small once and large across a build session; the 1.143× compounds where the +9.80% relative quality does not.*
22. **Convert a documented deploy runbook's twelve commands into one idempotent script, preserving the documented order** — transcription with a single judgment (the idempotence guards), sitting on the narrow end of the tier gradient. *Not `minimal`: route there when the commands are literal — 8.7 points on Terminal-Bench 2.1 is the smallest gap the v5 corpus records (`QUALITY-V5.md` §2.5) — and here the moment a guard has to be invented. In Set 1 there is no floor seat, so both cases run here at ~1.47× the turn-matched unit cost (§5.4).*

#### 6. Browser & web automation *[shape]*

23. **Fill and submit a four-field form on a known page, then screenshot the confirmation** *[shape]* — four sequential steps well inside the 62 horizon, and a wrong click appears in the screenshot rather than propagating. *Not `minimal`: browser actions chain, and modelled 20-step survival is **38% against 62%** (§5.1); the reasoning is step count, not a browser measurement, because the corpus's two browser scores are from different harnesses and support no seat claim (`QUALITY-V5.md` §2.5).*
24. **Extract the pricing table from one product page into JSON** *[shape]* — one page, one shallow judgment about which DOM region is the table, output inspectable at a glance. *Not `balanced`: nothing in the corpus prices deliberation on a single-page read, so the 2.01× canonical COST step would be bought on faith rather than on evidence.*
25. **Log in, walk two menus, and confirm one settings toggle is on** *[shape]* — a five-step errand with a visible terminal check, and 3.30 s TTFAT keeps each hop responsive. *Not `exhaustive`: 59.5 s per turn against 18.9 s (§3.1) on a five-step errand is the kind of mis-route Set 2's widened 5.23× cost range makes expensive (§4); Set 1 omits the rung and is unaffected.*
26. **Read one rendered page and answer whether a specific claim appears on it** *[shape]* — long input, binary answer, human-checkable in seconds. *Not `minimal`: the honest concession is that the one prior-generation cross-tier read where the gap was **≈0 points** was web research (`QUALITY-V4X.md` §1.2–§1.3) **[4.x]**, so the capability argument is weakest here — what survives is cost, and a full page read is growing context, where this seat is the cheaper one.*

#### 7. Research & information gathering

27. **Answer "what changed between v3 and v4 of this library" from its CHANGELOG and migration guide** *— two long documents, one synthesis, the shape the re-send arithmetic makes cheap on Opus.* *Not `minimal`: two documents plus cross-referencing is a multi-turn read with growing context, Override 1's void condition (§6.6), and its COST of 11 sits **above** this seat's 9 on that workload.*
28. **Read three linked RFC sections and answer one specific question about header precedence** — a single hard inference over long input, with one right answer. *Not `balanced`: no branching means the horizon step 62 → 79 buys nothing, and the SMARTNESS lead of **+26.3 points** (§6.4) is depth spent on a question that turns on one clause.*
29. **Summarise a 40-page vendor PDF into ten bullets a decision-maker can act on** — real compression judgment over a long read, output-shaped, one deliverable. *Not `minimal`: compression is where 16 SMARTNESS silently drops the clause that mattered, and the page count puts the job on the growing-context side where the floor is 1.19× dearer regardless (§5.1).*
30. **Given ten saved search results, pick the three worth reading in full and say why** — one triage judgment with high leverage over what a bigger seat then reads. *Not `deep`: put COST 33 into reading the three, not into choosing them. In Set 3 both halves land on `deep` anyway — that set's stated price is that short judgment work has no cheap home (§5.4).*

#### 8. Planning & decomposition

31. **Turn a one-paragraph feature request into a six-item task list with file paths** — one decomposition judgment; each item is dispatched separately afterwards, so nothing chains inside this turn. *Not `balanced`: the caller reads the list before anything executes, which is the local-verifier condition §5.1 uses to keep work at the lower rung — a mis-scoped item is caught, not propagated.*
32. **Rank four proposed changes by release risk and put them in order** — one comparative judgment, visible to the human who asked for it. *Not `minimal`: at 16 SMARTNESS the ranking tracks diff size rather than blast radius, and it reads as defensible either way — the model boundary again, not the 1.294× latency step (§6.2).*
33. **Cut a 25-step migration plan into segments with a caller gate between each** — the segmentation is one shallow decision, and low effort scoping to exactly what was asked (`QUALITY-V4X.md` §2.2.5) **[4.x]** is the *wanted* behaviour when the whole point is stopping at boundaries. *Not `exhaustive`: that rung runs such a chain unattended rather than cutting it — and in Set 1, where it is absent, this segmentation **is** the prescribed fallback (§5.3), with the resulting segments run on `deep`.*
34. **Draft acceptance criteria for a ticket that already carries a written description** — bounded restatement plus judgment, one deliverable, rewritten by its reader in two minutes. *Not `deep`: this is short-output dispatch, and §6.2's stated sensitivity is that measured on TTFAT rather than per-turn latency the `balanced`→`deep` step **fails** the proportionality formula (3.18×, requires 6.36%, delivers 5.36%) — on this shape that rung may be buying nothing.*

#### 9. Adversarial critique & review

35. **Check one 200-line diff against a written style guide and list the violations** — conformance against an explicit list, one pass, no recall-over-a-corpus demand; Anthropic states Opus 5 does code review and bug-finding while *"staying accurate at lower effort levels"* (`QUALITY-V5.md` §1.6, vendor-primary). *Not `exhaustive`: the one v5 primary study measured that rung trading recall (**55.2% against a 61.1% baseline**) for precision and producing **~4× the nitpicks** (`QUALITY-V5.md` §1.6) — the wrong trade on a style pass, and Set 1 does not carry the rung at all.*
36. **Read a short design note and name the single strongest objection to it** — one judgment rather than an enumeration, so the recall penalty that caps review work upward never engages. *Not `balanced`: exhaustive enumeration is what its 74 SMARTNESS at the measured wide-and-shallow peak is for (`QUALITY-V5.md` §1.6); "the one strongest objection" inverts that shape.*
37. **Sanity-check a config change for obviously destructive settings before it merges** — a gate that fires on every change, so SPEED 89 and COST 9 decide the seat, while SMARTNESS 47 clears the boundary that catches the non-obvious destructive case. *Not `minimal`: a missed destructive setting is the archetypal silent propagation, and this is the step where the cheaper seat returns a confident all-clear rather than a slow one.*
38. **Verify that a README's install commands match the actual package scripts** — a two-source cross-check with definite ground truth, confirmable on the spot. *Not `balanced`: with a checkable answer, extra deliberation buys recall over a set with one member — §5.1's cheap-local-verifier condition, met exactly.*

#### 10. Writing & documentation *[shape]*

39. **Write the README section for a newly added CLI flag, given the implementation** *[shape]* — long output, shallow judgment, and both Opus rungs stream at 51.3 tok/s (§3.1), so the whole step up is thinking time this task never spends. *Not `balanced`: 2.01× canonical COST (§4) for prose a human edits before it ships.*
40. **Turn scattered inline comments into one coherent module-level docstring** *[shape]* — synthesis over a long input, one file, one turn. *Not `minimal`: synthesis is where the floor concatenates instead of unifying; the reasoning is task shape, since no per-effort writing measurement exists anywhere in the corpus (§9 item 12). Set 1 keeps it here regardless.*
41. **Write release notes for a tag from its commit list, grouped by user-visible impact** *[shape]* — the grouping is the judgment and the commit list is the long input where the re-send arithmetic applies. *Not `deep`: a human reads the notes before publication, so 34.6 s per turn against 18.9 s (§3.1) buys reliability with no consumer — the overpayment Set 3 accepts by design (§4).*
42. **Draft a 400-word incident summary from a resolved thread, for a non-technical audience** *[shape]* — register shift plus compression, single pass, with a human reader as the check. *Not `exhaustive`: 44 SPEED on a same-day write-up whose judgment fits in one step; its warrant is chain survival, and one turn is not a chain.*

#### 11. Marketing, copywriting & creative *[shape]*

43. **Write five subject-line variants for one announcement email** *[shape]* — five short independent outputs, no chain, judged by a human on read, so SPEED 89 makes the iteration loop cheap. *Not `balanced`: with no per-effort creative measurement in the corpus, the 2.01× COST step would be paid on an assumption the evidence cannot settle in either direction.*
44. **Rewrite a 300-word product blurb from a feature register into a benefit register** *[shape]* — one register transformation over short input, wholly inspected before use. *Not `minimal`: register control is judgment, and 47 SMARTNESS is the cheapest cell above the boundary — the boundary being the point at which wrong output stops looking like slow output.*
45. **Write alt text and meta descriptions for twelve pages from their content** *[shape]* — twelve independent short judgments, each checkable at a glance, so a bad one is caught rather than propagated. *Not `minimal`: this is genuinely close to its shape — turn-matched, non-growing context, caught by the next stage — so route there if the copy is formulaic and your set has the seat. **Set 1 does not**, and this work stays here at ~1.47× the turn-matched unit cost (§5.4), the premium that set knowingly pays.*
46. **Turn a rough feature list into landing-page section headers with one-line supports** *[shape]* — structuring judgment in one pass, with a designer as the immediate reviewer. *Not `deep`: nothing downstream consumes this unreviewed, so the trigger that pushes work up the ladder never fires; in Set 3 it lands there anyway, at 34.6 s per turn instead of 18.9 s (§4).*

#### 12. Data & analysis

47. **Write the SQL for "monthly active users by plan tier, last 12 months" against a known schema** — one query where a wrong join returns plausible numbers, the silent-propagation case in its purest form. *Not `minimal`: a wrong `LEFT` against `INNER` at 16 SMARTNESS produces a chart that looks fine and is wrong — the +31-point model-boundary step, not the 1.294× latency step (§2.3, §6.2).*
48. **Read a 5,000-row CSV's headers and a sample, and describe what each column means and its likely type** — long input, short judgment, context growing across reads. *Not `minimal`: on hard multi-turn work with growing context it is **1.19× dearer** on the canonical column (§5.1) — the counterintuitive result this seat exists to exploit, and a wide CSV is exactly what triggers it.*
49. **Spot the anomaly in a 30-row weekly metrics table and say which explanation fits** — one inference over structured input, verified by the analyst who asked for it. *Not `balanced`: §5.3 prices effort by sequential dependency and there is none here; escalate when the same question opens a 4–10 step investigation, which is that rung's band.*
50. **Given a metric definition and a dashboard whose number disagrees with it, decide which of the two is wrong** — one adjudication with a definite answer and an owner waiting on it. *Not `exhaustive`: **building** the 50-metric definition layer is that rung's job — 50 interlocking definitions is a chain. **Adjudicating one disagreement inside it is a single step**, and Set 1, which omits the rung, routes the construction half to caller-gated segments on `deep` (§5.3) while this half stays here.*

---

### `balanced` — Opus 5 · medium

**SPEED / SMARTNESS / COST / COST-TM / LONG-HORIZON: 83 / 74 / 19 / 16 / 79 (7–79)**

The workhorse rung, and a **core** seat — it survives the cut rule of §6 on its own, on a SMARTNESS
lead of +26.3 over `light`. Present in **Set 1** (between `light` and `deep`) and in **Set 2**
(where it is the workhorse directly under `exhaustive`, with no `deep` between them, so
hard-but-short single-shot work lands here three index points short of the vendor default). Absent
from **Set 3**, where all non-mechanical work goes to `deep`, overpaying on latency by design —
34.6 s per turn instead of 21.6 s, and $1,973.77 of suite cost instead of $1,114.96. §5.4 names that
plainly: in Set 3 short judgment work has no cheap home, and that is the set's stated price.

**Best quality-per-dollar on the board.** `low`→`medium` costs **$112 per marginal index point**
against $286 for the step above and $936 / $926 above that — an 8.4× rise across the ladder
(`QUALITY-V5.md` §1.2). It is also the rung where the composite understates the gain: two agentic
instruments say so, **+6.0 points on 1,335 Terminal-Bench 2.0 trials** (Opus 4.6, `low` 55.1% →
`medium` 61.1%, `QUALITY-V4X.md` §1.1–§1.2) **[4.x]**, and **~9 points for ~$3 on Frontier-Bench v0.1**
(`QUALITY-V5.md` §2.3) **[-1 only]**.

**Two of the three v5 task-level instruments put Opus 5's peak at this rung.** FrontierCode v1.1 scores
`medium` at 53.4% (main set) and 63.6% (extended) — "its peak scores across all effort levels tested,"
with `high` showing "diminishing or slightly negative returns for Opus 5 on coding tasks" — and the
CodeRabbit code-review study's junior/default (`medium`) configuration **caught the most issues** of
the three Opus 5 configurations it tested (`QUALITY-V5.md` §1.6). The third, Frontier-Bench v0.1, puts the
peak at `xhigh`. Set 2's generating rule buys exactly the two rungs the v5 instruments name.

**This is therefore the seat for review-shaped, wide-and-shallow work** — critique, exhaustive
enumeration, adversarial reading, conformance checking — because on that shape more effort measurably
reduces recall. The `xhigh` arm of the one v5 primary study traded recall (**55.2% against a 61.1%
baseline**) for actionable-comment precision (39.3% against 35.2%), lost full-stream precision (28.6%
against 32.8%), and produced **~92 nitpicks against ~23** (`QUALITY-V5.md` §1.6). Anthropic's own line is
that Opus 5 does code review and bug-finding while *"staying accurate at lower effort levels"*
(vendor-primary, same section). **Stated honestly: the corpus does not locate the peak.** Four v5
benchmarks put it at `medium`, `medium`, `xhigh` and `max`; the 4.x corpus points at `high` on eight
instruments; and Anthropic frames the measured recall drop as *"likely a harness effect, not a
capability regression"* (`QUALITY-V5.md` §1.10). §5.3 calls that an absence and a disagreement rather than
a cap, and §8's Probe 4 — run review-shaped work at `balanced` and `deep` and count issues **found**,
not issues reported — is the cheapest way to settle it locally.

**The other boundary is verifiability, not difficulty.** §5.1: reach for `balanced` over `deep` when
the work is wide-and-shallow or when each step has a cheap local verifier; reach for `deep` when the
step has no local verifier and no cheap test. And the step up is the roster's most metric-sensitive: on
per-turn latency it passes the proportionality formula with a 1.67× margin (1.602×, requires 3.20%,
delivers 5.36%), but **on TTFAT it flips to FAIL** (3.18×, requires 6.36%) — so for short-output
dispatch, `deep` may be buying nothing (§6.2).

**Where the reasoning is task shape rather than measurement.** Three of the twelve domains below have
no domain-separable per-effort measurement anywhere in the corpus — **browser use, writing, and
marketing/copywriting** — so their items reason openly from task shape and are marked *[shape]*. The
browser-use rows in `QUALITY-V5.md` §2.5 are additionally disqualified as a comparator (Opus 5's 70.6% is
OSWorld 2.0, Sonnet 5's 81.2% is OSWorld-Verified — different harnesses) and support no seat claim in
either direction.

**One number the column does not carry.** LONG-HORIZON 79 is **modelled** (failure 1.2% per step,
`0.988²⁰ = 0.7855`), band **7–79**, anchored on a 4.x, 36-run, single-application observational study
its own authors call non-randomised (`QUALITY-V4X.md` §1.6). Use its ordering and its shape; do not use
its absolute value.

#### 1. Coding & software engineering

1. **Implement a REST endpoint from an existing OpenAPI schema — validation, error taxonomy, handler, router wiring and its two call sites** — four to ten dependent steps, every one of them gated by a compiler and a schema, which is §5.1's stated condition for staying at this rung. The rung itself is the ladder's bargain at **$112 per marginal index point** against $286 for the step above (`QUALITY-V5.md` §1.2). *Not `deep`: 1.602× per-turn latency and 1.77× canonical cost ($1,973.77 against $1,114.96) for +5.36% relative quality on work a schema check already gates — and in Set 2 there is no `deep` to decline, so this is simply where the work lives.*
2. **Write a token-bucket rate limiter with its config surface, defaults and overflow policy** — one genuinely hard algorithmic decision with dependent wiring around it; SMARTNESS 74 is index 56 measured, and FrontierCode v1.1 puts Opus 5's coding peak exactly here, at 53.4% main / 63.6% extended, within 0.1 point of the benchmark leader (`QUALITY-V5.md` §1.6). *Not `light`: 47 SMARTNESS is the model boundary at minimum deliberation and `low` "scopes its work to what was asked" (`QUALITY-V4X.md` §2.2.5) **[4.x]** — the overflow policy is the clause it drops.*
3. **Port ~15 files from callback style to async/await, preserving error semantics exactly** — chain length squarely in the band LONG-HORIZON 79 models, with a green suite as the terminal gate. *Not `exhaustive`: 2.755× per-turn latency and 2.610× canonical cost for +7.14% relative quality passes the proportionality formula only for chains that run unattended to completion (§6.2), and a 15-file port with a suite is not one. Set 1 carries no `exhaustive` at all; long chains there decompose into caller-gated segments on `deep` (§5.4).*
4. **Integrate a third-party SDK: auth setup, one working call path, retries with backoff, and typed responses** — four coupled requirements whose choices propagate into every later call site. The two agentic instruments that disagree with the composite both measure this rung's gain as larger than the index shows: +6.0 points on 1,335 Terminal-Bench trials **[4.x]**, ~9 points for ~$3 on Frontier-Bench **[-1 only]**. *Not `light`: the saving is real — $556.06 against $1,114.96 on the index suite — but a four-part instruction is precisely §5.1's trigger for stepping up one rung.*

#### 2. Debugging & diagnosis

5. **Track down an intermittent test failure that reproduces about one run in twenty** — hypothesis-probe-narrow cycles in the 4–10 step band, each cycle verified for free by re-running the test; 6.04 s TTFAT against 19.19 s keeps the loop interactive at SPEED 83. *Not `deep`: on TTFAT — the right metric for a loop of short dispatches — the step is 3.18× and the proportionality formula flips to **FAIL** (requires 6.36%, delivers 5.36%, §6.2).*
6. **Explain why a job passes locally and fails in the container, reading both configs plus the full run log** — wide reading with bounded judgment; large context is cheaper on Opus than COST 19 suggests, since this rung backs out at 78.0M input tokens against Sonnet's 143.7M on the same suite (§3.4). *Not `minimal`: growing context is Override 1's stated void condition — the 2.81× re-send rate makes the floor seat 1.19× **dearer** than `light` on the canonical column exactly here. Set 1 has no floor seat; that dispatch lands on `light` (§5.4).*
7. **Bisect a performance regression across 30 commits and name the responsible change** — mechanical stepping with a judgment call at every stop, and a benchmark as the verifier at each one; the operative gap is modelled 20-step survival, 79 against 38. *Not `minimal`: at 16 SMARTNESS (E, 11–32) an ambiguous benchmark delta gets mislabelled, and a mislabelled stop invalidates the rest of the walk rather than being caught by the next stage — the one condition its warrant requires.*
8. **Diagnose a leak from a heap snapshot and the allocation sites it points at, then propose the fix** — one hard inference over evidence that is all present at once, with no compounding and a testable output. *Not `deep`: §5.1 says reach up when the step has no local verifier and no cheap test; here the fix is testable, so 1.602× per turn and 1.77× cost buy a confirmation you get for free by running the thing.*

#### 3. Testing & QA

9. **Write a table-driven suite covering every edge case of a date-parsing function** — exhaustive enumeration, where **both v5 wide-and-shallow measurements peak at this rung** (`QUALITY-V5.md` §1.6) and coverage is the entire deliverable. *Not `exhaustive`: that arm's measured recall was 55.2% against a 61.1% baseline while producing ~92 nitpicks against ~23 — missing cases is exactly the metric that fell. Set 1 does not carry the seat in any case.*
10. **Read a bug report and produce a minimal reproduction plus the assertion that should fail** — one hard inference then short mechanical work, with the reproduction itself as the oracle. *Not `light`: the ask is two-part — reproduce *and* assert — and low effort is documented to follow multi-part instructions less thoroughly (`QUALITY-V4X.md` §2.2.5) **[4.x]**, which is §5.1's stated trigger for one rung up.*
11. **Audit a test file for tests that pass regardless of the implementation, and list them** — adversarial reading of a fixed surface: the search half is what the measured recall trade above this rung punishes. *Not `deep`: this is the exact boundary Probe 4 exists to settle — run it at both and count issues **found**, not reported (§8) — and until it is settled the v5 side of the disagreement puts the peak here, at 1.77× less cost.*
12. **Convert a 60-step manual QA checklist into automated tests, judging which steps are genuinely assertable** — 60 independent judgments with no compounding, at 21.6 s per turn and COST-TM 16. *Not `minimal`: transcribing the 60 steps would route there at SPEED 99 and COST-TM 6; the moment "is this assertable?" is a per-item judgment, the 58-point SMARTNESS gap is the whole task.*

#### 4. File editing & refactoring

13. **Rename a symbol across 40 files, including the string references in configs and fixtures** — volume plus judgment on the string cases; the build verifies everything except the strings, and LONG-HORIZON 79 carries a run of this length. *Not `minimal`: 38 against 79 on modelled 20-step survival, and the gap widens with length — a missed config string fails silently instead of being caught by the next stage.*
14. **Split a 2,000-line module along its real dependency seams** — one hard seam judgment followed by dependent edits the type checker gates. *Not `deep`: the decomposition comes out the same at 89 SMARTNESS on a module this size, and +5.36% relative quality does not pay 1.602× per turn when every subsequent edit is machine-checked.*
15. **Normalise 60 markdown docs to a house style — heading levels, link form, code-fence languages — with a judgment call per file** — 60 independent decisions, no compounding: the exact shape §5.3 names as the one where more effort measurably makes results worse. *Not `exhaustive`: 44 SPEED and 48 COST for a pass whose failure mode is *missing* a file, and recall is the axis that arm traded. In Set 2, where this seat sits directly under `exhaustive` with nothing between, this work is here by default rather than by fallback.*
16. **Apply a licence header to every source file, skipping generated and vendored trees** — the skip rule is the judgment and the application is volume; one rung of judgment over the floor, at COST-TM 16 against 6. *Not `light`: the tree-classification rule has several clauses and `low` scopes to what was asked — a wrong skip lands in a diff nobody reads.*

#### 5. Terminal, shell & DevOps

17. **Write a deploy script with rollback, health-check polling and non-zero exits on every failure path** — three coupled requirements, which §5.1 names as the trigger for this rung over `light`, with a dry run available as the verifier. *Not `light`: multi-part instructions are its documented weak point, and the $558.90 difference in suite cost ($1,114.96 against $556.06) is nothing against a rollback path that never fires.*
18. **Debug a failing Dockerfile and produce a working image with a smaller final layer** — an iterative build-read-fix loop where the build is the oracle each cycle, so per-iteration wait is the cost that matters: 6.04 s TTFAT against 19.19 s, compounded over a dozen turns. *Not `deep`: TTFAT is the metric on which the step to `deep` fails the proportionality formula outright (3.18×, requires 6.36%, delivers 5.36%, §6.2).*
19. **Write a GitHub Actions workflow with a build matrix, caching, and a job gated on tagged pushes** — conditional logic is the judgment, chain length is moderate, and CI runs itself as the check. Note SPEED is P50 with no published P95: the one tail measurement in the corpus is **2.4×** and §5.3 says to budget it at `high` and above — a reason to keep interactive loops on this rung. *Not `deep`: 1.602× per turn before that tail multiplier, for quality a red CI run surfaces for free.*
20. **Audit a production host's configuration against a hardening baseline and list every deviation with its remediation** — enumeration over a fixed surface, scored on completeness, which is the measured wide-and-shallow peak. *Not `exhaustive`: *applying* the remediations in strict order and unattended is that seat's shape; producing the list is this one's, and 55.2% recall against a 61.1% baseline runs the wrong way for a list. In Set 1 the applying half decomposes under a caller gate on `deep` (§5.4).*

#### 6. Browser & web automation *[shape]*

21. **Fill and submit a four-page application form, carrying data forward between pages** *[shape]* — 4–10 sequential steps ending in a visible confirmation; the reasoning is task shape, because the corpus's two browser rows come from different harnesses (OSWorld 2.0 against OSWorld-Verified) and support no seat claim in either direction (`QUALITY-V5.md` §2.5). *Not `minimal`: a mis-typed field on page 2 propagates into the submission with no intermediate check, which is the condition its warrant explicitly excludes.*
22. **Scrape a paginated listing into structured rows, handling the pages whose layout differs** *[shape]* — per-page judgment on the exceptions with no compounding, and each page verified by whether its row parses — §5.1's stated reason to stay here. *Not `deep`: 1.602× per turn across 80 page loads is real wall clock, and fast mode cannot rescue it at either rung — it lifts output tokens per second, not thinking time before the answer (`SPEED-V5.md` §1.5.4).*
23. **Walk a checkout flow end to end and report every place where the UI state contradicts the copy** *[shape]* — adversarial reading of a live surface, scored on how many contradictions are found. *Not `exhaustive`: recall is the deliverable and that arm traded it — 55.2% against a 61.1% baseline — for precision and ~4× the nitpicks (`QUALITY-V5.md` §1.6).*
24. **Reproduce a reported UI bug and capture the console and network evidence that proves it** *[shape]* — one inference about which interaction triggers it, then a short capture chain. *Not `light`: the ask has three parts — reproduce, capture console, capture network — and scoping to the first is the documented low-effort failure.*

#### 7. Research & information gathering

25. **Compare four vendors on pricing, limits and integration surface, and produce a decision table** — coverage is the deliverable and the findings are independent: wide-and-shallow, which both v5 measurements peak at here. *Not `deep`: the 4.x corpus names `high` the peak on eight instruments while the v5 instruments name `medium`, and §5.3 calls that a disagreement rather than a cap — so the honest default is the rung that costs 1.77× less until Probe 4 settles it on your own work.*
26. **Read a 60-page standard and extract every requirement that binds the implementation** — long input, bounded judgment per extraction, scored on completeness; the input bill is 78.0M tokens at this rung against Sonnet's 143.7M on the same suite (§3.4), so large-context reading is cheaper here than COST 19 implies. *Not `light`: LONG-HORIZON 62 (band 0–62) against 79 — the extraction criteria drift partway through a document this long.*
27. **Trace a claim in a blog post back to its primary source and rule on whether it holds** — one hard verification judgment in a short chain. *Not `minimal`: the 4.x like-for-like measurement puts the Sonnet-to-Opus gap at ≈0 points on web research against 16 on hard coding (`QUALITY-V4X.md` §1.2–§1.3; this doc §5.1), so gathering is where the floor seat degrades least — but adjudication is not gathering, and a relayed claim is a silently wrong answer.*
28. **Summarise a fast-moving library's current state: releases, breaking changes, and the migration path** — gather-then-reconcile in the 4–10 band, at $112 per marginal index point. *Not `exhaustive`: the one domain-level signal pointing *up* the ladder is knowledge work — on GDPval-AA v2 the `xhigh` configuration reportedly beat every other model while using 25% fewer output tokens than `max` (`QUALITY-V5.md` §2.3, **[-1 only]**) — but that is a single secondary claim against 2.755× per-turn latency, and Set 1 does not carry the seat regardless.*

#### 8. Planning & decomposition

29. **Break a feature request into an ordered task list with dependencies and per-task acceptance checks** — one hard ordering step plus wide-and-shallow enumeration, with a human reading the plan before anyone builds against it. *Not `deep`: that review gate is worth more than +3 index points; in Set 2 the seat does not exist and the only step up is `exhaustive` at 2.755× latency and 2.610× cost (§5.4), which a reviewed plan cannot justify.*
30. **Turn a two-page brief into an implementation plan naming every file that must change** — coverage-scored planning over a fixed repository, where completeness is exactly what the higher rungs' measured recall trade damages. *Not `light`: `low` "scopes its work to what was asked" and returns the obvious files; the plan's value is the non-obvious ones.*
31. **Sequence a schema change into backwards-compatible steps that can each ship alone** — every step's shippability is locally checkable, which is §5.1's condition for staying at this rung. *Not `exhaustive`: *executing* the sequence unattended is its shape; designing it, with each step reviewed before it ships, is this one's — and Set 1 has no such seat to reach for anyway.*
32. **Plan a week of work for three people from a backlog, respecting stated dependencies and capacity** — multi-constraint judgment in one shot, for output the requester edits on sight. *Not `deep`: 34.6 s per turn against 21.6 s, and on TTFAT (19.19 s against 6.04 s) the step fails the proportionality formula outright, for a plan that will be revised regardless.*

#### 9. Adversarial critique & review

*This is the seat's centre of gravity, not `deep`'s and emphatically not `exhaustive`'s: on
review-shaped work more effort measurably reduces recall, and recall is what searching-for-issues work
is scored on.*

33. **Review a 600-line pull request and report every correctness issue, including the low-confidence ones** — the CodeRabbit study ran three Opus 5 configurations across ~100 error patterns from real OSS PRs, three runs each, and the junior/default (`medium`) configuration **caught the most issues** counting all comment types; the `xhigh` arm recorded recall 55.2% against a 61.1% baseline and full-stream precision 28.6% against 32.8% (`QUALITY-V5.md` §1.6). Recall is what this task is scored on. *Not `exhaustive`: that study's own verdict is "a precision specialist, which pairs well with a recall model" — explicitly not recommended "as the only reviewer or as the primary safety net on high-risk changes."*
34. **Red-team a security design document for missing threat cases** — exhaustive enumeration under an adversarial lens: many independent findings, no compounding, the shape §5.3 names as the one where more effort measurably makes results worse. *Not `deep`: neither generation measured the `medium`-versus-`high` seam cleanly (§8, Probe 4), the v5 measurements that do exist put the peak here, and Anthropic states Opus 5 does code review and bug-finding while "staying accurate at lower effort levels" (`QUALITY-V5.md` §1.6, vendor-primary).*
35. **Check a specification and its implementation against each other and list every divergence** — conformance reading whose only failure mode is a missed divergence. *Not `light`: 47 SMARTNESS finds the loud divergences and stops, and the words "every divergence" are themselves the multi-part instruction §5.1 says `low` under-follows.*
36. **Critique a business proposal for unstated assumptions and name each one** — judgment-dense, coverage-scored, single-pass and non-code; worth noting that **at most two of the AA composite's nine components are coding-specific** (`QUALITY-V5.md` §1.1; this doc §3.3), so SMARTNESS 74 is not a coding-only number. *Not `deep`: 1.77× canonical cost for +5.36% relative quality on a task scored by how many assumptions are named, not by how deeply each is argued.*
37. **Run a fresh-context review of an artefact another seat produced, ruling each of its claims supported or unsupported** — an open search over someone else's output, which is this rung's shape rather than the deepest one's. Instrument it rather than trusting the rung: track **cost per accepted output per seat**, and audit the seat definition for carried-over verification instructions, which Anthropic says to remove because they cause over-verification on Opus 5 (`QUALITY-V5.md` §1.10; this doc §8). *Not `exhaustive`: ~92 nitpicks against ~23 is what the consumer of a review experiences as noise — and in Set 2 it is the only seat above this one, which is a reason to keep review here rather than to climb.*
38. **Enumerate every assumption a protocol's security argument depends on** — the enumerating half belongs here; *constructing* a counterexample against the argument is one deep search and belongs a rung or two up. *Not `deep`: §5.1 is explicit — reach for `balanced` when the work is review-shaped or wide-and-shallow. Carry the caveat with it: Anthropic frames the measured recall drop as "likely a harness effect, not a capability regression" (`QUALITY-V5.md` §1.10), so this is a routing default, not a capability claim.*

#### 10. Writing & documentation *[shape]*

39. **Write a library README from its source: install, usage, an API table, and two worked examples** *[shape]* — long output over 4–10 dependent sections whose examples are runnable, so the verifier is free. *Not `deep`: no section is individually hard and the examples either run or they do not; 1.602× per turn buys nothing that executing the example does not.*
40. **Document an undocumented module by reading it — every public function, its contract, and its failure modes** *[shape]* — exhaustive enumeration over a fixed surface, scored on coverage. *Not `exhaustive`: the recall trade drops exactly the functions the document exists to cover, and Set 1 does not carry that seat in any case.*
41. **Convert a decision made in a chat thread into an ADR with context, options considered, and consequences** *[shape]* — one hard framing step, then structured writing to a three-part template. *Not `light`: returning the decision without the rejected options is the documented low-effort failure — it scopes to what was asked (`QUALITY-V4X.md` §2.2.5) **[4.x]**.*
42. **Rewrite a 3,000-word internal document for a different audience with every technical fact intact** *[shape]* — long output where a drifted fact propagates silently, but the fact set is fixed and checkable against the source sitting open beside it. *Not `exhaustive`: 2.755× per-turn latency and 2.610× cost for +7.14% relative quality is the passing trade only for chains that run unattended (§6.2); a rewrite against a source document is not one.*

#### 11. Marketing, copywriting & creative *[shape]*

43. **Write a launch announcement in three lengths — 50, 200 and 600 words — consistent on every claim** *[shape]* — three dependent outputs in one dispatch, comfortably inside the band LONG-HORIZON 79 models. *Not `light`: 62 (band 0–62) against 79, plus the multi-part under-following, makes claim consistency across three drafts a coin flip.*
44. **Draft 20 ad variants against a positioning brief, each answering a named objection** *[shape]* — 20 independent items with per-item judgment; the objection mapping is the judgment and the volume is the rest. *Not `minimal`: at 16 SMARTNESS (E, 11–32) the variants come back saying the same thing twenty ways. If the run is non-interactive fan-out, note before budgeting that Batch is 50% off (`QUALITY-V5.md` §2.6) — though whether Claude Code subagent dispatch can reach the Batch API is not established anywhere in the corpus (§5.3).*
45. **Rewrite a landing page's headline, subhead, and three feature blocks to a single new positioning** *[shape]* — five coupled outputs where coherence is the deliverable and a human reads all five before anything ships. *Not `deep`: 1.77× canonical cost and 3.18× TTFAT for copy edited on sight; the human read is the cheap local verifier §5.1 asks for.*
46. **Turn a customer-interview transcript into three positioning statements, each traceable to a quote** *[shape]* — one synthesis step under a traceability constraint that is checkable line by line against the transcript. *Not `minimal`: an untraceable statement reads perfectly and is silently invented, so "a wrong answer is caught by the next stage" — its stated precondition — is false when the next stage is a live website. Set 1 has no floor seat; that dispatch goes to `light` at ~1.47× the unit cost on genuinely mechanical volume (§5.4).*

#### 12. Data & analysis

47. **Clean a 20-column CSV: reconcile inconsistent date formats, dedupe on a fuzzy key, and log every change** — per-row judgment where a wrong merge is invisible downstream, though the change log makes each decision auditable. *Not `minimal`: fuzzy dedupe is judgment, not transcription, and the modelled 20-step survival gap is 38 against 79 before the row count is even considered.*
48. **Analyse a month of metrics, explain the two anomalies, and rule out the obvious alternative causes** — hypothesis-and-elimination in the 4–10 band, with the data itself as the check at each step. *Not `light`: the instruction has an explicit second half — rule out — and `low` scopes to what was asked, returning the anomalies unruled.*
49. **Build a spreadsheet model from stated assumptions with every formula traceable to one of them** — dependent construction that is checkable cell by cell. *Not `deep`: this is §5.1's boundary run in the operator's favour — every step has a cheap local verifier, so the 1.602× per-turn step buys confirmation rather than correctness.*
50. **Profile a warehouse query workload and list every table missing an index its predicates need** — enumeration across a wide catalogue, scored on how many real misses are found, at 21.6 s per turn and COST-TM 16. *Not `exhaustive`: 55.2% recall against a 61.1% baseline on the one v5 study that measured this shape — and the single case where doctrine sends adversarial work up the ladder is one deep construction, which a catalogue sweep is not.*

---

### `deep` — Opus 5 · high

**SPEED / SMARTNESS / COST / COST-TM / LONG-HORIZON: 65 / 89 / 33 / 26 / 89 (28–89)**

Hard single steps with no cheap verifier, and long chains held under a caller gate. A **core** seat:
Test 4 leaves it standing on its own — beaten by `balanced` on three columns, but its SMARTNESS lead of
**+15.8** clears the 10-point separation threshold with 5.8 points of margin (§6.4). Present in
**Set 1** and **Set 3**; absent from **Set 2**, where hard-but-short single-shot work goes to `balanced`
three index points short, and, if the step is genuinely irreducible, to `exhaustive` at 2.755×
per-turn latency and 2.610× canonical cost (§5.4).

**It plays two different roles, and the entries below say which.** In **Set 1** it is the ceiling: it
absorbs the long-chain work `exhaustive` would have taken, decomposed into caller-gated segments —
which §5.3 calls not a consolation prize but the other way of buying the same reliability. In **Set 3**
it is the only Opus seat and absorbs *everything* that is not turn-matched mechanical volume,
including short judgment work it structurally overpays for: **34.6 s per turn instead of `light`'s
18.9 s, and $1,973.77 of suite cost instead of $556.06** (§3.1, §4). §5.4 states the consequence
without softening it — in Set 3 short judgment work has no cheap home, and that is the set's price. In
both sets this seat is the **top of the lineup**, so every *Not `exhaustive`* clause below is a
counterfactual about a rung neither set contains.

**The rung with the most prior-generation support and the least current-generation support — stated
plainly, because it is what makes this seat contested.** It is Anthropic's own **default** effort for
Opus 5 (`SPEED-V5.md` §1.2), the vendor's guidance is *"start at the default, high, and adjust in either
direction based on your evals"* (`QUALITY-V5.md` §2.3), and `QUALITY-V5.md` §1.2 calls `high` **the
inflection** — below it effort is cheap quality, above it a point costs roughly 3.3× more. The **4.x
corpus names it the measured peak on eight instruments, five of them against `max`**
(`QUALITY-V4X.md` §1.2–§1.3): MCP-Atlas 62.7% against 59.5%; ARC-AGI-2 on Opus 4.6 69.2% against 68.8%;
Deep Research Bench on Opus 4.6 **+1.9**; Vending-Bench on Opus 4.8; an n=1 design prompt scoring
72/82/92 across low/medium/high; Deep Research Bench on Sonnet 4.6 **+4.5**; ARC-AGI-2 on Sonnet 4.6
60.42% against 58.3%; OpenRCA 27.9% against 26.4%. **And no v5 task-level instrument selects it.**
FrontierCode v1.1 and CodeRabbit put Opus 5's peak at `medium`, Frontier-Bench at `xhigh`
(`QUALITY-V5.md` §1.2, §1.6) — the v5 instruments *bracket* this rung without ever choosing it, and
CodeRabbit tested a `high` configuration directly and still found the `medium` one caught the most
issues. **Set 2 declines this rung for exactly that reason**, and Sets 1 and 3 take the other side of
the same bet (§4). Probe 4 (§8) — run review-shaped work at `balanced` and here and count issues
**found**, not issues reported — is the cheapest way to settle it on your own workload.

**The roster's most metric-sensitive seat, which decides what belongs here.** On per-turn latency at an
800-token answer the step up from `balanced` **passes** the proportionality formula with a 1.67× margin
(1.602×, requires 3.20%, delivers 5.36%). Measured on **time-to-first-answer-token** the same step is
**3.18× and FAILS** (requires 6.36%, delivers 5.36%) — so **for short-output dispatch this seat may be
buying nothing** (§6.2, §5.1). Every item below is therefore either genuinely hard with no local
verifier, or long-output, or a chain long enough that LONG-HORIZON carries it; item **9** names the
mis-route explicitly.

**Where the reasoning is task shape rather than measurement.** Three of the twelve domains below have
no domain-separable per-effort measurement anywhere in the corpus — **browser use, writing, and
marketing/copywriting** (§9 item 12). Their items reason openly from task shape and are marked
*[shape]*. The browser-use rows in `QUALITY-V5.md` §2.5 are additionally disqualified as a comparator
(Opus 5's 70.6% is OSWorld 2.0, Sonnet 5's 81.2% is OSWorld-Verified — different harnesses) and support
no seat claim in either direction.

**Two numbers the columns do not carry.** LONG-HORIZON 89 is **modelled** (failure 0.6% per step,
`0.994²⁰ = 0.8866`) and this seat carries the document's **single most consequential estimate** — Opus
5 `high` is placed at the 4.x anchor's `xhigh` reliability on one rung of generational transfer (§3.5);
with no transfer granted the cell reads **28**, not 89. Use its ordering, not its absolute value. And
SPEED 65 is **P50 with no published P95**: the corpus's one tail measurement is **2.4×**, and §5.3 says
to budget it **at `high` and above** (`SPEED-V5.md` §1.4, §1.6) **[4.x]** — 34.6 s per turn is a planning
figure, not a worst case, and this seat is where that begins to bite.

#### 1. Coding & software engineering

1. **Design and implement a concurrency-safe rate limiter — token-bucket refill, clock-skew handling, and a stated invariant per public method** — one hard step with no local verifier: a subtly wrong invariant passes every test that exists, which is §5.1's stated condition for reaching this rung. The step from `balanced` costs **$286 per marginal index point**, the last rung under that figure before it rises to $936 (`QUALITY-V5.md` §1.2; this doc §3.3). *Not `balanced`: 1.602× per-turn latency and 1.77× canonical COST ($1,973.77 against $1,114.96) buy the discrimination between a real invariant and a tautological one — and if a property test can be written that would fail on the wrong invariant, §5.1 sends the whole task back down a rung.*
2. **Implement an auth middleware and wire it into 12 existing route modules — token parse, refresh path, error mapping, per-route opt-outs** — one design decision followed by a dozen dependent edits, so both columns carry weight: SMARTNESS 89 for the design and LONG-HORIZON 89 (modelled failure **0.6% per step against `balanced`'s 1.2%**, §3.5) for the tail routes nobody reads. *Not `exhaustive`: neither set containing this seat offers it, and the step fails proportionality outright anyway — 1.720× per turn, requires 3.44%, delivers 1.70% (§6.2). In Set 1 a chain longer than this one decomposes into caller-gated segments here, which §5.3 calls the other way of buying the same reliability.*
3. **Derive the operator-precedence and associativity rules for an expression language from an ambiguous informal grammar, then implement the parser to match** — the derivation is the deliverable and it is wrong-or-right rather than better-or-worse; index **59 against 56** is precisely the single-step correctness margin this rung exists for. *Not `light`: at low effort the model scopes work to what was asked and follows the system prompt less thoroughly (`QUALITY-V4X.md` §2.2.5) **[4.x]**, which returns a parser and drops the derivation — and Set 3 carries no `light`, so there the question never arises and the work simply lands here (§5.3).*
4. **Reconcile a three-way merge conflict in a state machine where both branches restructured the transition table** — one hard reasoning step with no horizon component at all, which is the shape that makes this a ceiling rather than an intermediate rung: in Set 1 and Set 3 alike there is nothing above it to escalate to. *Not `balanced`: FrontierCode v1.1 puts Opus 5's coding peak at `medium` — 53.4% main set, 63.6% extended, with `high` showing "diminishing or slightly negative returns for Opus 5 on coding tasks" (`QUALITY-V5.md` §1.6) — so route plain code-writing down and reach here when the task is reconciling two intents, which is not what that benchmark measures.*
5. **Add a new backend behind an existing plugin interface — implement the contract, register it, update the factory, and reconcile the config schema with its validation** — four coordinated surfaces where the schema reconciliation opens sub-steps, pushing the chain past the 4–10 step band `balanced` is tuned for. *Not `balanced`: 79 against 89 is the modelled difference between a config key that validates and one that silently accepts the old shape; carry the caveat with the number, since the placement estimate behind both is the document's widest band (28–89 here, §9 item 4) — the ordering is solid, the gap is approximate.*

#### 2. Debugging & diagnosis

6. **Diagnose a race condition that only reproduces under load, from a heap dump plus three interleaved log streams** — hypothesis formation over contradictory evidence with no oracle available: nothing in this task can be settled by running something, which is §5.1's boundary against `balanced` stated exactly. *Not `balanced`: three index points is the gap between naming the true interleaving and naming a plausible one, and a wrong root cause propagates silently into the fix — the wide-and-shallow argument that normally sends diagnosis down a rung does not apply when the deliverable is one deep answer rather than coverage.*
7. **Bisect a performance regression across 40 builds where each result must be interpreted rather than read off a pass/fail** — 40 sequential judgments each conditioned on the last, and the deciding column is LONG-HORIZON 89 on the corpus's cleanest operating rule: **effort's value scales with how many sequential steps must all succeed, not with how hard any single step is** (`QUALITY-V5.md` §1.7). *Not `exhaustive`: it is in no set that contains this seat, and the caller-gated decomposition §5.3 prescribes fits a bisect better than a bigger rung would — checkpoint the good/bad boundary every ten builds and the chain never has to hold across all 40.*
8. **Explain why a distributed transaction leaves orphaned rows in exactly one of eight shards, given the schema, the retry policy and a partial trace** — a single causal chain across systems, and the alternative outcome is a confident partial answer that reads like a finding. *Not `light`: index 51 against 59 at the model's minimum deliberation, and its 3.30 s TTFAT against 19.19 s is the wrong economy when the output is a root cause a fix will be built on. In Set 3 that seat does not exist and this lands here regardless (§5.3).*
9. **Reconstruct the full failure mechanism behind a flaky integration test from six weeks of CI logs, and write it up with the evidence for each link in the chain** — long-output and unverifiable: no rerun confirms a mechanism, only a fix does. **This is also the entry that names the mis-route.** Because the dispatch is long-output, the proportionality formula runs on per-turn latency and passes (1.602×, requires 3.20%, delivers 5.36%). Ask the same question as a **one-line verdict on which subsystem is at fault** and the identical step is measured on **TTFAT at 3.18× and FAILS** (requires 6.36%, §6.2) — short-output judgment is where this seat buys nothing. *Not `balanced`: for the write-up, 1.77× canonical cost is proportionate; for the one-line verdict, `balanced` at 6.04 s TTFAT returns the same answer, and in Set 3 — which has no `balanced` — that dispatch is the structural overpayment §4 accepts by design.*

#### 3. Testing & QA

10. **Choose the invariants for a property-based test suite over a serialisation layer, then write the generators and the shrinking strategy** — a vacuous property passes forever and no downstream stage ever surfaces it, so there is no verifier anywhere in the task. *Not `minimal`: Set 3's only boundary is one binary question — is this turn-matched mechanical volume? — and this plainly is not; the step is **+73 SMARTNESS for 2.370× per-turn latency and 2.991× canonical cost**, which passes proportionality at +31.11% relative quality against 4.74% required (§6.2). Set 1 carries no `minimal` and the question does not arise there at all.*
11. **Write integration tests for a payment flow spanning cart, tax, gateway callback and refund, with fixtures for every intermediate state** — roughly fifteen sequential setup-then-assert steps under the cheapest gate that exists, since the suite runs; the horizon column drives and depth follows. *Not `exhaustive`: §5.1 reserves that rung for chains that run **unattended to completion**, and a suite that goes red is the opposite of unattended; the +5 LONG-HORIZON points would cost 1.720× per turn for +1.70% relative quality, the roster's only outright proportionality failure (§6.2).*
12. **Derive the bucketing rule itself — read 40 representative CI failures and define flake / real regression / environment so the boundaries are decidable, defending each boundary** — rule *construction* is one hard step with nothing to check it against; applying the finished rule to 300 cases is a different shape entirely. *Not `balanced`: the application half is wide-and-shallow, where both v5 measurements peak at `medium` (`QUALITY-V5.md` §1.6) and §5.1 sends the work down — split the dispatch rather than picking one seat for both halves. In Set 3, where `balanced` is absent, the application half goes to `minimal` only if the finished rule is mechanical enough to read off (§5.3).*
13. **Build a deterministic reproduction harness for a nondeterministic failure — seed control, clock injection, scheduler hooks — so a known-bad case fails on demand** — inventing a repro is the archetypal no-cheap-test step: if a test existed, there would be no task. *Not `light`: three injection surfaces plus a proof that it reproduces is multi-part by construction, and low effort's documented narrow scoping (`QUALITY-V4X.md` §2.2.5) **[4.x]** returns the seed control and stops there.*

#### 4. File editing & refactoring

14. **Rename a domain concept across 40 files where some occurrences are the same word used in an unrelated sense** — the judgment is per occurrence, a wrong edit still compiles, and SMARTNESS 89 makes the discrimination while LONG-HORIZON 89 keeps it as sharp at file 40 as at file 4. *Not `minimal`: hand it a list of the occurrences to change and it is exactly its work at **4.11× on COST-TM** less ($378.6 against $1,556, §6.2); ask it to judge which occurrences qualify and its stated safety condition — "a wrong answer is caught by the next stage" (§5.1) — is simply false, because the code still builds.*
15. **Extract a 900-line god class into four collaborators, moving methods and rewriting every call site in one pass** — one decomposition judgment plus a long dependent edit chain; the compiler gates every edit and gates the seam choice not at all. *Not `balanced`: the cheap-verifier argument points down a rung and §5.1's rule keys on the **hard step**, which here has no test — and a half-extracted class is worse than the original, which is what 79 against 89 prices across roughly 25 dependent edits.*
16. **Apply a reviewer's 30 line-level comments across a large diff, deciding per comment whether to accept, adapt, or push back with a stated reason** — 30 judgments in sequence where the push-back half is the entire value, and the output is long, so the per-turn denominator is the right one and the step passes with a 1.67× margin (§6.2). *Not `light`: scoping to exactly what was asked reliably returns 30 accepts and no reasons **[4.x]** — its $556.06 suite cost against $1,973.77 is the cheapest priced cell on the grid right up to the moment a reviewer's own wrong comment gets applied verbatim.*
17. **Convert a codebase from callbacks to async/await where several call sites have subtly different error-propagation semantics** — mechanical in appearance, per-site judgment in fact, and the failure mode is a swallowed error that appears in no test. *Not `exhaustive`: absent from both sets this seat belongs to, and §5.3's caller-gated segmentation is natural here — convert one module per segment and the chain reliability the 1.474× canonical-cost step would have bought is bought by the gate instead.*

#### 5. Terminal, shell & DevOps

18. **Write a zero-downtime datastore migration runbook and its scripts — expand, backfill, contract, with a verified rollback at each phase** — long output, strictly ordered, and read by a human before it ever executes, which is what makes this the right ceiling rather than an argument for the rung above. *Not `exhaustive`: the pre-execution review is precisely the gate §5.1 says that seat exists for the absence of; 1.720× per turn and 1.474× canonical COST for +1.70% relative quality is the one step on the grid that fails proportionality outright (§6.2), and no set containing this seat offers it in any case.*
19. **Debug a multi-stage Docker build where a wheel rebuilds every run, from layer-cache behaviour alone, then restructure the stages** — one inference about caching semantics whose wrong answer costs another full build cycle, so per-turn model latency is not the quantity to optimise. *Not `balanced`: a build-read-fix loop is normally its case at 6.04 s TTFAT against 19.19 s (§5.1) and stops being so when the loop's wall clock is the build — and budget the tail before deciding either way, since SPEED is P50 with no published P95 and the corpus's one tail measurement is **2.4×**, which §5.3 says to apply at `high` and above (`SPEED-V5.md` §1.4, §1.6) **[4.x]**.*
20. **Convert a hand-rolled deploy script into a Terraform module with variables, outputs and a state-import plan for resources that are already live** — the import plan reasons about production state that cannot be cheaply dry-run, with an asymmetric loss on the wrong side. *Not `minimal`: Set 3's boundary is "is this turn-matched mechanical volume", and *running* the finished plan would be while *writing* it is not — T2's ≥3× cost trigger is met on this step (4.11× on COST-TM) and is run explicitly, and **does not fire**, because +31.1% relative quality is not a very minor bump (§6.2).*
21. **Write a shell pipeline that reconciles two 2 GB log exports on a composite key and emits a discrepancy report, with the join semantics argued in the output** — the join is the hard step and its wrongness is invisible in the report; the code itself is short but the argument is long. *Not `balanced`: this is the metric-sensitive boundary running in the operator's favour — the deliverable is an argued write-up rather than a one-line answer, so per-turn latency is the correct denominator (1.602×, 3.20% required, 5.36% delivered) rather than TTFAT, on which the same step fails (§6.2).*

#### 6. Browser & web automation *[shape]*

22. **Reverse-engineer a paginated site's undocumented request flow — token handoff, cursor encoding, retry semantics — from observed traffic, then write the client against it** *[shape]* — protocol inference from evidence with no spec to check against; the reasoning is task shape, since the corpus's two browser scores come from different harnesses and support no seat claim in either direction (`QUALITY-V5.md` §2.5; this doc §5.1). *Not `balanced`: once the protocol is written down, driving it is verifiable per request and belongs a rung down at 1.77× less canonical cost — the inference is the half with no check on it.*
23. **Fill and submit a 40-field regulatory web form from a source document, mapping each field and flagging the ones with no clean source** *[shape]* — 40 sequential judgments ending in a filed record, so LONG-HORIZON 89 rather than depth is the operative column, and the "no clean source" flags are what a weaker rung silently omits. *Not `minimal`: with one source column mapped per field this is its work at 14.6 s per turn; with the mapping to be inferred, Set 3's single boundary falls on this side and the 2.370× latency overpayment is the set's design, not its defect (§5.3).*
24. **Walk a checkout flow across three browsers and produce a per-step behavioural diff with a cause hypothesis for each divergence** *[shape]* — the diff is long and sequential, the hypotheses are the hard part, and page waits dominate wall clock, which neutralises much of the SPEED 65 objection. *Not `exhaustive`: 59.5 s per turn against 34.6 s compounds against already-slow page loads for **+1 index point** (60 against 59, `QUALITY-V5.md` §1.2), and a caller gate after each browser is §5.3's substitute — free here, since the run naturally breaks into three.*
25. **Drive an 18-step vendor-portal workflow where a mis-click yields a plausible-looking empty result rather than an error** *[shape]* — a silent failure mode at the end of a chain, which is exactly what the modelled 0.6%-per-step failure rate against `balanced`'s 1.2% prices (§3.5). *Not `balanced`: reach for it when the portal errors loudly on a wrong step, because a loud failure is a free verifier and §5.1 sends verified work down a rung; reach here only when a wrong result is indistinguishable from a legitimately empty one.*

#### 7. Research & information gathering

26. **Reconcile four conflicting vendor benchmark claims into one defensible position, stating which measurement each side is actually running** — resolving a contradiction rather than summarising both sides, and the specific error to catch is two figures produced by different harnesses — the exact defect §5.1 flags in this corpus's own browser rows. *Not `balanced`: coverage is not the deliverable, so the wide-and-shallow evidence that normally routes review-shaped work down a rung has nothing to apply to; the three index points are spent on one discrimination.*
27. **Trace a regulation's requirement through three amendments and state the current obligation with the chain of changes that produced it** — chained interpretation where every hop constrains the next, delivered as a long written answer. *Not `light`: multi-part interpretive work is precisely where narrow scoping returns the current text and drops the history (`QUALITY-V4X.md` §2.2.5) **[4.x]** — and in Set 1 this seat sits one rung above `balanced`, not two, so if the amendments turn out to be listed rather than inferred the cheaper intermediate is right there.*
28. **Build a technology-selection memo across 12 candidate libraries: gather, normalise to shared criteria, and rank with the reasoning stated per criterion** — long output over a dozen dependent normalisation steps, where an early miscategorisation propagates invisibly into the ranking. *Not `balanced`: a genuine split — the *gathering* half is wide-and-shallow enumeration, which both v5 measurements peak at `medium` (`QUALITY-V5.md` §1.6), while the normalisation half has no verifier. Split the dispatch when the candidate list is large; when it is twelve, running the whole memo here at 1.77× cost is the simpler call.*
29. **Answer a hard technical question that has to be derived from primary documentation rather than found stated in it** — pure single-step difficulty whose alternative outcome is a confident hallucination. Worth stating that this is not a coding claim: **at most two of the AA composite's nine components are coding-specific** (`QUALITY-V5.md` §1.1; this doc §3.3), so index 59 is a general number. *Not `minimal`: the model boundary rather than the effort rung is what buys single-step correctness — the v5 like-for-like gap runs from 8.7 points on Terminal-Bench 2.1 (89.1% against 80.4%) to 16 points on SWE-bench Pro (79.2% against 63.2%) (`QUALITY-V5.md` §2.5), and derivation from primary docs sits at the hard end of that gradient.*
30. **Produce a competitive teardown of one product — pricing tiers, packaging, positioning — with every claim traced to where it is stated** — roughly fifteen collect-and-verify steps under a human who will read the result, which is the band this seat holds without needing a caller gate. *Not `exhaustive`: this seat is the ceiling in both sets that contain it, so that escalation does not exist — and the one measured warrant in the corpus for going above `high` on research is deep research at **`max`** (DRACO, 100 tasks, peak 80.4%, `QUALITY-V4X.md` Table A), the single named exception to a doctrine that otherwise defaults against `max` entirely (§5.3). A teardown is not that shape.*

#### 8. Planning & decomposition

31. **Decompose a quarter-scale migration into a dependency-ordered work breakdown with explicit gates between phases** — one hard ordering problem delivered as long output, where a wrong dependency edge is inherited by every downstream estimate and is never surfaced by reviewing the tasks individually. *Not `balanced`: 1.602× per turn and 1.77× cost against a plan that governs a quarter of engineering time is a trivial trade — and in Set 2, where this seat is absent, exactly this work lands on `balanced` three index points short, which §5.4 states rather than papers over.*
32. **Turn a vague feature request into a specification: enumerate the states, name the edge cases nobody asked about, and define acceptance criteria per case** — the unasked-for edge cases are the deliverable, and there is no test for one that is missing. *Not `light`: four instructions in a trench coat, and low effort's narrow scoping returns three of them well **[4.x]** — in Set 3 there is no `light` at all, and §5.4 names the consequence directly: short judgment work there has no cheap home, which is that set's stated price.*
33. **Sequence a 20-step incident-response playbook where each step's precondition is the previous step's verified outcome** — the individual steps are easy and the ordering integrity is the whole artefact; `QUALITY-V5.md` §1.7 in its purest form, since effort pays for how many steps must all hold rather than for the hardness of any one. *Not `exhaustive`: 20 steps is exactly the chain length the LONG-HORIZON model is fitted at (`p²⁰`, §3.5), and the playbook is rehearsed before it is ever used — the rehearsal is the gate, so 1.386× on COST-TM would buy reliability that already exists.*
34. **Cost and schedule three implementation options against one set of constraints and recommend one, with the trade-off stated** — the recommendation rather than the description is the deliverable, and a weaker rung describes. *Not `balanced`: this is the boundary **Probe 4** exists to settle on your own work — run the same comparison at both rungs and count decisions actually made rather than options listed (§8) — because the published measurements disagree, four v5 benchmarks putting the peak at `medium`/`medium`/`xhigh`/`max` against the 4.x corpus's eight instruments at `high` (§5.3).*

#### 9. Adversarial critique & review

35. **Read a 300-line security-sensitive diff for the one exploitable interaction between two changes that are each individually correct** — a pairwise-composition search rather than an enumeration, so the recall trade that sends review-shaped work down a rung has nothing to bite on. *Not `balanced`: for "find everything questionable in this diff" it is the correct and better-evidenced seat — CodeRabbit's `medium` configuration **caught the most issues** of the three Opus 5 configurations tested, `high` among them (`QUALITY-V5.md` §1.6). Route here only when the ask names one deep interaction instead of coverage.*
36. **Verify that a threat model covers every trust boundary in an architecture — including the boundaries the diagram does not draw** — conformance against a fixed enumerable list rather than open critique, with the implicit boundaries as the actual value: depth applied to a bounded surface. *Not `exhaustive`: the one v5 primary study measured that rung trading recall (**55.2% against a 61.1% baseline**) for actionable-comment precision (39.3% against 35.2%) and producing **~92 nitpicks against ~23** (`QUALITY-V5.md` §1.6) — on a coverage deliverable recall *is* the product, and neither set here offers the rung regardless.*
37. **Write the strongest available case against a decision the team has already made, with the evidence behind each objection** — construction rather than search, and long output; a steelman that collapses is the failure mode and nothing checks it. *Not `balanced`: enumerating objections peaks a rung down (`QUALITY-V5.md` §1.6) — this asks for *one* objection made unanswerable, the opposite shape, so the three index points buy argumentative depth rather than count.*
38. **Adjudicate a two-engineer disagreement about a concurrency invariant by reconstructing both arguments from the code and issuing a ruling with the reasoning** — one ruling, no list, no coverage dimension, and the failure mode is a both-sides summary. *Not `balanced`: §5.1 routes review-shaped work down a rung on the wide-and-shallow evidence, and this is the named exception — a bounded dispute with a ground truth sitting in the code, where the recall penalty has nothing to apply to and depth is the entire deliverable.*

#### 10. Writing & documentation *[shape]*

39. **Write API reference documentation for 25 endpoints from source — parameters, error taxonomy, and one worked example each** *[shape]* — long output over a uniform chain where the standard set at endpoint 1 must still hold at endpoint 25; no per-effort writing measurement exists anywhere in the corpus (§9 item 12), so this reasons from shape. *Not `minimal`: Set 3's boundary is mechanical-or-not, and per-endpoint interpretation of error semantics puts this on the judgment side at 2.370× per-turn latency by design; in Set 1 there is no `minimal` and turn-matched fan-out would go to `light` instead (§5.3).*
40. **Write an architecture decision record for a contested choice — context, options, decision, consequences, and the arguments against** *[shape]* — five named sections whose value concentrates in the last, and "arguments against" is a construction task rather than a summary. *Not `light`: five sections is multi-part and narrow scoping returns four good ones **[4.x]** — and the one v5 knowledge-work signal points *up* the ladder rather than down (GDPval-AA v2, the `xhigh` configuration reportedly beating every other model on 25% fewer output tokens than `max`, `QUALITY-V5.md` §2.3 **[-1 only]**), which is §5.3's stated split: coding evidence points down, knowledge-work evidence points up.*
41. **Rewrite a 40-page internal manual for a different audience, keeping every technical claim intact while changing register throughout** *[shape]* — long output with a silent failure mode, since a claim subtly altered in the rewrite reads perfectly well. *Not `exhaustive`: the manual is proofread before publication, which is the gate that makes LONG-HORIZON 89 sufficient — and the step above is 1.720× per turn and 1.474× canonical COST for +1.70% relative quality, the roster's only outright proportionality failure (§6.2), offered by no set that contains this seat.*
42. **Write a migration guide that walks a reader from v1 to v3 with the breaking changes in the order they must actually be handled** *[shape]* — the ordering is a hard reasoning step and the guide is a long dependent chain; a wrong order reads fine and fails on execution. *Not `balanced`: it is the right seat the moment the breaking changes are already ordered in a changelog, because then every section has its verifier and §5.1 routes down at 1.77× less cost; reach here when the order has to be derived from the code.*

#### 11. Marketing, copywriting & creative *[shape]*

43. **Produce a launch narrative — positioning statement, three-message hierarchy, objection handling, and proof points that trace to real capabilities** *[shape]* — four interdependent parts where a weak positioning line propagates into every downstream asset; the reasoning is task shape, since no per-effort marketing measurement exists in the corpus (§9 item 12). *Not `light`: narrow scoping returns the positioning and a stub for objection handling **[4.x]**, and Set 3 has no `light` at all — there every non-mechanical dispatch lands here, overpaying on latency by design (§5.3).*
44. **Write a 3,000-word thought-leadership piece with a real argument and a counterargument that does not collapse** *[shape]* — long output where the thesis has to survive to the last paragraph, and the counterargument is one hard construction. *Not `balanced`: at this length the per-turn denominator is the right one and the step passes with a 1.67× margin (§6.2); ask for a 200-word version of the same argument and the identical step is measured on TTFAT at **3.18×** and fails (§6.2) — the short piece belongs a rung down.*
45. **Diagnose why a landing page under-converts, then write the replacement with the diagnosis stated** *[shape]* — the rewrite inherits the diagnosis wholesale, so one judgment governs the entire deliverable and no cheap test exists short of running traffic. *Not `balanced`: with an A/B result already in hand the diagnosis is verified externally and the work drops a rung — §5.1's boundary is verifiability, not difficulty. Without one, generic copy advice is the failure mode the three index points buy against.*
46. **Adapt one approved campaign concept into 12 channel variants that stay recognisably the same idea under each channel's constraints** *[shape]* — 12 sequential outputs that must all trace to one concept, where drift is silent and cumulative: the LONG-HORIZON 89 case rather than the SMARTNESS one. *Not `minimal`: if the variants are a character-limit trim of settled copy, that is turn-matched mechanical volume and Set 3's boundary sends it there at 4.11× on COST-TM less (§6.2); once each adaptation is judged, its **estimated** 16 SMARTNESS (range 11–32, the least-evidenced cell on the roster, §9 item 1) is the wrong place for a judgment at any price.*

#### 12. Data & analysis

47. **Define a cohort-retention analysis from raw event data — cohort rule, late-arriving-event handling, curve construction — and state what the numbers do and do not support** — the definitional choices are the hard part and a wrong one propagates into every chart while looking exactly as plausible. *Not `minimal`: computing the curves once the rule is fixed is mechanical, and Set 3's single boundary is precisely that split — the rule itself is +73 SMARTNESS, which passes proportionality at +31.11% relative quality against 2.370× per-turn latency and 4.74% required (§6.2).*
48. **Reconcile three overlapping datasets into one table: resolve key collisions, decide precedence per field, and document every rule applied** — roughly twenty dependent decisions each conditioning the next, with the rule documentation as long output. *Not `exhaustive`: the gap at 20 steps is 89 against 94 — **11.3% modelled chain failure against 5.8%** (§2.3) — but the reconciled table is inspected before it is used, and neither Set 1 nor Set 3 carries that seat; §5.3's caller-gated segmentation substitutes for it, and a checkpoint per dataset is the natural place to put the gate.*
49. **Interpret an A/B test with a suspicious result: check sample-ratio mismatch, novelty effects and segment confounds, then rule on whether the result is real** — statistical judgment under contradictory evidence with a decision attached to the output. *Not `balanced`: the checklist half is wide-and-shallow and peaks a rung down (`QUALITY-V5.md` §1.6), so dispatch the checks there and the ruling here — and in Set 3, where `balanced` is absent, both halves land here and the checklist half is exactly the overpayment §4 names as that set's price.*
50. **Build a forecast model from a stated set of assumptions and write the sensitivity analysis that identifies which assumption the conclusion actually depends on** — long output where the sensitivity section is the hard step and nothing verifies it short of the future arriving. *Not `light`: its $556.06 suite cost against $1,973.77 makes it the cheapest priced cell on the grid (§3.4) and that is irrelevant when the output is a number people commit budget against; index 51 against 59 at minimum deliberation is the operative gap, and Set 3 offers no such choice — all of it lands here (§5.3).*

---

### `exhaustive` — Opus 5 · xhigh

**SPEED / SMARTNESS / COST / COST-TM / LONG-HORIZON: 44 / 95 / 48 / 36 / 94 (53–94)**

Unattended chains where every sequential step must hold. Present in **Set 2** only; absent from Set 1
and Set 3, where 20+ step chains decompose into caller-gated segments on `deep` (§5.3). It is a
**conditional** seat: Test 4 cuts the cell from the core on two sub-10-point leads (SMARTNESS +5.3,
LONG-HORIZON +5) and Override 2 readmits it on evidence the SMARTNESS column cannot see — the
modelled 20-step chain-failure rate falling **11.3% → 5.8%**, a 1.9× reduction in reruns, for **+1
index point** (60 vs 59, `QUALITY-V5.md` §1.2).

**Two boundaries, both pre-task observable.** Against `balanced` — Set 2's actual router decision —
the step is **2.755× per-turn latency and 2.610× canonical cost for +7.14% relative quality**, which
passes the proportionality formula with a 1.30× margin. Against `deep` the step is **1.720×
per-turn, 1.474× COST, 1.386× COST-TM** and **fails** the formula outright (requires 3.44%, delivers
1.70%); it is not an adjacent step in any set, and the only warrant for taking it is chain survival.
Where an entry below trades off against `deep`, a Set 2 operator reads `balanced` instead and adds
the three-index-point shortfall §5.3 names.

**Never a general "best" seat.** The one v5 primary study measured this rung's arm trading recall
(55.2% against a 61.1% baseline) for precision (39.3%) and producing ~4× the nitpicks
(`QUALITY-V5.md` §1.6). Review-shaped, adversarial-reading and exhaustive-enumeration work belongs at
`balanced` or `deep`. The adversarial-critique items below are therefore *confirmation, execution
and deep construction* shapes — not searches — and each says so.

**Where the reasoning is task shape rather than measurement.** Four of the eleven named domains have
no domain-separable per-effort measurement anywhere in the corpus — **writing, browser use,
marketing, and copywriting/creative** (adjudication §8 item 12). Items in those sections reason from
task shape and are marked *[shape]*; the browser-use rows in `QUALITY-V5.md` §2.5 are additionally
disqualified as a comparator (OSWorld 2.0 against OSWorld-Verified, different harnesses).

**One number the column does not carry.** LONG-HORIZON 94 is **modelled**, band 53–94, anchored on a
4.x, 36-run, single-application observational study its own authors call non-randomised
(`QUALITY-V4X.md` §1.6). Ordering across the band is stable; absolute values are not.

#### 1. Coding & software engineering

1. **Build an OAuth2 service with refresh-token rotation from an API spec — migrations, handlers, middleware, rotation policy, integration tests — in one run with no caller between steps** — ~20 interdependent decisions, which is the shape effort actually pays for: effort's value scales with how many sequential steps must all succeed, not with how hard any single step is (`QUALITY-V5.md` §1.7). LONG-HORIZON 94 against 89 is the modelled 11.3% → 5.8% failure drop. *Not `deep`: the step fails the proportionality formula (1.720× per turn, requires 3.44% relative quality, delivers 1.70%) — buy it only when nobody is present to re-run the failures, because 1.9× fewer reruns is the entire return.*
2. **Port a 40-file service from Express to Fastify — route registration, hooks, error handling, plugin wiring — with the suite green at the end and no human between files** — an early mistranslation propagates through every later file with no gate to catch it, which is what the LONG-HORIZON step 79 → 94 prices. *Not `balanced`: this is Set 2's real boundary — 2.755× per-turn latency and 2.610× canonical cost for +7.14% relative quality; take `balanced` the moment a reviewer sees the diff before it merges.*
3. **Implement a new query-planner stage — cost model, rewrite rules, plan serialisation, explain output — against an existing engine's internal APIs overnight** — Frontier-Bench is the one v5 instrument that puts Opus 5's peak at `xhigh` (`QUALITY-V5.md` §1.2, §1.6), and this is its shape: hard single steps embedded in a long assembly. *Not `deep`: the +1 index point costs $926 per point on the marginal ladder (`QUALITY-V5.md` §1.2) — indefensible on quality alone, and defensible only because ~25 interdependent steps run untended.*
4. **Ship a schema migration end to end: up/down migrations, backfill script, dual-write shim, cutover checklist and rollback path, all mutually consistent** — an error introduced at step 3 is discovered in production, so the deciding score is LONG-HORIZON 94 (53–94), not SMARTNESS. *Not `balanced`: at 79 the chain is past the 4–10 step band the workhorse rung is measured for, and the failure surfaces after the window in which `balanced`'s 2.61× cost saving would have mattered.*
5. **Generate a fully-wired SDK for a 60-endpoint REST API — typed models, pagination, retries, auth, error taxonomy, and usage examples that compile** — cross-endpoint consistency constraints make this a chain rather than a batch, and context grows monotonically across the run. *Not `minimal`: growing context is Override 1's stated void condition — the 2.81× re-send rate makes the floor seat 1.19× dearer on the canonical column, so its only warrant disappears exactly here.*
6. **Implement a spec-conformant parser for a nontrivial grammar with error recovery, against an external conformance suite that is run once at the end** — no intermediate oracle exists, so per-step reliability is the mechanism: the anchor study moved first-try-perfect from 28% to 89% across this rung boundary (`QUALITY-V4X.md` §1.2–§1.3, `QUALITY-V5.md` §1.7) **[4.x]**. *Not `deep`: identical grammar reasoning at 89 SMARTNESS against 95, but the conformance run is the only gate, and a rule wrong at hour one is discovered at hour six.*

#### 2. Debugging & diagnosis

7. **Bisect a heisenbug across 400 commits with a flaky reproducer at each step, then produce the fix and a regression test** — dozens of sequential good/bad judgments where one bad call invalidates everything after it; the LONG-HORIZON 94 case in its purest form. *Not `deep`: at 89 a single mislabelled step silently poisons the remaining walk, and the 1.474× canonical cost premium is trivial against restarting a 400-commit bisect.*
8. **Trace a memory leak through a 12-service request path using heap dumps, allocation traces and log correlation until the retaining reference is named** — deep single-step reasoning at SMARTNESS 95 over an evidence chain nobody is watching. *Not `balanced`: at 74 SMARTNESS it will name a plausible culprit and stop; the chain length is what makes the 79 → 94 horizon step, not the cost, the deciding term.*
9. **Reconstruct a distributed-transaction inconsistency from three services' logs plus clock skew and prove the interleaving that produces it** — the hardest-step score, 95 against `deep`'s 89, is what recovers a non-obvious ordering rather than a plausible one. *Not `deep`: genuinely close — take `deep` at 1.720× less per-turn latency when someone will read the proof before it is acted on, and this seat only when the reconstruction must run to completion untended.*
10. **Chase a CI failure that reproduces only on the runner: instrument, re-run, narrow, re-instrument across many autonomous cycles until root cause** — each cycle's design depends on the previous cycle's evidence, and per-step reliability is what the horizon column encodes. *Not `light`: 62 LONG-HORIZON against 94 loses the earlier hypotheses partway, and its 3.30 s TTFAT advantage is irrelevant when each cycle is dominated by a runner build, not by the model.*

#### 3. Testing & QA

11. **Write an end-to-end suite for a checkout flow — fixtures, seeded data, 30 scenarios, teardown — that comes back green on a clean CI run without a human fixing fixtures between scenarios** — 30 scenarios sharing mutable state is a chain; the deliverable is first-try-perfect, the metric the anchor study measured at 28% → 89% **[4.x]**. *Not `deep`: test quality is comparable at 89 SMARTNESS; what differs is whether the whole suite returns working, and the corpus's one measured attempt to buy that with tooling instead — adding a testing tool — "raised cost by 42 to 68 percent without improving functional score or reliability" (`QUALITY-V5.md` §1.7) **[4.x]**.*
12. **Build a stateful model-based test harness for a concurrent data structure: the model, command generators, shrinking strategy, and the invariants** — invariant design is the hard single step SMARTNESS 95 buys, and the wiring is the long dependent remainder. *Not `balanced`: subtly-wrong invariants pass forever, and at 74 SMARTNESS that is the likely output — the failure is silent, permanent, and cheaper to prevent than the 2.610× cost step is to pay.*
13. **Migrate 300 tests to a new framework — mocks, async idioms, custom matchers — leaving the suite green** — each translated idiom constrains the later ones, so the mechanical-looking shape is a chain. *Not `minimal`: turn-matched mechanical volume is its warrant and this looks like exactly that, but a mistranslated mock produces a test that passes while asserting nothing, and the floor seat's 20-step survival is 38 against 94 here.*

#### 4. File editing & refactoring

14. **Rename a core domain concept across 400 files — types, symbols, imports, config keys, docs and fixture data — with no partial application anywhere** — hundreds of sequential edits where one missed site either breaks the build or, worse, does not; LONG-HORIZON 94 is the whole reason. *Not `minimal`: cheaper per turn-matched unit, but modelled survival is 38 over 20 steps and 15 over 40 (squaring the published 20-step figure) — a partially-applied rename is the silent-propagation case its doctrine routes away.*
15. **Split a 12,000-line module into eight with a clean dependency order, updating every call site and preserving public behaviour** — one hard decomposition judgment at SMARTNESS 95 followed by a long dependent edit chain at 94. *Not `deep`: the decomposition comes out the same at 89; the +5 horizon points are what convert "mostly done, one call site missed" into "no human touched it", and that is the only thing 1.474× more cost buys.*
16. **Thread a context object through every layer of a codebase, changing every function signature on the path** — the individual edits are trivial, which is the trap: length sets the seat, not difficulty (`QUALITY-V5.md` §1.7). *Not `balanced`: its 79 horizon is tuned to the 4–10 step band, and this refactor is un-shippable in a partial state — there is no intermediate commit that compiles.*
17. **Restructure a 200-page documentation tree: new information architecture, moved files, rewritten cross-links, redirects and nav, with zero dead links** — a global consistency constraint that holds only if every step held. *Not `deep`: if a link checker can run as a gate, take `deep` at 1.720× less latency and let the checker catch what 89 misses — reach here only when the tree ships without that gate.*

#### 5. Terminal, shell & DevOps

18. **Author and dry-run a Terraform migration moving 60 resources between state files and modules with no destroy in the plan** — one unrecoverable mistake, so the +5 LONG-HORIZON points are bought against an asymmetric loss rather than a cost ratio. *Not `balanced`: 2.610× canonical cost is real money and it is not the relevant comparison — the relevant comparison is 79 against 94 on a chain whose failure mode is a destroyed production resource.*
19. **Build a CI pipeline from scratch — multi-stage caching, matrix builds, artifact promotion, release tagging — and iterate against real runner failures until green, unattended** — many sequential push-and-observe cycles, each conditioned on the last. *Not `deep`: budget the tail before choosing — SPEED is P50 with no published P95, and the one tail measurement in the corpus is 2.4× (`SPEED-V5.md` §1.4, §1.6) **[4.x]**, so 59.5 s per turn is a planning figure, not a worst case, on both seats.*
20. **Write an idempotent, re-runnable cutover script for a zero-downtime datastore migration with preflight checks, progress checkpoints and abort/rollback branches** — every branch must be right the first time it fires, unattended, at 3 a.m.; this is the archetypal first-try-perfect shape the 28% → 89% anchor measured **[4.x]**. *Not `light`: 62 LONG-HORIZON against 94, and its $556 suite cost against $2,909.91 is the cheapest thing on the roster right up to the moment the abort branch is the one that runs.*
21. **Harden a production host from a baseline audit — firewall, users, sudoers, SSH policy, auditd rules, unattended upgrades — each control verified before the next is applied** — mechanical-looking commands hiding a strict order where an early mistake locks the operator out. *Not `minimal`: the commands are transcription-shaped, which is exactly its warrant, and it is still wrong here — its 16 SMARTNESS cannot tell which ordering is survivable, and a wrong answer does not get caught by the next stage.*

#### 6. Browser & web automation *[shape]*

22. **Drive a 40-step multi-page enterprise workflow — login, several forms, a file upload, an approval, confirmation capture — end to end with nobody watching** *[shape]* — 40 sequential steps each gating the next with no rollback; the reasoning is task shape, since the corpus's two browser scores are from different harnesses and support no seat claim (`QUALITY-V5.md` §2.5). *Not `deep`: at 89 a single mis-clicked step strands the session mid-flow with no operator present to restart it — the 1.720× latency premium buys the restart you do not take.*
23. **Build and run a scraper against a paginated, JS-rendered site with anti-bot interstitials, adapting selectors as the DOM shifts between sections** *[shape]* — adaptation decisions compound and a wrong selector inference yields silently empty rows. *Not `minimal`: uniform pages with given selectors are its shape exactly; the moment selectors must be inferred mid-run, the 16-against-95 SMARTNESS gap turns empty output into output that looks complete.*
24. **Reproduce a customer-reported bug by walking a 25-action UI path, capturing console, network and state at each step, then writing the repro document** *[shape]* — step 20's evidence is worthless if step 6 diverged, so horizon, not depth, selects the seat. *Not `balanced`: take `balanced` when a human is clicking alongside and can see the divergence; note also that fast mode cannot rescue the latency here — it lifts output tokens per second, not thinking time before the answer (`SPEED-V5.md` §1.5.4).*
25. **Audit ~80 competitor pages into one normalised table where each page needs interpretation to fit the schema** *[shape]* — a consistency schema held across 80 captures is a chain, not a batch. *Not `minimal`: if the fields are literal, route there and take the 99 SPEED and the turn-matched saving; reach here only when normalisation is a judgment per page, which is the one thing its warrant explicitly excludes.*

#### 7. Research & information gathering

26. **Produce a fully-cited technical due-diligence report on a vendor — architecture, security posture, licensing, incident history, pricing — from primary sources only** — many dependent search-read-verify cycles where LONG-HORIZON 94 keeps citations attached to the claims they support. *Not `balanced`: at 79 the sourcing discipline drifts on long chains, and a drifted citation is the failure that looks correct on the page — worth 2.610× cost precisely because it is invisible to review.*
27. **Reconstruct the standardisation history of a protocol across ~15 RFCs and their errata, stating exactly which behaviour changed at which revision** — normative reading at SMARTNESS 95 plus a chain that must hold across documents. *Not `deep`: close call — take `deep` at 89 when someone will check the resulting table, and this seat when the table is consumed unread.*
28. **Answer a hard quantitative question by building an evidence chain — every intermediate figure sourced, one broken link invalidating the number** — the per-step reliability mechanism applies directly; this is the shape the roster's ceiling exists for. *Not `minimal`: the arithmetic is easy and the sourcing judgment is not, so its 99 SPEED buys confident unsourced figures — and the 20-step survival gap is 38 against 94.*
29. **Survey a research area across 60 papers and produce a taxonomy with claims mapped to evidence and contradictions flagged** — the taxonomy is one hard construct that later papers must be filed into consistently. *Not `balanced`: a genuine split — the taxonomy's construction wants 95, but the *coverage* half is wide-and-shallow enumeration, where this rung's measured recall was 55.2% against a 61.1% baseline (`QUALITY-V5.md` §1.6); if being exhaustive matters more than being coherent, `balanced` is the right seat.*
30. **Compile a compliance matrix mapping ~40 controls to a product's actual implementation, citing both the regulation and the code path** — 40 paired lookups where a mismatch reads as compliant; unattended chain length sets the seat. *Not `deep`: the +5 horizon points keep control 38 as careful as control 2. Note the roster's ceiling is this rung, not Opus `max`: `max` is cut and routed against by default, with deep research named as the one measured exception (DRACO, Opus 4.8, peak `max` at 80.4%, `QUALITY-V4X.md` Table A) — a matrix build is not that shape.*

#### 8. Planning & decomposition

31. **Decompose a quarter-long platform migration into ~60 dependency-ordered tasks with owners, gates and rollback points** — the plan is one long consistency artefact: SMARTNESS 95 for the ordering, LONG-HORIZON 94 to keep task 55 consistent with task 6. *Not `balanced`: a hidden circular dependency is a wrong answer that propagates into an entire quarter, and 79 against 94 over a 60-item chain is the difference between catching it and inheriting it.*
32. **Turn an ambiguous product brief into a full technical design — interfaces, data model, failure modes, rollout stages, open questions — that ships straight to implementers** — hardest-step reasoning at 95 with every section constraining the others. *Not `deep`: route to `deep` when an architect reviews the design first; that review gate is worth more than the +5.3 SMARTNESS points, and it costs 1.474× less.*
33. **Produce a multi-region failover incident-response runbook: decision tree, per-branch commands, verification checks and comms templates, every branch correct before it is ever exercised** — the rare branches are the ones that matter and they sit at the end of the chain. *Not `balanced`: at 79 the later branches come back thinner than the earlier ones, which is a distribution nobody notices until the rare branch fires.*
34. **Build a capacity and cost model for a rollout — assumptions, formulas, scenarios, sensitivity analysis — internally consistent throughout** — one wrong assumption flows silently into every scenario, and the chain of derived quantities is long. *Not `light`: its 47 SMARTNESS is the model boundary at minimum deliberation and its 62 LONG-HORIZON is a handful of steps; both bind here, and its $556 against $2,909.91 is not the operative comparison when the output is a number people commit budget against.*

#### 9. Adversarial critique & review

35. **Red-team a multi-step business process by actually executing the abuse path across 25+ stages and documenting each successful stage** — an *executed* chain, not a read-through, so the dominant failure is abandonment mid-path, which is the horizon column rather than the recall trade. *Not `deep`: at 89 the run strands partway with nobody present to resume it; the 1.720× latency premium is the cost of the path completing at all.*
36. **Adjudicate a fixed 30-finding critique list — reconstruct each code path and rule it confirmed or false-positive** — confirmation against a closed list, not a search, so the measured recall loss (55.2% against a 61.1% baseline) has nothing to bite on, while SMARTNESS 95 does the per-finding reasoning and 94 keeps ruling 30 as rigorous as ruling 1. *Not `balanced`: for producing the findings, `balanced` wins on recall and is the correct seat; for adjudicating a list already produced, the shape is inverted.*
37. **Audit a 40-file migration for cross-file consistency in one unattended pass** — the failure is a pairwise inconsistency between file 4 and file 37, which only a run that holds its own earlier reading can see; that is LONG-HORIZON 94, not depth. *Not `balanced`: reach for `balanced` when the ask is "find everything questionable in this diff" — open enumeration is where its 74 SMARTNESS at the measured wide-and-shallow peak beats this seat outright.*
38. **Construct counterexamples against a protocol's security argument until one holds or the argument survives** — a deep search rather than a wide one, which is the exception to the never-route-critique rule: the recall penalty applies to enumeration, and this is one long construction. *Not `deep`: the construction depth is the deliverable and 95 against 89 is the whole case; if the ask is instead "list every assumption this argument makes", both this seat and `deep` are wrong and it belongs at `balanced`.*

#### 10. Writing & documentation *[shape]*

39. **Write an 80-page system reference manual from the source tree — every module, config key and error code documented and mutually consistent** *[shape]* — long output with a global consistency constraint, so chapter 9 must still know what chapter 2 promised. *Not `minimal`: output-heavy transcription is its home shape and this is not transcription — the cross-chapter constraint makes it a chain. Set a `max_tokens` budget explicitly: Anthropic recommends starting at 64k at this rung (`QUALITY-V5.md` §2.7), a truncation hazard no score column captures.*
40. **Author an RFC-style specification with normative MUST/SHOULD language, a state machine, and worked examples that agree with the state machine, handed to implementers unreviewed** *[shape]* — the examples must be derived correctly from the spec, which is a long internal-consistency chain on top of hard normative reasoning at 95. *Not `deep`: route to `deep` whenever a reviewer reads the spec before implementers do — that gate is exactly what makes 89 sufficient and 1.474× more cost unnecessary.*
41. **Produce a migration guide covering every breaking change across four major versions, with before/after code that actually runs** *[shape]* — dozens of dependent transformations, each verifiable only by executing it. *Not `balanced`: at 74 SMARTNESS the before/after pairs come back plausible, and plausible-but-wrong is the silent case; 2.755× per-turn latency for +7.14% relative quality is the passing step here.*
42. **Rewrite an entire developer-docs site to a new terminology and voice while keeping every code sample, link and API reference accurate** *[shape]* — an early terminology decision must hold across hundreds of pages, and the shape is interpretive despite looking mechanical. *Not `minimal`: a find-and-replace list would route there at 99 SPEED; the moment the substitution is judged per occurrence, its 16 SMARTNESS and 38 horizon both bind.*

#### 11. Marketing, copywriting & creative *[shape]*

43. **Build a 12-email nurture sequence where each email depends on the previous one's premise, CTA and segment logic, plus the branching rules** *[shape]* — 12 interlocking pieces whose branch assignments propagate silently to a live list. *Not `balanced`: individually strong emails are easy at 74 SMARTNESS; a branch graph coherent end to end is the horizon problem, 79 against 94, and 2.610× cost on twelve emails is small money against a mis-segmented send.*
44. **Write a full-length narrative — novella, screenplay or long-form report — with continuity of character, timeline and setup/payoff across every chapter** *[shape]* — a continuity break in chapter 3 is only visible at chapter 20, which is a chain failure, not a prose-quality failure. *Not `deep`: prose quality is comparable at 89 SMARTNESS and 1.720× less latency; the +5 horizon points are what keep the payoffs matched to the setups, and nothing else.*
45. **Produce a complete brand system — positioning, messaging hierarchy, voice guide, and 40 applied asset copies where every asset traces to the positioning** *[shape]* — one hard construct at the top (95) plus 40 dependent applications whose drift is invisible until it is everywhere. *Not `minimal`: applying an approved voice guide 40 times looks like its shape, and would be if the guide were mechanical; each application here is a judgment, and its warrant is price and latency on turn-matched mechanical volume and nothing else.*
46. **Write a 60-page launch campaign plan — audience, offer architecture, channel mix, creative briefs, budget split and measurement plan — where the numbers agree across sections** *[shape]* — a measurement section that contradicts the channel mix is a silent wrong answer inside a document everyone assumes is coherent. *Not `light`: 47 SMARTNESS at the model boundary plus 62 LONG-HORIZON gives sections that are individually fine and mutually inconsistent, which is the specific failure this seat's 94 addresses.*
47. **Generate 200 ad variants across five audiences and four offers under a global no-duplicate-claim rule and per-audience compliance constraints** *[shape]* — a uniqueness constraint spanning all 200 outputs is a chain, not a batch, which is the only reason the floor seat loses. *Not `minimal`: without the global constraint `minimal` wins outright at 99 SPEED and 6 COST-TM. Note before committing: parallel fan-out multiplies cost linearly and leaves wall clock unchanged, and non-interactive fan-out is the Batch case at 50% off (`QUALITY-V5.md` §2.6) — whether Claude Code subagent dispatch can reach Batch is not established anywhere in the corpus.*

#### 12. Data & analysis

48. **Run a full analysis pipeline on a messy dataset — cleaning decisions, joins, feature construction, model, diagnostics and write-up — where every choice is documented and every downstream number inherits it** — the caveat stated at step 3 must still constrain the conclusion at step 20. *Not `balanced`: 79 is enough for the pipeline to run and not enough for the conclusion to still reflect the early caveat, and this is precisely the case where +7.14% relative quality at 2.755× per-turn latency is the passing trade.*
49. **Reconcile two systems of record with 200k rows and conflicting keys: derive the matching rules, apply them, and account for every unmatched record** — rule derivation is the hard step at SMARTNESS 95, exhaustive accounting is the long one at 94. *Not `minimal`: the row-level work is mechanical and the rules are not — a wrong rule quietly reconciles the wrong things, and "caught by the next stage" (its stated safety condition) is false when the next stage is a reconciled ledger.*
50. **Build a metric definition layer for a warehouse — 50 metrics with lineage, grain and filters that agree across every dashboard consuming them** — 50 interlocking definitions whose inconsistency surfaces months later as disputed numbers. *Not `deep`: definitions 1–20 come out identical at 89 SMARTNESS; the +5 horizon points are what make definitions 40–50 as tight as the first ten, which is the only thing worth 1.386× on COST-TM here.*

---

## 8. What to measure first

Five probes, cheapest first. Each one can change a recommendation above. Check the preconditions in
§5.5 first — those are not probes but one-time configuration checks.

**Probe 1 — does `effort:` in subagent frontmatter actually bind? (minutes)**
*Run:* dispatch the same trivial prompt to two throwaway seats differing solely in `effort: low`
versus `effort: xhigh`, and compare wall-clock.
*Prediction:* on Opus 5 the gap is 3.30 s against 44.11 s to first answer token — far too large to
miss.
*What it changes:* if they come back similar, the pin is not binding and **nothing in this document is
actionable.** This is the single risk that voids all three sets.

**Probe 2 — does `exhaustive` beat `deep` on your chains? (hours)**
*Run:* take a real task with 20+ sequential decision points, run it ten times at `deep` and ten at
`exhaustive`, and score **first-try-perfect completion** — not average quality, which is the metric
that hides the effect.
*What it changes:* this measures the LONG-HORIZON placement estimate directly, the widest band in the
document. If the gap is under ~10 points, drop `exhaustive`: **Set 2 loses a seat**, and Set 1's only
stated shortfall disappears with it.

**Probe 3 — is `minimal` actually cheaper on your bulk work? (hours)**
*Run:* instrument input tokens **and input cache-hit rate** per dispatch on the work you would route
to the floor seat, and measure output-token volume on a representative batch.
*What it changes:* three things at once. If context grows across turns, Override 1 voids and the seat
should not exist in your lineup. If output measures at or below the 14M-equivalent point of the
bracket, `minimal` becomes a **core** seat and Set 1's generating rule would admit it. And on hard
multi-turn work an input cache-hit rate above ~65% makes Sonnet `medium` the cheaper option there too,
reversing §3.4's headline for your workload.

**Probe 4 — where is your wide-and-shallow peak? (hours)**
*Run:* run review-shaped work at `balanced` and at `deep` and count issues **found**, not issues
reported.
*What it changes:* the published measurements disagree — four v5 benchmarks put the Opus peak at
`medium`, `medium`, `xhigh` and `max`, while the 4.x corpus points at `high` — and neither generation
measured the `medium`-versus-`high` seam cleanly. A clear answer moves the `balanced` ↔ `deep`
boundary, which is the most-used boundary in the default set.

**Probe 5 — does effort buy anything at all on your workload? (days)**
*Run:* pick 20–50 representative tasks per seat and run each at `low`/`medium`/`high`
(`QUALITY-V4X.md` §2.4).
*What it changes:* one generation back, effort bought **nothing** for an entire flagship on a real
benchmark — Opus 4.5 on Deep Research Bench, `low` 54.9% → `high` 54.8% — and `QUALITY-V4X.md` §1.2
names effort-responsiveness itself as a *model property that changed between generations*. If your
workload behaves that way, the whole ladder collapses toward its cheapest rung.

**Two things to instrument rather than benchmark.** Track **cost per accepted output per seat**, not
index points. And audit existing agent definitions for carried-over verification instructions
("include a final verification step", "use a subagent to verify") — Anthropic explicitly says to
remove them because they cause over-verification on Opus 5 (`QUALITY-V5.md` §1.10).

---

## 9. What this analysis does not support

Carried forward honestly. Each of these survives every correction made in the adversarial round.

1. **One of five seats sits on an interpolated quality estimate.** `minimal`'s index (~45, range
   44–48) is interpolated across a span the source itself calls back-loaded, with a stated bias
   ("possibly 1–2 points optimistic") and stated confidence of medium-low. The other four seats are
   Opus 5, measured at every rung. Its **cost** estimate is better founded than its **quality**
   estimate.

2. **Two of five seats are not derivable from the score table.** `minimal` and `exhaustive` are
   seated by written override, against the instruction to base the recommendation on the scores. Both
   overrides name a specific operator-observable property (budget share; unattended chain length), and
   both conditional seats are absent from the recommended default set — but **40% of the roster is a
   judgment the columns do not produce.**

3. **`minimal`'s core-versus-conditional status is not robust.** Its COST-TM lead is 1.47× at the
   bracket midpoint against a 1.5× threshold, 1.53× at the bracket floor and 1.67× on a fully matched
   workload. The band rule resolves it deliberately and three independent reasons back the ruling, but
   an operator who measures ≤14M output on their own bulk work has a **core** seat and no override.

4. **LONG-HORIZON is modelled, not measured, and its band is enormous.** Per-step reliabilities are
   estimates anchored on a **4.x**, 36-run, single-application, observational study whose own authors
   say it is not randomised. The no-generational-transfer reading moves the Opus column from
   62/79/89/94 to 0/7/28/53. Ordering and shape are stable across the band; absolute values are not.
   **This column changes no cut** — it earns its place by making `exhaustive`'s case legible, not by
   reordering anything.

5. **LONG-HORIZON's Sonnet rows rest on n=8.** With the step-count double-count removed, the column
   leans directly on Sonnet 4.6 `high`'s measured 38% first-try-perfect — **3 of 8 runs**. The 95%
   interval on that overlaps almost entirely with Opus 4.7 `high`'s 28% (5 of 18). The anchor study
   cannot distinguish the two, so `minimal`'s chain-length boundary should be treated as **ordinal**.

6. **LONG-HORIZON is rank-identical to SMARTNESS across all five seated cells.** Its
   non-monotonicities sit in cut cells and across the model boundary. The column carries genuinely
   different *spacing* and a different *framing*, but a reader looking only at the five seated rows
   will see two columns that order identically.

7. **Three of eleven grid cells have no cost figure of any kind** (Sonnet `low`, `high`, `xhigh`), and
   two of them sit on the user's own Sonnet-versus-Opus seam. They are cut on tests that do not
   require one — which is now true rather than asserted — but the seam is argued without a measured
   Sonnet cost on either side of it.

8. **Single-source quality curve.** One organisation publishes per-effort index scores for v5. SPEED
   is better off (a second harness with 10,000 probes per pair reproduces the ladder shape one
   generation back); quality has no independent v5 replication, and its non-monotonicity evidence
   includes one source whose primary write-up could not be fetched (HTTP 403).

9. **Latency is P50, single-turn, ~10k input, no tool use.** Every ratio here is a lower bound on
   agentic work, understated by turn inflation (measured 6× `low`→`max` on Sonnet, **unmeasured on
   Opus at any rung**) and by a 2.4× tail. Absolutes drift ±10–15%; one cell was recorded at both
   4.62 s and 7.95 s across two retrievals in this folder.

10. **The whole roster is void if `effort:` does not bind.** Documented but never measured on this
    host. Probe it first; nothing else here is actionable until it is closed.

11. **Effort ladders re-base every generation** — Anthropic says so twice and the corpus measures it.
    A setting carried across a model bump is a carried-over *cost*, not a carried-over quality level.
    **This roster has a shelf life ending at the next model release.**

12. **Four of the eleven named use-case domains have no domain-separable per-effort measurement** —
    writing, browser use, marketing, copywriting/creative. At most two of the AA composite's nine
    components are coding-specific and every component is measured at all five Opus rungs, so the
    composite is not coding-only; but beyond it the corpus holds one per-effort knowledge-work claim
    **[-1 only]**, one per-effort web-research table **[4.x]**, unnumbered browser curves in vendor
    launch material, and one n=1 design-prompt result. Thin, not absent — and the use-case catalogues
    for those four domains reason from task shape, which is labelled inside the catalogue.

---

## 10. Naming

**Adopted scheme (2026-08-04):** `minimal` · `light` · `balanced` · `deep` · `exhaustive`. Bare
adjectives naming how much deliberation the rung spends. This section records what was chosen and
what each property costs; **the deciding rationale is the owner's and is not written down here.**

**What this section originally proposed, and why it did not ship.** The scheme argued for below was
`d1-bulk` · `d2-quick` · `d3-core` · `d4-deep` · `d5-marathon`: a `dN` prefix carrying a **total
order**, plus a suffix naming the workload shape at which the tier fits. Two of its three arguments
survive the change and one is spent by it.

1. **The total order is real, and the adopted IDs give it up.** Nobody can reliably rank "swift"
   against "brisk"; a router reading `d1` through `d5` can. The adopted adjectives recover part of
   this — `minimal` < `light` and `deep` < `exhaustive` read in order — but `light` against
   `balanced` does not rank on the words alone. **Where the ordering is load-bearing, the filenames
   carry it**: the shipped agents are `1-minimal.md` … `5-exhaustive.md`, cheapest first. The tables
   in §2 remain the authority.
2. **Neither scheme assigns a task role, which is the binding constraint.** The genericness
   requirement bans differentiating a seat by **task type** — critic, validator, executor. Workload
   shapes (`bulk`, `marathon`) and deliberation adjectives (`light`, `exhaustive`) both denote
   capability tier instead. Every seat carries use cases in all eleven named domains, and the same
   activity appears at several tiers, differing by difficulty, stakes, ambiguity and horizon (§5.2).
3. **The adopted scheme drops a hazard the shape suffixes carried.** A suffix naming a workload —
   `bulk`, `quick`, `marathon` — is something a router can match a *request* against, which is the
   opposite of dispatch-only-when-named. Deliberation adjectives give a router nothing to match on.

**The alternative that was rejected outright: intern / junior / mid / senior / staff**, the shape the
requesting user first offered. One reason, and it is sourced:

**Authority connotation is a routing hazard.** A router or a human reading "principal" as "most
trusted" will send it adversarial critique — the one shape the evidence keeps *away* from the top
rung, where CodeRabbit measured recall falling to 55.2% against a 61.1% baseline and nitpicks rising
~4× (`QUALITY-V5.md` §1.6). Seniority words encode trust; the roster encodes capability tier, and the
two come apart on exactly this task shape. **The adopted adjectives inherit this protection** —
`exhaustive` names an amount of deliberation, not a rank, so nothing in the word invites "best".

**A second reason previously given here is withdrawn**, and stays withdrawn: "seniority words imply a
job role, which the genericness constraint forbids" is wrong for the reason in point 2 above.

**A third reason previously given here has expired.** It cited a local collision — `senior` already
bound to Opus 5 `xhigh` in the operator's then-current lineup (`QUALITY-V5.md` §1.9). That eight-seat
lineup was retired; the collision no longer exists, and the argument above stands without it.

**One property no scheme here carries, stated so a reader is not misled.** The model boundary sits
between `minimal` and `light`, and it is the largest single step on the board (+31 SMARTNESS, +24
LONG-HORIZON). No name signals it; the tables do.

---

## Appendix A — what the adversarial round challenged, and what changed

The adversarial phase raised **53 findings** (10 major, 23 medium, 20 minor) against the pre-critique
version. On adjudication **52 were accepted in whole or in part and 1 was rejected with reason**;
eight findings the critique itself had rejected were independently re-checked and confirmed as
rejections. **The roster did not move** — the same five (model, effort) pairs in the same three sets —
which is the outcome of the checks rather than the premise going in. What did move:

| Challenge | Change made |
|---|---|
| Set 2's only stated reason to exist ("no instrument names `high` as a peak") was **false** — the 4.x corpus names `high` as the peak on eight instruments | Sentence deleted. Set 2 is re-grounded on a positive rule (buy the rungs the **v5** instruments name as peaks) and the eight-instrument counter-evidence is printed **inside Set 2's own summary** as the reason a reader might choose Set 1 or Set 3 instead |
| Sonnet 5 `low` was cut using two cost figures that exist nowhere in the corpus | Figures deleted; the cut rule is declared to run on printed scores, and the cut is re-derived from published numbers only. The survivor count now genuinely reproduces the roster |
| The ~65% cache-hit condition was attached **with its sign reversed** | Recomputed and relocated: above ~65% Sonnet becomes cheaper on hard work, so the condition qualifies the *headline*, not the seat. The seat's real void condition is context growth |
| LONG-HORIZON's Sonnet rows were labelled "measured", were derived, and **double-charged** step inflation already inside their own calibration | Column rebuilt at N = 20 for every end-to-end-fitted cell. Six Sonnet cells move (`minimal` from 7 to 38); every cut and every seat survives the rebuild |
| "T3 never fires anywhere on this grid" was contradicted by the user's own worked example | Rewritten: **T3 fires exactly once, on the pair he named, and it cuts Sonnet 5 `max`** |
| "Proportionality" was invoked once, never defined, and fired only on the step that needed to fail | Stated as a formula before use and re-run over every step. Consequences: Set 2's contested step **passes**; Opus `max` now fails T1 *as well as* Test 4; Override 2 is re-framed as seating a cell rather than rescuing a step |
| Override 1's warrant ("a 1.47× saving is a 1.47× saving") was scale-invariant and therefore vacuous | Rewritten to name the property the columns cannot express — the boundary's share of total spend — with the 1.47-versus-1.50 proximity disclosed |
| `minimal`'s only affirmative capability claim used a **previous-generation** comparator when the like-for-like number sat on the same source row | Restated at 8.7 points *against* the seat; the seat's warrant is reduced to price and latency on turn-matched volume |
| The compaction mechanism was applied in opposite directions in adjacent paragraphs | One ground kept, the contradictory clause dropped; `max` re-checked under the most favourable reading and still cut |
| ~30 evidence-hygiene defects: an unsourced fraction, a runtime figure the source expressly disqualifies, a dropped model generation on a vendor recommendation, a reversed token-saving direction, a miscounted peak tally, a crossover derived from the most drift-prone cell, two cost columns with neither designated canonical, bare point estimates on a 62-point band | All corrected in place; the affected claims are now narrower, banded, or relabelled with their generation and source tier |

**The one rejection.** Replacing Set 2's membership with `{minimal, light, balanced, deep}` would
make Set 1 a strict subset of Set 2, breaking the requirement that the three sets be genuinely
alternative. The underlying concern — an operator wanting both a floor and the `high` rung — is
answered instead by a row in the chooser table (§4) and by Set 2's stated three-index-point shortfall.
