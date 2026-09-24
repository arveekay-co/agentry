# Effort → quality on prior-generation Claude models (Opus 4.5–4.8, Sonnet 4.5–4.6)

**What this file is.** The prior-generation evidence base for the crew roster, in two
parts. It exists because the 4.x generation is where Anthropic published effort ablations that have
no v5 equivalent — the richer corpus, on older models. **Part 1** (research date 2026-08-02) is the
authoritative report and carries the two comparison tables. **Part 2** (research date 2026-08-01) is
the first-pass survey.

**How to read a 4.x figure.** Anthropic states that effort ladders re-base every generation, so
nothing here transfers to Opus 5 or Sonnet 5 as a level. It transfers as *shape* — where a curve
peaks, where it goes flat, where more effort starts costing quality.

**Section numbering.** Every section carries a `<part>.<number>`
label in which **the number is the one the source report used**, so a citation of the form
`§7` in the original resolves here as `§1.7` (Part 1) or `§2.7` (Part 2). Cross-references
inside each Part were prefixed the same way.

Part 2's sections were named rather than numbered in the source. They map as:
`§TL;DR` → §2.1 · `§Key Findings` → §2.2 (finding *N* → §2.2.*N*) · `§Details` → §2.3
(`Table 1` → §2.3.2, `Table 2` → §2.3.3, `cost / latency / token tradeoff` → §2.3.4) ·
`§Recommendations` → §2.4 · `§Caveats` → §2.5.

**Reference markers.** `[A0]`–`[Z1]` belong to Part 1 and resolve in the Bibliography at the end
of this file. Part 2 sources inline and carries no markers. Part 2's one `§8.2` reference is to
Anthropic's Opus 4.8 system card, not to a section of this file.

---

## Part 1 — System-card ablation tables (2026-08-02)

> Source report: *Effort → quality on prior-generation Claude models (Opus 4.5–4.8, Sonnet 4.5–4.6)*

**Research date:** 2026-08-02
**Question:** Since per-effort quality data for the v5 models is thin, what does the 4.x
generation measure — and which of those findings transfer to tuning Opus 5 / Sonnet 5 subagent
seats?
**Deliverable:** two comparison tables (§1.2 Opus, §1.3 Sonnet), sourced.

**Relationship to prior work:**
- `SPEED-V5.md` Part 1 — v5 latency per effort. Not re-derived here.
- `QUALITY-V5.md` Part 1 — v5 quality per effort. **One correction to the
  premise of this request:** a per-effort quality dataset for **Opus 5 does exist** (Artificial
  Analysis publishes an Intelligence Index run at every effort level: 51/56/59/60/61 for
  low→max). The genuine gap is **Sonnet 5's mid-ladder**, which nobody has scored. This report
  is the prior-generation evidence base, which turns out to be *richer* than the v5 evidence
  because Anthropic published effort ablations in the 4.6/4.8 system cards that have no v5
  equivalent.

---

### 1.1 Headline findings

**1. The single best per-effort dataset in either generation is Anthropic's own Opus 4.6
system card.** Terminal-Bench 2.0, 89 tasks × 15 runs across 3 time-separated batches
(1,335 trials): low **55.1%** (−40% output tokens), medium **61.1%** (−23% tokens), max
**65.4%** [A2]. That is a clean, high-n, monotonic curve — and the only one of its kind.

**2. On the same model, three other benchmarks peak at `high`, not `max`.** MCP-Atlas: high
62.7% vs max 59.5% [A2]. ARC-AGI-2: high 69.2% vs max 68.8% [A3]. Both figures are Anthropic's
own footnotes, reported against their own headline table. This is not a third-party artifact.

**3. Non-monotonicity is the rule above `high`, not the exception.** Across 4.6, 4.7 and 4.8,
every benchmark where more than two effort levels were measured shows a peak at `high` or
`xhigh`, with `max` flat or worse — including Anthropic's Opus 4.8 SWE-bench Pro figure, whose
caption says peak is at xhigh with max only "comparable" [A4].

**4. Below `high`, effort reliably buys quality; the whole ladder's value is in the bottom
half.** Every low→medium→high measurement is monotonically increasing. Every high→max
measurement is flat or negative.

**5. The one place high effort pays enormously is long-horizon agentic work.** Opus 4.7, 36
controlled runs building the same app: High→xHigh lifted first-try-perfect runs from **28% to
89%** and cut corrective prompts ~5×, for **9–29% more cost** [S1]. This does not contradict
finding 3 — see §1.4.

**6. Effort ladders re-base every generation.** Opus 4.8 at *minimum* effort matches Opus 4.7
at *maximum* on SWE-bench Pro [A4]; low-effort Opus 4.7 ≈ medium-effort Opus 4.6 [V1]. A
carried-over effort setting is a carried-over *cost*, not a carried-over quality level.

**7. Sonnet 4.5 has no effort parameter at all.** It is absent from Anthropic's supported-model
list [A0], and the Sonnet 4.6 system card states it "doesn't support adaptive thinking" and had
to be given a fixed 1,024-token thinking budget for comparison [A3]. There is no Sonnet 4.5
effort curve to find. Sonnet 4.6 is the only prior-generation Sonnet with one.

---

### 1.2 Table A — Opus, effort → quality

Every cell is a published measurement. `n/a` = the effort level does not exist on that model
(`xhigh` shipped with Opus 4.7 [A5]; Opus 4.5/4.6 have only low/medium/high/max [A0]).
**Bold** marks the measured peak where it is *not* `max`.

| Model | Benchmark (sample) | low | medium | high | xhigh | max | Peak | Src |
|---|---|---|---|---|---|---|---|---|
| **4.6** | Terminal-Bench 2.0 (1,335 trials) | 55.1%<br>−40% tok | 61.1%<br>−23% tok | — | n/a | **65.4%** | max | [A2] |
| **4.6** | MCP-Atlas | — | — | **62.7%** | n/a | 59.5% | **high** | [A2] |
| **4.6** | ARC-AGI-2 (Verified) | — | — | **69.2%** | n/a | 68.8% | **high** | [A3] |
| **4.6** | Deep Research Bench (150+ tasks) | 53.1%<br>$0.24 | — | 55.0%<br>$0.55 | n/a | — | high<br>(+1.9) | [F1] |
| **4.5** | Deep Research Bench (150+ tasks) | 54.9%<br>$0.31 | — | 54.8%<br>$0.46 | n/a | — | **flat**<br>(−0.1) | [F1][F2] |
| **4.5** | SWE-bench Verified (vs Sonnet 4.5) | — | ties Sonnet 4.5 best,<br>−76% tokens | — | n/a | +4.3 pp vs Sonnet 4.5,<br>−48% tokens | max | [A6] |
| **4.7** | Agentic app build, first-try-perfect (36 runs) | — | — | 28%<br>(5/18) | **89%**<br>(16/18) | — | xhigh | [S1] |
| **4.7** | Agentic app build, corrective prompts/run | — | — | 0.89 | **0.17** | — | xhigh | [S1] |
| **4.7** | 3 coding tasks, mean judge score /100 | — | — | 97.3 | **100.0** | 99.7 | xhigh | [D1] |
| **4.8** | SWE-bench Pro (Fig 8.2.A) | ≈ Opus 4.7<br>at max | — | — | **peak** | "comparably" | **xhigh** | [A4] |
| **4.8** | Single design prompt, judge /100 (n=1) | 72 | 82 | 92 | — | — | high | [D2] |
| **4.8** | Vending-Bench (long-horizon business) | — | — | **> max** | — | < high | **high** | [AN][LW] |
| **4.8** | DRACO (deep research, 100 tasks) | < Opus 4.7 | — | — | > Opus 4.7 | 80.4% | max | [A4][LW] |

**Cross-generation shifts at fixed effort** — the reason a carried-over setting is wrong:

| Claim | Source |
|---|---|
| Opus 4.8 at **minimum** effort matches Opus 4.7 at **maximum** effort (SWE-bench Pro) | [A4] |
| Opus 4.7 at **low** ≈ Opus 4.6 at **medium** | [V1] |
| Opus 4.8 default `high` spends ≈ the same tokens as Opus 4.7 default, at better performance | [A7] |
| Opus 4.7 "respects effort levels more strictly than Opus 4.6, especially at low and medium" | [A0] |

#### Reading Table A

- **The bottom of the ladder is where the quality is.** Opus 4.6 low→medium is +6.0 points for
  a 17-point token *saving*; medium→max is +4.3 points for the remaining 23%. The three
  benchmarks that measured `high` vs `max` all found `max` worse.
- **`max` never won a contest it was measured in, except where it was the only level run.**
  Terminal-Bench is the sole exception, and it did not test `high`.
- **The Vending-Bench regression has a stated mechanism.** Andon Labs attribute Opus 4.8-at-max
  losing to Opus 4.8-at-high to reasoning-token volume: max used ~5× the reasoning tokens,
  causing more than twice as many context compactions, so the agent "hits the context limit
  less, compacts less and remembers longer" at high [AN][LW]. That is a harness interaction,
  not a reasoning deficit — and it is the failure mode most likely to hit a long-horizon
  subagent seat.
- **Opus 4.5 is the control.** It is the one Opus generation where effort bought *nothing* on
  Deep Research Bench (54.9% → 54.8%). Effort-responsiveness is itself a model property that
  changed between 4.5 and 4.6 [F1].

---

### 1.3 Table B — Sonnet, effort → quality

| Model | Benchmark (sample) | none/off | low | medium | high | xhigh | max | Peak | Src |
|---|---|---|---|---|---|---|---|---|---|
| **4.5** | — | \* | \* | \* | \* | \* | \* | — | [A0][A3] |
| **4.6** | Deep Research Bench (150+ tasks) | — | 50.4%<br>$0.27 | — | **54.9%**<br>$0.46 | n/a | — | high<br>(+4.5) | [F1] |
| **4.6** | ARC-AGI-2 (Verified) | — | — | — | **60.42%** | n/a | 58.3% | **high** | [A3] |
| **4.6** | OpenRCA (3-run avg) | — | — | — | **27.9%** | n/a | 26.4% | **high** | [A3] |
| **4.6** | GMMLU (multilingual) | baseline | — | — | — | n/a | **+7.0 pp** | max | [A3] |
| **4.6** | Terminal-Bench 2.0 (89×5) | — | — | — | — | n/a | 59.1%<br>(no thinking) | — | [A3] |
| **4.6** | Agentic app build, first-try-perfect | — | — | — | 38%<br>(3/8) | n/a | — | — | [S1] |
| **4.6** | AA Intelligence Index v4.1 | 36 | — | — | — | n/a | 47<br>(200M tok,<br>$3,356) | — | [AA1][AA2] |

\* **Sonnet 4.5 does not support the `effort` parameter.** Anthropic's effort documentation
lists the supported models — Fable 5, Mythos 5, Opus 5, Opus 4.8, Mythos Preview, Opus 4.7,
Opus 4.6, Sonnet 5, Sonnet 4.6, Opus 4.5 — and Sonnet 4.5 is not among them [A0]. The Sonnet
4.6 system card confirms it independently: "Claude Sonnet 4.5, which doesn't support adaptive
thinking, was given a max thinking budget of 1,024 tokens" [A3]. Sonnet 4.5 has `budget_tokens`
extended thinking only; there is no effort curve to compare.

**Sonnet 4.6 supports `low`/`medium`/`high`/`max` but not `xhigh`** [A0] — the same shape as
Opus 4.6, and one rung short of Sonnet 5.

#### Reading Table B

- **Sonnet 4.6 is the most effort-responsive model anyone measured in this generation.** +4.5
  points low→high on Deep Research Bench is the largest effort-driven gain in FutureSearch's
  11-configuration sweep, and it "nearly closes the gap to Opus 4.6" (54.9% vs 55.0%) [F1].
  Sonnet's ladder pays more than Opus's, because it starts lower.
- **But its top rung is negative on 2 of 2 benchmarks that tested it.** ARC-AGI-2 high 60.42%
  vs max 58.3%; OpenRCA high 27.9% vs max 26.4% [A3]. Zvi Mowshowitz's read, quoting Anthropic
  researcher Greg Kamradt on the ARC cost overrun: Sonnet "interpreted max effort as an
  instruction to use extra tokens even when it was not efficient to do that" [Z1].
- **Anthropic's own recommendation for Sonnet 4.6 is `medium`, not the `high` default.**
  "Medium effort (recommended default): Best balance of speed, cost, and performance for most
  applications. Suitable for agentic coding, tool-heavy workflows, and code generation" [A0].
  This is the only model in the docs where Anthropic recommends *against* its own default.
- **Token efficiency moved the opposite way from quality.** Median thinking tokens on 100 GMMLU
  English questions: Sonnet 4.5 **437**, Sonnet 4.6 **246**, Opus 4.6 **191** [A3] — Opus 4.6
  is the *most* token-efficient of the three while scoring highest. On the AA Intelligence
  Index the picture inverts at max effort: Sonnet 4.6 burned **74M** output tokens vs Opus
  4.6's **58M** [AA3]. Sonnet's verbosity penalty at max is a two-generation pattern, and the
  v5 report measured the same thing at 300M vs 100M.

---

### 1.4 Reconciling "more effort is worse" with "effort buys 61 points of reliability"

Both are in Table A, on adjacent rows, and they are not in conflict.

- **§1.2's benchmark rows are per-task averages over independent problems.** A task passes or
  fails on its own; failures don't compound. Extra deliberation adds marginal accuracy and
  subtracts calibration — and above `high` the second effect wins.
- **§1.2's Opus 4.7 rows measure end-to-end completion of one long task.** Every step must
  succeed. The study's own diagnosis: High-effort misses "were concentrated in first run
  environment failures, namely npm install, Docker build and run, and one case of data loss on
  restart, which are exactly the kind of defect that more deliberation catches before the work
  is handed back" [S1].

The same study makes the compounding visible: pooled mean score rose only **41.0 → 41.8** out
of 42 (+1.9%) while first-try-perfect rose **28% → 89%**. A ~2% move in the average is a 3.2×
move in "did it work without a human." Averages hide exactly the property a subagent seat is
selected for.

> **Operative rule.** Effort's value scales with **how many sequential steps must all
> succeed**, not with how hard any single step is. Wide-and-shallow work (review, classification,
> conformance checks, single-hop lookups) gets nothing from effort above `high` and measurably
> loses calibration. Long-horizon agentic runs, where one bad decision poisons everything
> downstream, are where effort is the cheapest reliability available.

**The one caveat that cuts against `max` even for long-horizon work:** Vending-Bench is
long-horizon, and `max` lost there — via context compaction, not reasoning [AN]. For agentic
seats the evidence supports `xhigh`, and specifically *not* `max`.

---

### 1.5 What this implies for v5 seat tuning

Prior-generation data is a prior, not a measurement of your models. Held loosely:

| Pattern (4.x) | Strength | Transfers to v5 as |
|---|---|---|
| low→medium→high monotonically improves | Strong — every measurement | Trust step-downs to `medium`; verify on your evals |
| `high` ≥ `max` on wide-and-shallow work | Strong — 5 benchmarks, 2 models, Anthropic's own | Stop paying for `max`; it was never the peak |
| `xhigh` is the peak for long-horizon agentic | Moderate — 3 measurements, 1 study | Keep `xhigh` on orchestrator-shaped seats only |
| Effort ladders re-base every generation | Strong — stated by Anthropic twice | **Never carry an effort setting across a model bump** |
| Sonnet gains more from effort than Opus | Moderate — one benchmark | Sonnet seats may be under-powered at `low` |
| Sonnet is token-inefficient at `max` | Strong — both generations | Never run a Sonnet seat above `high` |

Anthropic states the transfer rule directly, for Opus 5: *"If you carried effort settings over
from an earlier model, run a fresh effort sweep on your evals rather than reusing them"* [A0].

**Two changes the prior-generation data supports independently of the v5 report:**

1. **No seat should sit at `max`.** Across 4.6/4.7/4.8, `max` was the measured peak exactly
   once (Terminal-Bench, where `high` was not tested) and lost outright four times. The v5
   report reached the same place from cost; this reaches it from quality.
2. **Sonnet seats at `medium` are on Anthropic's own recommended setting, not a compromise**
   [A0]. That is a stronger footing than "cheap enough."

**One thing the 4.x data specifically warns about for review-shaped seats:** the calibration
loss above `high` shows up as *more output, not better judgment* — Sonnet 4.6 spending tokens
"even when it was not efficient" [Z1], Opus 4.8 at max "wast[ing] time on strategy notes"
[AN]. A critic seat at `xhigh` should be checked for nitpick inflation, which is the same
failure the v5 CodeRabbit measurement found.

---

### 1.6 Confidence and gaps

**Strongest evidence** (Anthropic primary, high n, direct effort contrast):
Opus 4.6 Terminal-Bench (1,335 trials); Opus 4.6 MCP-Atlas and ARC-AGI-2 footnotes; Sonnet 4.6
ARC-AGI-2 and OpenRCA; the Opus 4.8 SWE-bench Pro caption. All read from the system-card PDFs
directly, not from secondary coverage.

**Moderate:** FutureSearch Deep Research Bench (150+ tasks, independent, but one harness and
one task family — web research, where the authors argue high effort causes models to
"second-guess good initial findings" [F2], a mechanism that may not generalize). The Opus 4.7
agentic study (36 runs in the effort contrast, single application, observational not
randomized — the authors say so [S1]).

**Weak — directional only:** DataCamp's Opus 4.8 run is **n=1**, one prompt, auto-scored [D2].
Its Opus 4.7 study is 18 task-runs across 3 tasks [D1]. Both are included because they are the
only public sweeps at those levels; neither should move a decision alone.

**Contradiction found and unresolved.** The two FutureSearch articles report identical accuracy
and cost for the same runs but **different runtimes** (Opus 4.6 low: 73 s vs 159 s; Opus 4.5
low: 159 s vs 413 s) [F1][F2]. Accuracy and cost triangulate across three FutureSearch pages
and are used here; **runtime from that source is not**.

**Index-version hazard.** Artificial Analysis rebases its Intelligence Index between versions.
Opus 4.6 at max reads **44** on the current v4.1 model page [AA4] but **53** in the v4.0-era
Opus 4.7 article [AA5]; Sonnet 4.6 reads **47** [AA2] vs **51** [AA3]. Output-token counts move
the same way (Opus 4.6 max: 58M [AA3] vs 157M [AA5]). Never compare AA figures across
vintages; the v5 report carries the same warning.

**Known gaps:**
- No per-effort numbers for Opus 4.7 or 4.8 in Anthropic's system cards — the SWE-bench Pro,
  DeepSearchQA and DRACO effort sweeps are published as **figures only**, with no data table.
  The captions are quoted here; the underlying values are not recoverable from the PDF text.
- No `low`/`medium` measurement anywhere for Opus 4.7 or 4.8 on a real benchmark.
- No Sonnet 4.6 measurement at `medium` on any benchmark, despite it being Anthropic's
  recommended setting.
- Nothing measures effort against **tool-call counts** for prior-generation models, which §1.4
  suggests is the mechanism that matters most for agentic seats.
- CursorBench per-effort figures for Opus 4.8 are referenced ("exceeds prior Opus models across
  every effort level" [A7]) but never published as numbers.

---

## Part 2 — First-pass survey (2026-08-01)

> Source report: *Effort Parameter vs. Output Quality for Claude Models: What the 4.x Generation Data Shows (and What It Means for Tuning Subagents)*

### 2.1 TL;DR
- **Yes, useful effort-vs-quality data exists for the 4.x generation — but almost never as clean per-effort benchmark tables.** Anthropic publishes effort behavior mostly as *cost-vs-quality curves* (charts), with only endpoint numbers stated in text. The clearest official quantitative claim is Opus 4.5: "Set to a medium effort level, Opus 4.5 matches Sonnet 4.5's best score on SWE-bench Verified, but uses 76% fewer output tokens. At its highest effort level, Opus 4.5 exceeds Sonnet 4.5 performance by 4.3 percentage points—while using 48% fewer tokens."
- **The dominant pattern across the 4.x Opus/Sonnet line: effort buys real but sharply diminishing quality, and higher effort mostly buys reliability on *hard* tasks (deep coding, agentic, math) while wasting tokens — and sometimes hurting quality — on simpler or retrieval-style tasks.** Independent testing (FutureSearch's Deep Research Bench) found the 4.6 generation unusual: higher effort *does* help on web research (Sonnet 4.6 +4.5 pts, Opus 4.6 +1.9 pts), whereas Opus 4.5 and non-Anthropic models gained nothing.
- **For your plugin: default subagents to low/medium, reserve high/xhigh for hard coding and agentic exploration, and never use max in fleets.** Anthropic's docs explicitly name `low` for "Simpler tasks... such as subagents" and warn `max` "adds significant cost for relatively small quality gains" and can cause overthinking. All v5-generation guidance below is extrapolation from 4.x plus Anthropic's migration notes — run your own effort sweep, because Anthropic explicitly says effort levels are not equivalent across generations.

### 2.2 Key findings

1. **The effort parameter is a single dial spanning `low → medium → high (default) → xhigh → max`** that controls *all* token spend (thinking, text, and tool calls), not just reasoning depth. It exists on Opus 4.5, 4.6, 4.7, 4.8, Sonnet 4.6, and the v5 models. `high` is identical to omitting the parameter. `xhigh` was added with Opus 4.7. Opus 4.5 is the only extended-thinking-only model where effort works alongside `budget_tokens`.

2. **Official per-effort *numbers* are scarce; official per-effort *curves* are the norm.** Both the Opus 4.5 SWE-bench Verified effort figure (system card Figure 1.1.2.A) and the Opus 4.8 SWE-bench Pro effort figure (system card §8.2) are published as charts, with only endpoint/comparative values in text. The single most-cited official data point is Opus 4.5: medium effort = Sonnet 4.5's best SWE-bench Verified score at 76% fewer output tokens; high effort = +4.3 points at ~48% fewer tokens (headline 80.9%).

3. **Diminishing returns are the headline story.** Opus 4.8's system card shows that at *minimum* effort it already matches Opus 4.7's *maximum*-effort SWE-bench Pro score — a full generation of improvement compressed the effort curve. Anthropic's docs say `max` should be reserved "for genuinely frontier problems. On most workloads max adds significant cost for relatively small quality gains, and on some structured-output or less intelligence-sensitive tasks it can lead to overthinking."

4. **Independent evidence that effort can *hurt*.** FutureSearch's Deep Research Bench (evaluated "each model at multiple effort levels on 150+ real web research tasks—dataset discovery, fact verification, numerical extraction") found that "for most frontier models, cranking up reasoning effort on web research tasks produces equal or worse results at higher cost." GPT-5 "scores decrease monotonically as effort increases"; the Claude 4.6 generation was the exception. Academic overthinking benchmarks corroborate minimal or negative gains from extra reasoning budget on well-structured tasks.

5. **Effort changes *behavior*, not just depth.** Lower effort → fewer tool calls, less cross-referencing, terser output, and a documented tendency to follow the system prompt less thoroughly and scope work more narrowly. Anthropic's docs: "Claude Opus 4.7 also respects effort levels more strictly than Claude Opus 4.6, especially at low and medium. At lower effort levels, the model scopes its work to what was asked." This is a quality risk for multi-part subagent tasks at `low`.

### 2.3 Details

#### 2.3.1 What the effort parameter is and how it evolved
Anthropic's docs define effort as controlling "how many tokens Claude spends when responding," affecting text, tool calls, and thinking together. By default Claude uses `high`. The levels:

| Level | Behavior | Typical use (per Anthropic docs) |
|---|---|---|
| `max` | Absolute max capability, no token constraint | Deepest reasoning/analysis; "genuinely frontier problems" |
| `xhigh` | Extended, long-horizon (added in Opus 4.7) | Long agentic/coding (>30 min, token budgets in the millions) |
| `high` | Default; identical to omitting the parameter | Complex reasoning, hard coding, agentic |
| `medium` | Balanced, moderate token savings | Agentic tasks balancing speed/cost/perf |
| `low` | Most efficient, some capability reduction | "Simpler tasks that need the best speed and lowest costs, such as subagents" |

Key mechanics: effort is "a behavioral signal, not a strict token budget"; at low effort Claude still thinks on hard problems, just less. Changing effort mid-conversation breaks prompt caching (effort shapes the rendered prompt, invalidating cached prefixes). On Opus 4.7+, running xhigh/max requires large `max_tokens` (Anthropic suggests starting at 64k so the model has room to think and act across subagents/tool calls).

#### 2.3.2 Table 1 — OPUS models: effort-level and quality data

| Model | Metric / Benchmark | low | medium | high (default) | xhigh | max | Source |
|---|---|---|---|---|---|---|---|
| **Opus 4.5** | SWE-bench Verified | not published (figure only) | ≈ Sonnet 4.5 best (~77–80%), 76% fewer output tokens | **80.9%** (no thinking) / 80.6% (64k budget) | n/a | — | Anthropic Opus 4.5 announcement + system card Table 2.4.A |
| **Opus 4.5** | Token efficiency vs Sonnet 4.5 | — | 76% fewer output tokens at score parity | +4.3 pts using ~48% fewer tokens | n/a | — | Anthropic Opus 4.5 announcement |
| **Opus 4.5** | AA Intelligence Index (reasoning) | — | — | — | — | 41 (est.) | Artificial Analysis |
| **Opus 4.5** | Deep Research Bench | 54.9% ($0.31, 159s) | — | 54.8% ($0.46, 140s) [labeled "high"] | — | — | FutureSearch (effort had ~zero effect; +48% cost) |
| **Opus 4.6** | AA Intelligence Index | — | — | 38 (non-reasoning, est.) | — | 44 (est., max) | Artificial Analysis |
| **Opus 4.6** | Deep Research Bench | 53.1% ($0.24, 73s) | — | 55.0% ($0.55, 183s) [labeled "high"] | — | — | FutureSearch (+1.9 pts, +128% cost, ~3× latency) |
| **Opus 4.7** | AA Intelligence Index | — | — | — | — | 54 | Artificial Analysis (max effort) |
| **Opus 4.7** | Internal agentic coding | Token usage improved at *all* effort levels vs 4.6 (curve only, no per-level numbers) | | | | | Anthropic Opus 4.7 announcement (migration figure) |
| **Opus 4.8** | SWE-bench Pro | "minimum effort matches Opus 4.7 max effort" (no exact %) | — | — | — | **69.2%** | Anthropic Opus 4.8 system card §8.2 / Table 8.1.A |
| **Opus 4.8** | SWE-bench Verified | — | — | — | — | 88.6% | Anthropic Opus 4.8 system card |
| **Opus 4.8** | AA Intelligence Index | — | — | not published | — | 56 (Index v4.1) / 61.4 (v4.0) | Artificial Analysis |

Notes: Opus 4.8's headline benchmark table was run at "adaptive thinking, max effort, average of 5 attempts" — so production runs at default `high` will score lower. Anthropic states Opus 4.8 at *default high* "spends a similar number of tokens as Opus 4.7's default, but with better performance." Cursor's Michael Truell (quoted by Anthropic): Opus 4.8 "exceeds prior Opus models across every effort level. Tool calling is meaningfully more efficient, using fewer steps for the same intelligence."

#### 2.3.3 Table 2 — SONNET models: effort-level and quality data

| Model | Metric / Benchmark | low | medium | high (default) | max | Source |
|---|---|---|---|---|---|---|
| **Sonnet 4.6** | Deep Research Bench | 50.4% ($0.27, 130s) | — | 54.9% ($0.46, 262s) | — | FutureSearch (+4.5 pts low→high, "largest effort-driven improvement of any model we've tested") |
| **Sonnet 4.6** | AA Intelligence Index | 34 (non-reasoning low, est.) | not published | 36 (non-reasoning high, est.) | 51 (v4.0) / 47 (v4.1), adaptive max | Artificial Analysis |
| **Sonnet 4.6** | SWE-bench Verified (headline) | — | — | 79.6% | — | Anthropic Sonnet 4.6 announcement |
| **Sonnet 4.6** | Recommended default effort | — | **medium (Anthropic-recommended)** | default, but risks overthinking/latency | — | Anthropic effort docs |

Notes: Sonnet 4.6 is the one place Anthropic **recommends `medium` as the default** (unlike Opus, where high is recommended): "Medium effort (recommended default): Best balance of speed, cost, and performance for most applications." Anthropic's docs also note "Sonnet 4.6 at high effort ≈ Sonnet 5 at medium." Rootly (independent AI-SRE testing) found Sonnet 4.6 "at medium effort with adaptive thinking came surprisingly close to Opus 4.6 on our hardest investigations, at a fraction of the cost," attributing it to adaptive thinking allocating reasoning dynamically. Note Artificial Analysis's non-reasoning-mode Index scores (34/36) are much lower than its adaptive-reasoning max score (47–51) because they measure Sonnet with thinking effectively off.

#### 2.3.4 The cost / latency / token tradeoff
- **Opus 4.5 (official):** medium = parity with Sonnet 4.5 at **76% fewer output tokens**; high = +4.3 pts at **~48% fewer tokens**.
- **Opus 4.6 on Deep Research Bench (FutureSearch):** low→high = +1.9 pts, but cost $0.24→$0.55 (**+128%**) and latency 73s→183s (~3×, "about 6 minutes to finish a task" at high).
- **Sonnet 4.6 on Deep Research Bench:** low→high = +4.5 pts, cost $0.27→$0.46 (+70%), latency 130s→262s (~2×). Despite the effort gains, FutureSearch notes Sonnet 4.6 is *not* on the cost/speed Pareto frontier — Opus dominates it at every operating point on that benchmark.
- **Opus 4.7 migration note:** a new tokenizer maps the same input to **1.0–1.35× more tokens**; Opus 4.7 "thinks more at higher effort levels, particularly on later turns in agentic settings," producing more output tokens — but net token usage across all effort levels *improved* vs 4.6 on Anthropic's internal coding eval.
- **Artificial Analysis latency:** Opus-class reasoning models at max effort are slow (~42–54 tok/s) with high time-to-first-token (14–21s), reflecting the deep reasoning chain. Opus 4.8 (max) generated ~120M tokens across the Intelligence Index run ("very verbose").

#### 2.3.5 Official guidance on when to use which effort level
- **Opus 4.7 & 4.8:** "Start with `xhigh` for coding and agentic use cases," use `high` as the minimum for intelligence-sensitive workloads, and step down to medium/low "only when you've measured that the lower level holds quality on your evals." Claude Code defaults to `xhigh`. Reserve `max` "for genuinely frontier problems."
- **Sonnet 4.6:** medium is the recommended default; high for complex reasoning where quality matters more than speed/cost; low for high-volume/latency-sensitive/chat.
- **Opus 4.7 respects effort more strictly than 4.6** — at low/medium it scopes work to exactly what's asked. Anthropic's explicit advice: "If you observe shallow reasoning on complex problems with Claude Opus 4.7, raise effort rather than prompting around it." If you must stay low for latency, add: "This task involves multistep reasoning. Think carefully before responding."
- **`low` is explicitly recommended for subagents** in the effort-levels table.
- Anthropic's Claude Code blog: "for most tasks you should use the model's default effort level… we pay close attention to 'overthinking' during model training as it degrades effectiveness."

#### 2.3.6 v5 generation (most directly relevant — but sparse)
Effort-vs-quality data for Opus 5 / Sonnet 5 exists mostly as vendor cost-vs-performance curves, not clean per-effort benchmark tables. Confirmed facts: Opus 5 supports all five effort levels, defaults to `high`, with thinking on by default (thinking cannot be disabled at xhigh/max — those requests 400). Third-party writeups (Vellum, Codersera) note Opus 5's advantage is "more performance per dollar at *every* effort level" and that its launch charts are cost-vs-performance curves, not single points. Anthropic's migration guidance is explicit: **"If you carried effort settings over from an earlier model, run a fresh effort sweep on your evals rather than reusing them."** Effort levels are NOT equivalent across generations (e.g., Sonnet 5 medium ≈ Sonnet 4.6 high; ChatForest/Anthropic). On Opus 5, effort controls thinking volume, not visible response length. **No reliable published per-effort quality breakdown for Opus 5 or Sonnet 5 was found — treat all v5 tuning as requiring your own measurement.**

#### 2.3.7 Important caveat on Claude Code subagents
As of the research date, open GitHub feature requests (anthropics/claude-code issues #43083 and #25591) note that Claude Code does **not** currently let you set effort per-subagent — effort is session-level (via `/model`, the `CLAUDE_CODE_EFFORT_LEVEL` environment variable, or settings files), so spawned teammates inherit the lead's effort. However, Anthropic's **Managed Agents** product reportedly added per-agent effort levels (July 2026), and if your plugin uses the Claude Agent SDK / API directly (setting `output_config.effort` per request) you *can* differentiate. Verify which surface your plugin uses.

### 2.4 Recommendations

**Stage 1 — Set sensible defaults now (extrapolated from 4.x):**
- **Cheap/mechanical subagents** (classification, extraction, file lookups, renames, formatting, short summaries, routing): **`low`**. Anthropic names these explicitly. Expect terser output and fewer tool calls — add an explicit checklist if the task has multiple parts, because low effort scopes work narrowly and may under-follow the system prompt.
- **General-purpose worker subagents** (everyday coding, tool-heavy workflows, moderate reasoning): **`medium`** on Sonnet-class, **`high`** on Opus-class. Sonnet's Anthropic-recommended default is medium; Opus's is high.
- **Hard coding / long-horizon agentic / orchestrator subagents** (multi-file refactors, debugging, deep research, planning): **`high` or `xhigh`** on Opus-class. This is where effort demonstrably pays off (SWE-bench, math, agentic exploration).
- **Never default a fleet to `max`** — cost/latency balloon for small (or negative) gains, and overthinking degrades structured-output tasks.

**Stage 2 — Run an effort sweep (mandatory before trusting any of the above on v5):**
- Pick 20–50 representative tasks per subagent type. Run each at low/medium/high (and xhigh for coding). Measure quality (your rubric), output tokens, and latency.
- **Thresholds that should change your setting:** if stepping up one effort level yields <2–3 quality points for >50% more tokens/latency, stay at the lower level. If a subagent shows *shallow reasoning or ignored instructions* at low/medium, step up one level rather than adding prompt scaffolding (Anthropic's explicit advice for Opus 4.7/4.8).
- For web-research / retrieval-style subagents specifically, remember FutureSearch's finding that effort can *hurt* on some model families — test low first.

**Stage 3 — Operational hygiene:**
- Hold effort constant within a cached conversation (changing it invalidates the prompt cache — pick a level at session start).
- At xhigh/max, set `max_tokens` generously (≥64k) so the model doesn't truncate mid-thought.
- Re-tune prompts on model upgrades: newer models follow instructions more literally and calibrate verbosity to perceived complexity; prompts written to force reasoning on older models can cause over-triggering on newer ones.

### 2.5 Caveats
- **Anthropic rarely publishes clean per-effort benchmark tables.** Most effort-vs-quality relationships are shown as charts; the numeric endpoints (default/max) are what's stated in text. The exact low/medium/xhigh percentages for Opus 4.5 SWE-bench Verified and Opus 4.8 SWE-bench Pro are *not* published as text — they exist only in figures. Statements like "76% fewer tokens" and "min effort matches predecessor's max" are the load-bearing official quantitative claims.
- **Headline benchmark scores are run at max effort with 5-attempt averages** — production runs at default `high` (or lower) will score meaningfully lower. Do not expect system-card numbers at your subagents' effort levels.
- **Artificial Analysis changed its Intelligence Index version** (v4.0 → v4.1) mid-generation; Opus 4.8 max = 61.4 (v4.0) vs 56 (v4.1) and Sonnet 4.6 max = 51 (v4.0) vs 47 (v4.1) reflect index changes, not model changes. Don't mix versions when comparing.
- **Third-party numbers (FutureSearch, Artificial Analysis, Vals AI, Rootly, Cursor) use their own harnesses** and often differ from Anthropic's figures; treat them as directional, not directly comparable to official scores. FutureSearch's Deep Research Bench is a web-research benchmark and does not generalize to coding/math effort behavior.
- **v5 is your actual target and has essentially no published per-effort quality data.** Every recommendation for Opus 5 / Sonnet 5 here is extrapolation from the 4.x generation plus Anthropic's migration guidance — which itself says to re-run effort sweeps. Measure on your own workloads.
- **Effort ≠ pure "thinking depth."** It also changes tool-call frequency, cross-referencing, and instruction adherence, so effort-level effects will vary by how tool-heavy your subagents are.

---

## Bibliography

**Anthropic primary — documentation**
[A0] Effort — Claude Platform Docs (supported-model list; per-model recommendations incl. the
Sonnet 4.6 `medium` recommendation and Opus 4.7 `max` overthinking warning) —
https://platform.claude.com/docs/en/build-with-claude/effort
[A5] Introducing Claude Opus 4.7 (introduces `xhigh`) — https://www.anthropic.com/news/claude-opus-4-7
[A6] Introducing Claude Opus 4.5 (medium ties Sonnet 4.5 at −76% tokens; highest effort +4.3 pp
at −48% tokens) — https://www.anthropic.com/news/claude-opus-4-5
[A7] Introducing Claude Opus 4.8 (CursorBench across effort levels; default-high token parity
with 4.7) — https://www.anthropic.com/news/claude-opus-4-8
[A8] Claude Opus 4.6 (effort levels; "dial effort down from high to medium" when overthinking) —
https://www.anthropic.com/news/claude-opus-4-6
[A9] Introducing Claude Sonnet 4.6 — https://www.anthropic.com/news/claude-sonnet-4-6

**Anthropic primary — system cards (read directly from PDF; page refs are PDF pages)**
[A2] Claude Opus 4.6 System Card, Feb 2026 — Terminal-Bench 2.0 effort ablation (p.18);
MCP-Atlas high/max footnote (p.16) — https://www-cdn.anthropic.com/0dd865075ad3132672ee0ab40b05a53f14cf5288.pdf
[A3] Claude Sonnet 4.6 System Card, Feb 17 2026 — ARC-AGI-2 high/max footnotes for both Sonnet
4.6 and Opus 4.6 (p.14); OpenRCA effort table 2.4.A (p.17); GMMLU thinking-token medians and
Sonnet 4.5 adaptive-thinking exclusion (p.40) —
https://www.anthropic.com/claude-sonnet-4-6-system-card
[A4] Claude Opus 4.8 System Card, May 28 2026 — Figure 8.2.A SWE-bench Pro across effort levels
(p.195); DeepSearchQA all-effort run (p.205); DRACO test-time compute scaling (p.207) —
https://www-cdn.anthropic.com/0b4915911bb0d19eca5b5ee635c80fef830a37ea.pdf

**Independent measurements**
[F1] FutureSearch — "Reasoning Effort Scaling: Claude 4.6 Gains, GPT-5 and Gemini Don't"
(Deep Research Bench, 150+ tasks; per-effort accuracy and cost for Opus 4.5/4.6, Sonnet 4.6) —
https://futuresearch.ai/effort-scaling/
[F2] FutureSearch — "Higher effort settings in LLMs can reduce accuracy" (same runs, plus the
"start with the lowest effort level that meets your accuracy bar" conclusion) —
https://futuresearch.ai/effort-paradox/
[F3] FutureSearch — Deep Research Bench Pareto analysis (26 configurations; corroborates
[F1] accuracy/cost) — https://futuresearch.ai/docs/case-studies/deep-research-bench-pareto-analysis/
[F4] FutureSearch — "Caution: Read the Docs for Claude 4.6's Effort Parameter" (effort governs
tool-call volume and instruction-following, not only thinking depth) —
https://futuresearch.ai/blog/claude-effort-parameter/
[S1] Mehta, A. (TrendAI) — "Reasoning effort, not tool access, buys first-try reliability in
agentic code generation: an observational study." 90 runs; Opus 4.7 High-vs-xHigh contrast
(Tables 2, 4, 5) — arXiv 2607.02436 — https://arxiv.org/abs/2607.02436
[AN] Andon Labs — "Opus 4.8 on Vending-Bench: Better Alignment, Worse Performance" (max < high
< Opus 4.7; ~5× reasoning tokens, 2× compactions) — https://andonlabs.com/blog/opus-4-8-vending-bench
· summary thread: https://x.com/andonlabs/status/2060047215134228746 *(blog 403'd on fetch
2026-08-02; figures via the LessWrong write-up [LW] and search index)*
[D1] DataCamp — "Claude Opus 4.7 Benchmark: Memory & Effort Levels Tested" (3 tasks × 3 effort
levels × memory on/off = 18 runs) — https://www.datacamp.com/tutorial/opus-4-7-project
[D2] DataCamp — "Claude Opus 4.8 API Tutorial: Tuning the Effort Parameter" (**n=1** prompt,
low/medium/high, auto-scored) — https://www.datacamp.com/tutorial/claude-opus-4-8-api-tutorial

**Secondary / commentary**
[LW] LessWrong — "Claude Opus 4.8: Capabilities and Reactions" (relays the Andon Labs
max-vs-high result and the DRACO per-effort behaviour) —
https://www.lesswrong.com/posts/AfLGv6u9eZNuFHb4c/claude-opus-4-8-capabilities-and-reactions
[Z1] Zvi Mowshowitz — "Claude Sonnet 4.6 Gives You Flexibility" (ARC-AGI cost overrun; Greg
Kamradt on max-effort token behaviour) — https://thezvi.substack.com/p/claude-sonnet-46-gives-you-flexibility
[V1] DataCamp — "Claude Opus 4.8: Anthropic's More Honest Flagship Model" (low-effort 4.7 ≈
medium-effort 4.6; min-effort 4.8 ≈ max-effort 4.7) — https://www.datacamp.com/blog/claude-opus-4-8
[R1] Resolve.ai — "Testing Claude Sonnet 4.6 Adaptive Thinking on Production AI Agents"
(Sonnet 4.6 at medium "came surprisingly close to Opus 4.6 on hardest investigations") —
https://resolve.ai/blog/Our-early-impressions-of-Claude-Sonnet-4.6

**Artificial Analysis (index-version hazard — see §1.6)**
[AA1] Claude Sonnet 4.6 (Non-reasoning, High Effort), v4.1 = 36 — https://artificialanalysis.ai/models/claude-sonnet-4-6
[AA2] Claude Sonnet 4.6 (Adaptive Reasoning, Max Effort), v4.1 = 47, 200M tokens, $3,355.85 —
https://artificialanalysis.ai/models/claude-sonnet-4-6-adaptive
[AA3] AA — "Claude Sonnet 4.6: Everything You Need to Know" (v4.0-era: Sonnet 4.6 max = 51,
74M tokens, $2,088; Sonnet 4.5 Reasoning 25M, $733; Opus 4.6 max 58M, $2,486) —
https://artificialanalysis.ai/articles/sonnet-4-6-everything-you-need-to-know
[AA4] Claude Opus 4.6 (Adaptive Reasoning, Max Effort), v4.1 = 44 — https://artificialanalysis.ai/models/claude-opus-4-6-adaptive
[AA5] AA — "Opus 4.7: Everything you need to know" (v4.0-era: Opus 4.7 max = 57, 102M tokens,
$4,406; Opus 4.6 max = 53, 157M tokens, $4,970) —
https://artificialanalysis.ai/articles/opus-4-7-everything-you-need-to-know

**Consulted; carried no per-effort quality data** (recorded so the absence is visible)
Vellum Opus 4.6 / 4.8 benchmark explainers; MindStudio Opus 4.8 effort-levels page (token-budget
ranges are explicitly "approximate", no measurements); Caylent Sonnet 4.6 production guide;
AA Opus 4.8 launch analysis ("we measured the model at its 'max' effort setting" only);
truefoundry SWE-bench Pro gateway run (single effort); note.com Opus 4.8 system-card digest.
arXiv 2601.06423 was retrieved but measures *self-consistency sampling*, not effort levels, and
is excluded.

---

## Methodology appendix

**Retrieval.** Six parallel search/fetch batches, 2026-08-02: (1) per-generation effort/quality
discovery across Opus 4.6/4.7/4.8 and Sonnet 4.5/4.6; (2) Anthropic launch posts and the effort
docs; (3) Artificial Analysis per-model pages and launch articles for both families;
(4) independent studies (FutureSearch ×3, Andon Labs, DataCamp ×2, arXiv); (5) system-card
hunting; (6) gap-fill on Sonnet 4.5's effort support and the Opus 4.8 per-effort figures.

**System-card extraction.** The three system cards exceed WebFetch's 10 MB limit. They were
downloaded with `curl` and text-extracted with `pypdf` under `uv`, then searched for
effort-level co-occurrences with benchmark scores. All Table A/B cells attributed to [A2]/[A3]/
[A4] were read from that extracted text, not from secondary coverage of it.

**Verification applied.**
- *Primary-over-secondary* — every secondary claim that mattered was chased to its primary. The
  "Opus 4.6 low 55.1% / medium 61.1%" figures first appeared in a search snippet with no
  benchmark named; the system card supplied the benchmark (Terminal-Bench 2.0), the baseline
  (65.4% at max), and the sample size (1,335 trials).
- *Cross-card corroboration* — the Opus 4.6 ARC-AGI-2 high-vs-max figure appears in the **Sonnet
  4.6** card's footnotes, a different document from the Opus 4.6 card that supplied MCP-Atlas.
- *Contradiction hunting* — the FutureSearch runtime discrepancy (§1.6) was caught by comparing
  two articles reporting the same runs, and runtime was dropped as a result. The AA index-version
  rebase was caught the same way and is flagged rather than averaged.
- *Negative confirmation* — Sonnet 4.5's lack of effort support is established from two
  independent primaries (the docs' supported-model list and the Sonnet 4.6 system card's
  methodology note), not inferred from a failed search.
- *Sample-size labelling* — every table row carries its n where published, so the n=1 DataCamp
  row cannot be read as equal to the 1,335-trial row.
- *Provenance* — every number traces to a fetched page or an extracted PDF page. No figure is
  reproduced from recall.

