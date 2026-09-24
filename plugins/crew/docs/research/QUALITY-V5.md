# Effort → quality — Claude Opus 5 & Sonnet 5

**What this file is.** The quality axis of the crew roster research for the v5
generation, in two parts. **Part 1** (research date 2026-08-02) is the authoritative report: it
found the per-effort quality dataset Part 2 concluded did not exist, and that dataset is the
backbone of the roster. **Part 2** (research date 2026-08-01) is the first-pass survey, kept for
the ground Part 1 does not re-derive — head-to-head benchmarks (§2.5), pricing and context (§2.6),
and how effort is exposed in Claude Code (§2.7).

**Supersession.** Part 1 §1.8 corrects one load-bearing factual error in Part 2 and states what
follows from it. Read §1.8 before relying on anything in Part 2 about per-subagent effort control.

**Retired roster (noted 2026-08-04).** Part 1 was written against an eight-seat lineup — `scout`,
`executor`, `validator`, `builder`, `senior`, `critic`, `orchestrator`, `architect` — that no longer
exists. Five capability tiers pinned by model and effort ship in its place, and `SYNTHESIS.md` is the
roster of record. **Wherever a seat name appears, the measurement behind it still holds and the
verdict attached to it does not.** Affected: **§1.0** (the "headline seat recommendation" and the
seat count), **§1.9** (the whole seat table), **§1.10** (probes 2–4, named after seats), **§1.11**
(the seat count again). Everything else in Part 1 is roster-independent.

**Section numbering.** Every section carries a `<part>.<number>`
label in which **the number is the one the source report used**, so a citation of the form
`§7` in the original resolves here as `§1.7` (Part 1) or `§2.7` (Part 2). Cross-references
inside each Part were prefixed the same way.

Part 2's eight numbered findings sat under a `Key Findings` heading in the
source; they are promoted to `§2.1`–`§2.8` here so those numerals still resolve. Its
`Details`, `Recommendations` and `Caveats` sections follow as §2.9–§2.11.

**Reference markers.** `[1a]`–`[18]` belong to Part 1 and resolve in the Bibliography at the
end of this file. Part 2 sources inline and carries no markers.

---

## Part 1 — Measured per-effort curve (2026-08-02)

> Source report: *Effort → quality: Claude Opus 5 & Sonnet 5*

**Research date:** 2026-08-02
**Question:** How does effort level affect benchmark quality, per model, and how do Opus 5 and Sonnet 5 compare — so crew seats can be tuned.
**Scope:** Quality/intelligence only. The latency axis is covered in `SPEED-V5.md` Part 1; this report cites it but does not re-derive it.
**Relationship to prior work:** Supersedes **Part 2 of this file**, which contains one load-bearing factual error (§1.8) and missed the primary per-effort quality dataset (§1.2).

---

### 1.0 Executive summary

A clean, per-effort, quality-vs-cost dataset **does exist** for Opus 5 — Artificial Analysis
publishes a separate Intelligence Index run for every effort level, with the output-token count and
dollar cost of each run [1a–1e]. The prior report concluded no such data existed; it does, and it is
the backbone of this one.

Five findings that should drive seat tuning:

1. **Opus 5's effort→quality curve is steeply concave and fully measured.** Index score goes
   51 → 56 → 59 → 60 → 61 across low→max, while cost goes $556 → $3,836 [1a–1e]. The marginal cost
   of one index point rises **8.4×** along the ladder: $112/pt for low→medium, then $286, then $936,
   then $926. Everything above `high` buys 2 points for 94% more spend.

2. **Opus 5 at `medium` beats Sonnet 5 at `max` — on quality and on cost.** 56 vs 53 index points,
   $1,115 vs $4,010 to run the same benchmark suite, 29M vs 300M output tokens [1b][2e]. This is the
   single most actionable cross-model result in the report, and it inverts the usual
   "Sonnet is the cheap one" intuition at anything above low effort.

3. **Sonnet 5's mid-ladder quality is not measured by anyone.** AA scored Sonnet 5 only at
   non-reasoning (42) and max (53) [2e][2f]; low/medium/high/xhigh are absent from the leaderboard
   [3]. §1.4 derives an estimate anchored on Anthropic's own official cross-model equivalence, but
   flag this as the biggest evidence gap: **three of your eight seats run on an unmeasured curve.**

4. **More effort is not monotonically better, and this is now measured three separate ways.**
   FrontierCode v1.1 peaks at *medium* for Opus 5 [11][12]; Frontier-Bench peaks at *xhigh*, with
   max scoring lower [13]; CodeRabbit found "more reasoning did not consistently produce a better
   review," with the default/medium config catching the most issues [9]. Anthropic's own docs warn
   max "can lead to overthinking" [4].

5. **But on long-horizon agentic work, effort pays enormously.** A controlled 90-run study found
   High→xHigh lifted first-try-perfect runs from **28% to 89%** and cut corrective prompts ~5×, for
   only 9–29% more cost [8]. §1.7 reconciles this with finding 4 — the two are not in conflict, they
   describe different task shapes.

**The headline seat recommendation:** `senior` at `xhigh` buys **+1 index point over `high`** for
+47% cost and +130% latency. It is your default seat and your highest-volume Opus dispatch. Moving
it to `high` is the largest single win available. Full seat table in §1.9.

---

### 1.1 What the metric is

The Artificial Analysis Intelligence Index **v4.1** is a composite of 9 evaluations: GDPval-AA v2,
τ³-Banking, Terminal-Bench v2.1, SciCode, Humanity's Last Exam, GPQA Diamond, CritPt, AA-Omniscience
(accuracy + non-hallucination rate), and AA-LCR [1c][2e].

Two properties make it the right instrument here, and one makes it the wrong one:

- **Right:** it is run *identically* at every effort level, on first-party Anthropic API, and AA
  publishes the total output tokens and dollar cost of each run. That gives a true quality-per-dollar
  curve rather than a bare score.
- **Right:** the composite spans reasoning, coding, agentic, knowledge, and hallucination — closer to
  a mixed subagent workload than any single benchmark.
- **Wrong:** it is a *composite average*. Averaging 9 evals compresses the effect of effort, because
  effort helps enormously on some task shapes and not at all on others. §1.7 is about exactly this, and
  it is why §1.2's "+1 point" numbers must not be read as "effort barely matters."

---

### 1.2 Opus 5 — the measured effort curve (primary)

Every cell below is read directly from that effort level's own AA model page [1a–1e], and every
index score is independently reproduced on AA's consolidated leaderboard [3].

| Effort | Intelligence Index | Output tokens (index run) | Cost to run index | Δ pts | Δ cost | **$ per marginal point** |
|---|---|---|---|---|---|---|
| `low`    | **51** | 12M  | $556.06   | —  | —      | — |
| `medium` | **56** | 29M  | $1,114.96 | +5 | +$559  | **$112** |
| `high` (default) | **59** | 52M  | $1,973.77 | +3 | +$859  | **$286** |
| `xhigh`  | **60** | 76M  | $2,909.91 | +1 | +$936  | **$936** |
| `max`    | **61** | 100M | $3,835.51 | +1 | +$926  | **$926** |

*Δ columns and $/point are derived — simple arithmetic on the two measured columns.*

**Reading the curve.**

- **low→medium is the bargain of the ladder.** +5 points, more than the entire high→max span (+2),
  for $559 — under an eighth the cost per point of anything above `high`.
- **`high` is the inflection.** Below it, effort is cheap quality. Above it, quality costs ~8×
  more per point.
- **The whole ladder is worth 10 points.** low→max is 51→61 (+19.6% relative) for 8.3× the output
  tokens and 6.9× the cost.
- **Token growth decelerates while cost keeps climbing:** 12M → 29M (2.42×) → 52M (1.79×) →
  76M (1.46×) → 100M (1.32×). The upper rungs add proportionally fewer tokens *and* fewer points.

**Corroboration from a coding-specific benchmark.** CursorBench 3.2, transcribed from Anthropic's
own launch chart [10]: low 62.8% @ $2.55/task; high 66.7% @ $3.91; xhigh 69.3% @ $7.35; max 70.0% @
$8.23. Same shape — the low→high span buys 3.9 points for $1.36, while xhigh→max buys 0.7 points for
$0.88. The `medium` row is not published. Anthropic's blog confirms the relational claim: at max,
Opus 5 lands "within 0.5% of Fable 5's peak score, but at half the cost per task" [6].

---

### 1.3 Sonnet 5 — what is actually measured

| Variant | Intelligence Index | Output tokens | Cost to run index | Status |
|---|---|---|---|---|
| non-reasoning | **42** | 14M  | $427.33   | Measured [2f] |
| `low`    | — | — | — | **Not scored** [3] |
| `medium` | — | — | — | **Not scored** [3] |
| `high` (default) | — | — | — | **Not scored** [3] |
| `xhigh`  | — | — | — | **Not scored** [3] |
| `max`    | **53** | 300M | $4,010.12 | Measured [2e] |

I fetched all six Sonnet 5 effort pages individually. The four mid-ladder pages render the latency
metrics (which is how the speed report got its figures) but report the Intelligence Index as
"Unknown"/"N/A" [2a–2d]. AA's leaderboard confirms it: *"Claude Sonnet 5 does not appear at low,
medium, high, or xhigh effort levels — only at maximum effort and in a non-reasoning variant"* [3].

**Two things jump out of the measured endpoints:**

- **Sonnet 5 at max is pathologically verbose.** 300M output tokens to run the index — **3× Opus 5
  at max** (100M) and 21× its own non-reasoning run (14M). AA measured the same behaviour
  independently: ~40% more output tokens per index task than Sonnet 4.6, ~3× the agentic turns, and
  on GDPval-AA **~6× more turns at max than at low** [7].
- **That verbosity destroys its price advantage.** Despite Sonnet's $2/$10 intro pricing vs Opus's
  $5/$25, running the index at Sonnet-max costs **$4,010 — more than Opus 5 at max ($3,836)** for
  8 fewer points. AA's own cost-per-task analysis reaches the same place: Sonnet 5 at $2.29/task vs
  **Opus 4.8 at $1.99/task**, i.e. the newer, cheaper-per-token Sonnet is ~15% *more* expensive per
  task than the previous-generation Opus [7].

---

### 1.4 Estimating the Sonnet 5 mid-ladder (derived)

The user asked for an estimate where data is missing. Here is one, built on stated anchors rather
than vibes.

**Anchors used:**

| Anchor | Value | Source |
|---|---|---|
| Sonnet 5 non-reasoning | 42 (measured) | [2f] |
| Sonnet 5 `max` | 53 (measured) | [2e] |
| *"Claude Sonnet 5 at high is comparable to Claude Sonnet 4.6 at max"* | official equivalence | [5] |
| Sonnet 4.6 (Adaptive Reasoning, Max Effort) | 47 on current index | [14] |
| *"Claude Sonnet 5 at medium is comparable to Claude Sonnet 4.6 at high"* | official equivalence | [5] |

The third and fourth rows combine into a real anchor: **Sonnet 5 `high` ≈ 47.** The fifth would
anchor `medium` too, but AA never scored Sonnet 4.6 at *reasoning*-high (only non-reasoning high = 36
[14]), so that half of the bridge is broken and `medium` has to be interpolated.

**Estimated Sonnet 5 effort curve:**

| Effort | Est. Index | Range | Basis |
|---|---|---|---|
| non-reasoning | 42 | — | measured [2f] |
| `low`    | **~44** | 43–46 | interpolated above non-reasoning floor |
| `medium` | **~45** | 44–48 | interpolated; Anthropic maps it to Sonnet 4.6 high [5] |
| `high`   | **~47** | 46–51 | **anchored** on Sonnet 4.6 max = 47 [5][14] |
| `xhigh`  | **~50** | 48–52 | interpolated |
| `max`    | 53 | — | measured [2e] |

**Confidence: medium-low.** The `high` row is genuinely anchored; `low`/`medium`/`xhigh` are
interpolation across a span whose shape is unknown. Note the two ladders differ in shape: Opus's
token growth is front-loaded (2.4× on the first step), Sonnet's is back-loaded (21× from
non-reasoning to max), which suggests Sonnet's quality gains may be *later* on the ladder than a
linear interpolation implies. Treat `low`/`medium` as possibly 1–2 points optimistic.

**Range caveat on the anchor:** AA's launch-day post put Sonnet 4.6 at 51 [15]; its current model
page reports 47 [14]. Index versions get rebased between revisions, so cross-vintage figures are not
comparable. I use the current-index 47 and widen the `high` range upward to 51 to cover it.

---

### 1.5 The cross-model comparison

Merging the measured Opus ladder with the estimated Sonnet ladder, and joining the latency column
from the prior speed report [16]:

| Setting | Index | Cost to run index | TTFAT | Evidence |
|---|---|---|---|---|
| Sonnet 5 non-reasoning | 42 | $427 | 1.35 s | measured |
| Sonnet 5 `low`    | ~44 | — | 1.71 s | **estimated** |
| Sonnet 5 `medium` | ~45 | — | 2.13 s | **estimated** |
| Sonnet 5 `high`   | ~47 | — | 4.62 s | **estimated (anchored)** |
| Sonnet 5 `xhigh`  | ~50 | — | 30.48 s | **estimated** |
| **Opus 5 `low`**  | **51** | **$556** | **3.30 s** | measured |
| Sonnet 5 `max`    | 53 | $4,010 | 168.57 s | measured |
| **Opus 5 `medium`** | **56** | **$1,115** | **6.04 s** | measured |
| Opus 5 `high`     | 59 | $1,974 | 19.19 s | measured |
| Opus 5 `xhigh`    | 60 | $2,910 | 44.11 s | measured |
| Opus 5 `max`      | 61 | $3,836 | 73.74 s | measured |
| *(ref)* Fable 5   | 60 | — | 80.65 s | measured [3][16] |

**Three seams worth acting on.**

**Seam 1 — Opus 5 `low` dominates Sonnet 5 `high`.** 51 vs ~47 on quality, and 3.30 s vs 4.62 s to
first answer token [16]. It is simultaneously smarter *and* faster. Cost is roughly a wash: Opus 5
low ran the index for $556 on 12M tokens; Sonnet 5 high is unmeasured, but interpolating its token
curve between 14M (non-reasoning) and 300M (max) puts it in the same order of magnitude. **If a seat
is on Sonnet at `high`, Opus 5 at `low` is strictly better on the two axes that are measured.**

**Seam 2 — Opus 5 `medium` dominates Sonnet 5 `max` outright.** +3 index points, 72% less cost, 28×
faster to first token. There is no axis on which Sonnet-at-max wins. **Sonnet 5 above `high` has no
defensible use case in this lineup.**

**Seam 3 — Fable 5 is dominated by Opus 5 `xhigh`.** Both score 60 [3], but Fable is $10/$50 (2×
Opus) and 80.65 s to first answer token vs 44.11 s [16]. This corroborates your standing
no-Fable routing ruling with a measured quality number rather than a price argument: you are not
trading quality away by dropping Fable — the index score is identical.

---

### 1.6 Where more effort makes results *worse*

Three independent measurements of non-monotonicity, plus Anthropic's own warning.

**FrontierCode v1.1 — Opus 5 peaks at `medium`.** Medium scores 53.4% (main set) and 63.6%
(extended), described as "its peak scores across all effort levels tested," with high showing
"diminishing or slightly negative returns for Opus 5 on coding tasks" [11][12]. For context, Fable 5
leads that main leaderboard at 53.5% [12] — so Opus 5 at *medium* is within 0.1 point of the
benchmark leader. **Caveat: I could not fetch the primary write-up (HTTP 403); this rests on two
secondary sources reporting the same figures, and the underlying data appears to be Anthropic's own
chart. Verify before treating as settled.**

**Frontier-Bench v0.1 — Opus 5 peaks at `xhigh`.** xhigh = 44.4% mean reward using fewer tokens than
max; max = 43.3%, i.e. *lower* [13]. Anthropic's blog reports only the max figure and relational
claims [6].

**CodeRabbit code review — more reasoning did not help.** Testing three Opus 5 configurations
(junior/default-medium, senior/high, senior/xhigh) across ~100 error patterns from real OSS PRs,
three runs each [9]:

| Metric | Opus 5 xhigh | Production baseline |
|---|---|---|
| Actionable-comment precision | **39.3%** | 35.2% |
| Known issues caught (recall) | **55.2%** | 61.1% |
| Full-stream precision | 28.6% | **32.8%** |
| Nitpicks generated | ~92 | ~23 |

Their conclusion, verbatim: *"more reasoning did not consistently produce a better review."* The
junior/default (medium) configuration **caught the most issues** when counting all comment types.
Verdict: "a precision specialist, which pairs well with a recall model" — explicitly not
recommended "as the only reviewer or as the primary safety net on high-risk changes" [9].

**Anthropic's own guidance.** The effort docs say max *"adds significant cost for relatively small
quality gains, and on some structured-output or less intelligence-sensitive tasks it can lead to
overthinking"* [4]. And on Opus 5 specifically: *"Code review and bug-finding, surfacing real bugs at
a high rate per pass with few false positives, and **staying accurate at lower effort levels**"* [5].

---

### 1.7 Where effort pays enormously — and how to reconcile

Against all of §1.6, one controlled study finds a far larger effect than anything in §1.2.

**arXiv 2607.02436** [8]: 90 independent agent runs building a real-time retrospective board app,
scored on a fixed 14-criterion functional rubric (42 points) plus visual review, varying model
generation, harness, effort (High vs xHigh), a testing tool, and prompt style.

> Raising effort from High to xHigh **"lifted first try perfect runs from 28 percent to 89 percent
> and cut corrective prompts about five fold, for 9 to 29 percent more cost."**

Meanwhile the testing tool "raised cost by 42 to 68 percent without improving functional score or
reliability." Their conclusion: *"most first run failures came from weak reasoning, which a stronger
model or more effort prevents, not from visible flaws a checking tool would catch."*

**Reconciling +1 index point with +61 points of first-try reliability.**

These measure different things, and the difference is the whole tuning insight:

- **§1.2's index is a per-task average across 9 independent evals.** A task either passes or fails on
  its own; failures don't compound. Effort moves the average a little.
- **§1.7's metric is end-to-end completion of one long task.** Every step must succeed. If a run has
  20 decision points and effort lifts per-step reliability from 94% to 99.4%, first-try success goes
  from 29% to 89% — the same arithmetic the paper measured, driven by compounding.

**The operative rule for seat tuning:**

> Effort's value scales with **how many sequential steps must all succeed**, not with how hard any
> single step is. Short, verifiable, independent tasks → low effort is nearly free. Long-horizon
> agentic runs where one bad decision poisons everything downstream → effort is the cheapest
> reliability you can buy.

This also explains §1.6: code review and PR generation are *wide and shallow* (many independent
findings, no compounding), which is exactly where extra reasoning turns into overthinking and
nitpicks rather than reliability.

---

### 1.8 Correction to the prior report

Part 2 of this file states, in its TL;DR (§2.0) and again in its Caveats (§2.11):

> "**effort is not a per-subagent frontmatter field today** — subagents inherit the session/`/effort`
> level."

**This is wrong.** Claude Code's subagent documentation lists `effort` as a supported frontmatter
field [17]:

> | `effort` | No | Effort level when this subagent is active. **Overrides the session effort level.**
> Default: inherits from session. Options: `low`, `medium`, `high`, `xhigh`, `max`; available levels
> depend on the model |

It is also accepted by the `--agents` JSON flag alongside `description`, `prompt`, `tools`,
`disallowedTools`, `model`, `permissionMode`, `mcpServers`, `hooks`, `maxTurns`, `skills`,
`initialPrompt`, `memory`, `background`, `isolation`, and `color` [17]. Your own seats already use
it — all eight `plugins/crew/build/agents/*.md` files carry an `effort:` line.

This matters because QUALITY-1's entire implementation recommendation was built on the error
("assign the *model* in each subagent's frontmatter, and set the *effort* ... via `/effort`"). Per-seat
effort tuning is available, which is what makes §1.9 actionable.

**One open item this does not close.** The docs say the field is honoured; your recorded host probe
verified `model:` pins bind on 2.1.220 but never tested `effort:` [16]. Documentation is not a
measurement. §1.10 gives a cheap way to close it.

---

### 1.9 Seat-by-seat recommendations

> **Superseded as a recommendation, kept as evidence (noted 2026-08-04).** The eight-seat roster this
> section rules on — `scout`, `executor`, `validator`, `builder`, `senior`, `critic`, `orchestrator`,
> `architect` — was retired. What ships is five capability tiers pinned by model and effort;
> `SYNTHESIS.md` is the roster of record and it was written with this section in front of it. The
> per-seat *reasoning* below is what `SYNTHESIS.md` cites and it still holds; the seat names and the
> keep/move verdicts no longer point at anything.

Against the eight seats then pinned in `plugins/crew/build/agents/`:

| Seat | Current | Est. index | Recommendation | Why |
|---|---|---|---|---|
| `scout` | Sonnet 5 `low` | ~44 | **Keep** | Single closed facts, no compounding. Cheapest + fastest rung. §1.7 says effort buys nothing here. |
| `executor` | Sonnet 5 `medium` | ~45 | **Keep, with a horizon rule** | Fine for short mechanical batches. Past ~10–15 sequential calls, §1.7's compounding logic bites — escalate to Opus 5 `low` (51, measured) for long batches. |
| `validator` | Sonnet 5 `medium` | ~45 | **Keep** | Conformance against given criteria: wide, shallow, verifiable. §1.6's evidence says extra reasoning adds nitpicks, not accuracy. |
| `builder` | Opus 5 `high` | 59 | **Test `medium` (56)** | Builder works to an approved plan — the hard reasoning is done. FrontierCode puts Opus 5's coding peak at `medium` [11]; Anthropic flags low/medium as "strong quality at a fraction of the tokens and latency" [5]. Saves 44% of cost and 13 s/turn. |
| `senior` | Opus 5 `xhigh` | 60 | **Move to `high` (59)** | **Highest-leverage change.** +1 index point costs +47% spend and +130% latency. As the default out-of-cluster seat it absorbs work of every difficulty, so a fixed `xhigh` overpays on the easy majority. |
| `critic` | Opus 5 `xhigh` | 60 | **Keep — but fix the prompt** | Defensible: CodeRabbit measured xhigh as the *precision* configuration (39.3% vs 35.2%) [9], and precision is right for a REFUTE seat gating irreversible decisions. But it costs recall (55.2% vs 61.1%) and yields 4× nitpicks. Apply Anthropic's coverage prompt (§1.10) to recover recall. |
| `orchestrator` | Opus 5 `xhigh` | 60 | **Keep** | The one seat §1.7 directly endorses: long-horizon, checkpointed, every step must hold. 28%→89% first-try reliability [8] dwarfs the index delta. |
| `architect` | Fable 5 `high` | — | **Move to Opus 5 `xhigh`** | Fable 5 scores 60 [3] — *identical* to Opus 5 `xhigh` — at 2× the price and 80.65 s vs 44.11 s TTFAT [16]. Corroborates your existing no-Fable ruling with a quality number: nothing is lost. |

**If you make only one change:** `senior` from `xhigh` to `high`.
**If you make two:** add `architect` off Fable 5.

**A caution on all of the above.** These are recommendations from a *composite* benchmark plus
task-shape reasoning, not from your workload. Anthropic's guidance is explicit and applies directly:
*"If you carried effort settings over from an earlier model, run a fresh effort sweep on your evals
rather than reusing them"* [5]. Your `evals/<COMP-id>/` sets are the right instrument; §1.10 is the
protocol.

---

### 1.10 How to verify — cheap probes, in order

**Probe 1 — does `effort:` actually bind? (minutes)**
The one unclosed mechanical question from §1.8. Dispatch the same trivial prompt to two throwaway seats
differing only in `effort: low` vs `effort: max` and compare wall-clock. Predicted gap on Opus 5 is
3.30 s vs 73.74 s to first answer token [16] — far too large to miss. If they come back similar, the
pin is not binding and every recommendation in §1.9 is moot.

**Probe 2 — the `senior` downgrade (hours)**
Run your existing eval sets against `senior` at `xhigh` and at `high`. The prediction is a ~1-point
composite difference. Accept the downgrade if quality holds; this is the biggest win.

**Probe 3 — the `builder` downgrade (hours)**
Same, `high` vs `medium`. FrontierCode predicts medium may actually *win* on coding [11]. Watch for
scope-narrowing rather than quality loss: Anthropic notes Opus 5 "respects effort levels strictly"
and at lower levels "scopes its work to what was asked" [4] — for a plan-following seat that is a
feature, but check it isn't skipping plan steps.

**Probe 4 — `critic` recall**
If §1.6's recall finding worries you, add Anthropic's recommended coverage prompt [5] to the critic
charter before touching effort:

> "Report every issue you find, including ones you are uncertain about or consider low-severity. Do
> not filter for importance or confidence at this stage — a separate verification step will do that.
> Your goal here is coverage... For each finding, include your confidence level and an estimated
> severity so a downstream filter can rank them."

Anthropic frames lower measured recall on the 5-series as *"likely a harness effect, not a capability
regression"* — the model investigates just as thoroughly, then declines to report below your stated
bar [5]. That is worth knowing before concluding a seat got worse.

**Two things to instrument, not benchmark.** Track **cost per accepted change per seat**, not index
points. And watch for over-verification: Anthropic explicitly says to remove carried-over
verification instructions ("include a final verification step," "use a subagent to verify") because
they cause over-verification on Opus 5 [5] — worth auditing your charters against.

---

### 1.11 Limitations

- **The Opus curve is single-source.** Only AA publishes per-effort index scores. §1.2's corroboration
  (CursorBench) is a transcription of Anthropic's own chart, not an independent run.
- **The Sonnet mid-ladder is an estimate**, and three of your eight seats sit on it. The `high` row
  is anchored; `low`/`medium` are interpolated and may be 1–2 points optimistic (§1.4).
- **FrontierCode's non-monotonicity is secondary-sourced only** — the primary write-up 403'd. Two
  sources agree on the figures, but I could not verify against the benchmark itself.
- **Composite scores compress effort's effect.** §1.7 is the reason §1.2's small deltas must not be read
  as "effort doesn't matter." A 1-point index delta can be a 60-point reliability delta on
  long-horizon work.
- **Index versions rebase.** Sonnet 4.6 reads 47 today and 51 at launch [14][15]. Never compare
  scores across index vintages.
- **AA's workload is not your workload:** single-turn, ~10k input tokens, no tool use. Subagent turns
  carry larger contexts and tool round-trips.
- **`effort:` binding is documented but unmeasured** on your host (§1.8, Probe 1).
- **Pricing moves 2026-09-01.** Sonnet 5 goes $2/$10 → $3/$15 [6], narrowing its cost advantage
  further and strengthening §1.5's seams.

---

## Part 2 — First-pass survey (2026-08-01)

> Source report: *Tuning Claude Code: Effort Levels, Opus 5 vs Sonnet 5, and Per-Subagent Model Routing*

*Research current as of August 1, 2026. Opus 5 launched July 24, 2026; Sonnet 5 launched June 30, 2026. Primary Anthropic sources (anthropic.com/news, platform.claude.com/docs, code.claude.com/docs, system cards) are distinguished from third-party/community sources throughout.*

### 2.0 TL;DR
- **Effort is now the master dial, but the clean scaling data you want doesn't exist for the 5-series.** Both Claude Opus 5 and Claude Sonnet 5 expose a five-level `effort` parameter (low/medium/high/xhigh/max), default **high**, with thinking always on and controllable via `/effort` in Claude Code. Anthropic has **not** published clean per-effort score/token tables for Opus 5 or Sonnet 5 (only chart images plus scattered partner quotes). The one clean, quotable effort-vs-score dataset is for **Opus 4.5**: at medium effort it "matches Sonnet 4.5's best score on SWE-bench Verified, but uses 76% fewer output tokens," and "at its highest effort level, Opus 4.5 exceeds Sonnet 4.5 performance by 4.3 percentage points—while using 48% fewer tokens" (anthropic.com/news/claude-opus-4-5).
- **Opus 5 wins hard agentic/coding work; Sonnet 5 wins on price and speed and ties on knowledge work.** Opus 5 leads SWE-bench Pro (79.2% vs Sonnet 5's 63.2%), Frontier-Bench, ARC-AGI-3, and OSWorld 2.0. Sonnet 5 is ~40–60% cheaper per token, generates faster (~60–81 tok/s vs Opus 5's ~53), and actually beat Opus 4.8 on Terminal-Bench 2.1 (80.4% vs 74.6%) and GDPval-AA v2 knowledge work.
- **For a solo dev: default subagents to Sonnet 5 at medium effort, keep the orchestrator on Opus 5 at high, put read-only search/retrieval on Haiku 4.5, and escalate only code-writing and debugging to Opus 5 xhigh.** Set per-subagent models in frontmatter (`model: sonnet|opus|haiku|inherit`). Important limitation: **effort is not a per-subagent frontmatter field today** — subagents inherit the session/`/effort` level.


### 2.1 The effort parameter exists on both flagships; per-effort published curves do not
The `effort` parameter is a single request-level dial controlling how many tokens Claude spends across **all** output — thinking, text, and tool calls — not just a thinking budget (platform.claude.com/docs/en/build-with-claude/effort). Per Anthropic's docs it is supported by Fable 5, Mythos 5, Opus 5, Opus 4.8, Opus 4.7, Opus 4.6, Sonnet 5, Sonnet 4.6, and Opus 4.5. Anthropic's docs describe the ladder verbatim: "The full ladder is available: low, medium, high, xhigh, and max, with max as the top tier for the deepest possible reasoning." `high` is the default and "produces exactly the same behavior as omitting the effort parameter entirely." **Haiku 4.5 does not support effort at all.**

The most important caveat for your tuning goal: **Anthropic publishes clean, quotable effort-vs-benchmark numbers only for Opus 4.5.** For Opus 5 and Sonnet 5, effort scaling appears in the announcement blogs as **chart images**, supplemented by partner quotes and third-party transcriptions.

### 2.2 Opus 4.5 — the one clean published effort-scaling dataset (primary source)
From Anthropic's Opus 4.5 launch (anthropic.com/news/claude-opus-4-5, Nov 24, 2025), verbatim:
- **Medium effort:** "Opus 4.5 matches Sonnet 4.5's best score on SWE-bench Verified, but uses **76% fewer output tokens**."
- **High/highest effort:** "exceeds Sonnet 4.5 performance by **4.3 percentage points**—while using **48% fewer tokens**."
- Headline: 80.9% SWE-bench Verified (first model over 80%), 59.3% Terminal-Bench 2.0.
- Opus 4.5 shipped effort as low/medium/high; the 4.6 generation added xhigh and max.

This is the correct extrapolation basis: a generational Opus flagship at *medium* effort matched the prior *Sonnet* flagship's peak for roughly a quarter of the output tokens. That shape — "one tier down on effort ≈ prior generation's top" — recurs in the Opus 5 data below.

### 2.3 Opus 5 effort curve — what IS known (mostly secondary/transcribed from charts)
- **CursorBench 3.2** (per-effort table transcribed from Anthropic's chart via BridgeMind, reproduced by JAIKIN and Caylent): low = 62.8% at $2.55/task; high = 66.7% at $3.91/task (~27.9k tokens); xhigh = 69.3% at $7.35/task (~54.2k tokens); max = 70.0% at $8.23/task (~61.8k tokens). The **medium row is not published**. Opus 4.8 at max = 62.3% at $5.77/task — meaning **Opus 5 at low effort roughly matches Opus 4.8 at max effort for under half the cost** (caylent.com; jaikin.eu).
- **Frontier-Bench v0.1** (74-task successor to Terminal-Bench): xhigh = 44.4% mean reward (the **peak**) using fewer tokens than max; max = 43.3% (officially reported, i.e. *lower* than xhigh). Going low→medium buys ~9 points for ~$3 (tech-tech.life; tosea.ai). Anthropic's blog gives only the max figure and relational claims.
- **Token efficiency:** A legal-AI partner quoted in Anthropic's Opus 5 blog: Opus 5 achieved "similar performance while generating 26% fewer tokens on average compared to Opus 4.8 at max reasoning." On GDPval-AA v2, the xhigh configuration reportedly beat every other model "while using 25% fewer output tokens than max" (tech-tech.life, secondary).
- **Anthropic's official Opus 5 effort guidance** (platform.claude.com/docs, "What's new in Claude Opus 5"): "Start at the default, high, and adjust in either direction based on your evals: step down where quality holds to save tokens and latency, or step up for the most demanding work." The effort page adds: "If you carried effort settings over from an earlier model, run a fresh effort sweep on your evals rather than reusing them."
- **Thinking cannot be disabled at high effort ceilings:** verbatim from docs — "On Claude Opus 5, `thinking: {\"type\": \"disabled\"}` is accepted only when the effort level is high or below. Setting `thinking: {\"type\": \"disabled\"}` with effort xhigh or max returns a 400 error." Effort controls thinking *volume*, not visible response length — you must prompt for brevity separately.

### 2.4 Sonnet 5 effort curve — even thinner data
Sonnet 5 defaults to `high` effort on both the API and Claude Code. Anthropic's effort page (verbatim): "**Medium effort: Cost-saving step-down from the default. Comparable to Claude Sonnet 4.6 at high effort.** Low effort: For high-volume or latency-sensitive workloads." The launch blog shows BrowseComp and OSWorld-Verified cost-performance curves at multiple effort levels **as images only** — no numeric per-effort table. Independent reads: MarkTechPost — "Best value at low/medium effort; at xhigh it can cost more than Opus 4.8 for similar quality"; Vellum — Sonnet 5 reaches Opus 4.8 accuracy on BrowseComp at the highest effort setting, at roughly one-third the per-task token cost. Artificial Analysis found Sonnet 5 at max effort used ~40% more output tokens than Sonnet 4.6 and ~3× the agentic turns for knowledge-work evals.

### 2.5 Opus 5 vs Sonnet 5 head-to-head benchmarks
| Benchmark | Opus 5 | Sonnet 5 | Opus 4.8 (ref) | Source type |
|---|---|---|---|---|
| SWE-bench Verified | 96.0% (5-trial avg; Vals AI tracker: 97.0%) | 72.7% (Anthropic); 85.2% (other harness) | 88.6% | Primary + trackers |
| SWE-bench Pro | 79.2% | 63.2% | 69.2% | Primary/system card |
| Terminal-Bench 2.1 | 89.1% (CodingFleet tracker) | 80.4% | 74.6% | Mixed |
| Frontier-Bench v0.1 | 43.3% (max) / 44.4% (xhigh) | not reported | 18.7–21.1% | Primary + secondary |
| ARC-AGI-3 | 30.2% (high effort, ARC Prize verified) | not reported | 1.5% | ARC Prize |
| OSWorld | 70.6% (OSWorld 2.0) | 81.2% (OSWorld-Verified) | 55.7% / 83.4% | Primary |
| GDPval-AA v2 | 1,861 Elo | 1,618 | 1,593–1,615 | Primary/AA |
| Humanity's Last Exam (w/ tools) | 64.7% | 57.4% | 57.9% | Primary |
| AutomationBench (Zapier) | 26.0% | not reported | 17.0% | Primary |
| Artificial Analysis Intelligence Index | 61 (max effort) | 53 (max) / 42 (non-reasoning) | ~59 (max) | Third-party |

The OSWorld rows are on **different harnesses** (OSWorld 2.0 vs OSWorld-Verified) and are not directly comparable. Anthropic's own Sonnet 5 vs Opus 4.8 framing: Opus leads coding/terminal/computer-use/reasoning by 0.5–6.6 points; they tie on knowledge work (Sonnet 5 1,618 vs Opus 4.8 1,615 on GDPval-AA v2). Independent (Artificial Analysis) confirms Opus 5 (max) is #1 on its Intelligence Index at 61, with Sonnet 5 (max) at 53.

### 2.6 Pricing, context, speed (as of Aug 1, 2026)
| Model | Input $/MTok | Output $/MTok | Context | Max output | Output speed | Effort? |
|---|---|---|---|---|---|---|
| Opus 5 | $5 | $25 | 1M | 128K | ~53 tok/s | 5 levels |
| Sonnet 5 | $2 intro (→$3 Sep 1) | $10 intro (→$15 Sep 1) | 1M | 128K | ~60–81 tok/s | 5 levels |
| Haiku 4.5 | $1 | $5 | 200K | ~64K | fast | none |
| Fable 5 | $10 | $50 | 1M | — | — | 5 levels |

Sonnet 5 pricing verbatim from Anthropic's launch: "an introductory price of $2 per million input tokens and $10 per million output tokens through August 31, 2026. It then moves to standard pricing at $3 per million input tokens and $15 per million output tokens." Opus 5 Fast mode ~2.5× speed at $10/$50. Cache hits = 10% of input; Batch = 50% off. Both Sonnet 5 and Opus 5 use a newer tokenizer producing ~1.0–1.35× (Opus: up to ~30%) more tokens per input, so per-character cost is higher than the sticker suggests. Haiku is ~15× cheaper per token than Opus. Speed figures are from Artificial Analysis' first-party API measurements (Sonnet 5 max = 69–81 tok/s, non-reasoning high = 56.6–64.1 tok/s; Opus 5 max = ~53–54 tok/s).

### 2.7 How effort is exposed in Claude Code and subagents
- **API:** `output_config={"effort": "medium"}`. Interacts with `thinking` (adaptive) and `max_tokens` (a hard cap on thinking + response; Anthropic recommends starting at 64k at xhigh/max). On Opus 4.5 only, effort coexists with legacy `budget_tokens`; on 4.6+/5, `thinking:{type:"enabled",budget_tokens:N}` returns a 400 error — use effort instead.
- **Claude Code:** `/effort` opens a slider (low/medium/high/max; xhigh on supported models), persists across turns; `/effort auto` returns to the model default (high on Opus 5). Active level shows in the session header. Effort limits require v2.1.195+; Opus 5 needs v2.1.219+ to even appear. `CLAUDE_CODE_EFFORT_LEVEL=max` in a shell profile makes a level stick.
- **"think"/"ultrathink" keywords:** deprecated Jan 2026, then `ultrathink` was re-introduced in v2.1.68 — it now enables high effort for the next turn (~32,000 thinking tokens). Anthropic's docs note plain phrases like "think hard" are interpreted as regular prompt text and don't allocate a budget on adaptive-thinking models; the real controls are `/effort` (session) and the SDK `max_thinking_tokens`. The `MAX_THINKING_TOKENS` env var still works on 4.6-era models with `CLAUDE_CODE_DISABLE_ADAPTIVE_THINKING=1`.
- **Subagent frontmatter:** `model:` accepts an alias (`sonnet`, `opus`, `haiku`, `fable`), a full model ID (e.g. `claude-opus-5`), or `inherit` (the default). Resolution order: `CLAUDE_CODE_SUBAGENT_MODEL` env var → per-invocation model → frontmatter → main model. The built-in Explore subagent inherits the main model but is capped at Opus on the API. Frontmatter also supports `tools`, `disallowedTools`, `permissionMode`, `maxTurns`, `skills` (preloaded full content), and `mcpServers`. **Effort/thinking budget is not a documented per-subagent frontmatter field** — subagents inherit the session effort level. This is the key constraint on per-role effort tuning.

### 2.8 Skills authoring (token overhead + triggering)
Progressive disclosure has three levels (anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills; platform.claude.com/docs best practices): (1) YAML name+description always loaded (~100 tokens/skill; independent measurement across Anthropic's 17 official skills found a median ~80 tokens, range ~55–235, all 17 together ~1,700 tokens); (2) SKILL.md body loaded on trigger (median ~2,000 tokens, up to ~8,000 for skill-creator); (3) referenced files loaded only when needed. Keep SKILL.md under ~500 lines. The `description` field decides triggering — write it in third person, "a little pushy," packing both what the skill does and when to fire it (cap 1024 chars in the open Agent Skills spec; 1536 chars for combined description+when_to_use in Claude Code). Claude tends to *under-trigger* skills, so explicit trigger language matters.

### 2.9 Details

#### 2.9.1 The effort mechanism and why it changed
Effort replaced `budget_tokens` extended-thinking control as the recommended lever on adaptive-thinking models. Because it governs total token spend (including tool calls), lower effort produces fewer/combined tool calls, less preamble, terser summaries; higher effort produces more tool calls, planning narration, and detailed summaries. It is a "behavioral signal, not a strict token budget" — Claude still thinks harder on genuinely hard problems even at low effort. Operational gotcha: changing effort mid-conversation invalidates the prompt cache, so pick one level per cached session.

#### 2.9.2 The xhigh > max inversion (an actionable, money-saving finding)
A repeated Opus 5 result across Frontier-Bench and GDPval-AA v2 is that **xhigh scores higher than max while using fewer tokens** — max tends to overthink and make more changes than the task requires, which graders penalize (Anthropic docs note max "can be prone to overthinking"). Practical rule: **xhigh is the true ceiling for most coding/agentic work; reserve max for genuinely frontier problems** and verify on your own evals. Treating max as strictly better is the single most expensive default mistake here.

#### 2.9.3 Generation-over-generation context (extrapolation basis)
Opus 5 is a large jump over Opus 4.8 at unchanged $5/$25 pricing: SWE-bench Pro 69.2%→79.2%, ARC-AGI-3 1.5%→30.2%, Frontier-Bench roughly doubled. Sonnet 5 is a large jump over Sonnet 4.6: Terminal-Bench +13.4 points, SWE-bench Pro +5.1, HLE +10.6. The strategic shift Anthropic engineered: the Sonnet–Opus decision is now "accuracy-vs-cost at the margin," not "capability vs cost," with the effort dial doing the fine-tuning. Combined with the Opus 4.5 effort data, the reasonable estimate is that **each single step down in effort on the 5-series costs a few percentage points of quality while cutting output tokens by roughly a third to a half** — which is exactly what the CursorBench low-vs-max spread (62.8%→70.0% for ~3.2× the cost) shows for Opus 5.

#### 2.9.4 Community/practitioner cost guidance for subagents
Practitioner consensus (multiple Medium and developer write-ups): run the orchestrator/main session on the strong model, route implementation to Sonnet, and route file discovery/grep/simple lookups to Haiku (~15× cheaper than Opus). Anthropic's own Claude Code cost docs: "Sonnet handles most coding tasks well, Opus is for complex architecture or multi-step reasoning, and simple subagent tasks can use `model: haiku`." Orchestrator-Opus + worker-Haiku setups are reported to cut token cost 5–10× without meaningful quality loss on routine work. The biggest silent cost trap: if you configure nothing, all subagents inherit the main model — on a Max plan defaulting to Opus, even read-only search runs on Opus. On CodeRabbit's independent code-review benchmark, Opus 5 at x-high produced higher precision on its actionable subset (39.3% vs 35.2% baseline) but caught fewer known issues and generated ~4× as many nitpicks — evidence that maximum effort is *not* automatically better for review-style tasks.

### 2.10 Recommendations

#### 2.10.1 Recommended model + effort by Claude Code subagent role
Legend: **[D]** = grounded in published data / Anthropic guidance; **[E]** = best-effort estimate/extrapolation (from Opus 4.5 effort data, generation deltas, and Anthropic role guidance — not measured for these specific roles).

| Role | Model | Effort | Rationale | Quality vs cost | Grounding |
|---|---|---|---|---|---|
| Planner / orchestrator (main session) | Opus 5 | high | Judgment, decomposition, synthesis; Opus 5's biggest gains are on planning/verification | High quality, moderate cost | [D] Anthropic + community |
| Code-writer | Opus 5 | xhigh | Hardest agentic coding; xhigh is the real ceiling and beats max on value | Highest quality, high cost | [D] effort docs; [E] role mapping |
| Test-writer | Sonnet 5 | medium | Structured, well-scoped; Sonnet 5 strong on terminal/coding at lower cost | Good quality, low cost | [E] |
| Code-reviewer | Opus 5 | high | Strong hazard-spotter but over-nitpicks at x-high (CodeRabbit); high is the sweet spot | High quality, moderate cost | [D] CodeRabbit; [E] effort |
| Debugger / root-cause | Opus 5 | xhigh | Devin/Cognition cite debugging + root-cause as Opus 5's standout strength | Highest quality, high cost | [D] partner quotes |
| Doc-writer | Sonnet 5 | low–medium | Knowledge-work parity with Opus at lower cost; low for drafts | Good quality, very low cost | [D] GDPval parity; [E] effort |
| Search / retrieval (read-only) | Haiku 4.5 | n/a (no effort) | ~15× cheaper; equivalent on grep/file-discovery; mirrors built-in Explore | Adequate quality, minimal cost | [D] Anthropic + community |
| Summarizer | Haiku 4.5, or Sonnet 5 at low | low | High-volume, low-reasoning; Haiku for bulk, Sonnet 5 low for nuance | Adequate quality, minimal cost | [E] |

Because effort is not per-subagent settable today, the practical implementation is: assign the *model* in each subagent's frontmatter, and set the *effort* for the roles you run most in a given session via `/effort` (or pin it with `CLAUDE_CODE_EFFORT_LEVEL`). If you drive subagents programmatically via the Agent SDK, you can set `output_config.effort` per invocation there.

#### 2.10.2 Staged rollout plan
1. **Baseline (week 1):** Explicitly set `model:` in every subagent's frontmatter — never leave it to inherit on a Max/Opus session. Put read-only search on `haiku`, implementation/test/doc workers on `sonnet`, and keep the orchestrator plus code/debug workers on `opus`. Set the session to `/effort high`.
2. **Effort sweep (week 2):** For each Opus role, A/B `high` vs `xhigh` on your real tasks; for each Sonnet role, A/B `medium` vs `low`. Anthropic explicitly warns not to carry over old effort defaults — run a fresh sweep. Watch for the xhigh>max inversion; do not default to max.
3. **Cost instrumentation:** Track cost-per-accepted-change per role, not leaderboard scores. Escalate a role's model or effort only where a failed run costs more than the token delta.
4. **Skills hygiene:** Audit each skill's description for third-person, trigger-rich phrasing; keep SKILL.md under 500 lines; push detail into referenced files so discovery stays ~80–100 tokens/skill. With dozens of skills that's still under ~2K tokens of always-on overhead.

#### 2.10.3 Thresholds that change the recommendation
- **If Sonnet 5 at xhigh approaches Opus 5 cost on your workload** (it can — Anthropic/Artificial Analysis note xhigh Sonnet can cost more than Opus for similar quality), switch that role to Opus 5; at xhigh Sonnet loses its price advantage.
- **After Sep 1, 2026**, Sonnet 5 rises to $3/$15 (from $2/$10), narrowing the Opus gap to ~1.7×. Re-evaluate borderline roles then.
- **If a read-only role starts needing multi-step reasoning**, promote Haiku→Sonnet before touching effort (Haiku has no effort dial to turn).
- **If a coding role hits repeated failures at xhigh**, the fix is usually better context/inputs, not max effort — "garbage in at max effort is just garbage out with a bigger bill."

### 2.11 Caveats
- **Biggest caveat:** Anthropic has **not** published clean, tabular per-effort score/token curves for Opus 5 or Sonnet 5. The clean numeric effort-vs-score data (76%/48% token reductions) exists only for **Opus 4.5**. All Opus 5/Sonnet 5 per-effort numbers here are transcribed from chart images or third-party runs (CursorBench via BridgeMind → JAIKIN/Caylent; Frontier-Bench via tech-tech.life/tosea) and should be treated as **directional, not official**.
- **Effort is not settable per-subagent** in frontmatter today (only `model` is). Subagents inherit the session effort level unless you drive them via the SDK with a per-call `output_config.effort`. This limits fine-grained per-role effort tuning inside one interactive session.
- **Benchmark harness disagreement:** SWE-bench Verified is quoted as 96% or 97% for Opus 5 depending on trial count; Sonnet 5 as 72.7% (Anthropic) or 82–85% (other harnesses/trackers). Frontier-Bench's Opus 4.8 baseline is cited as both 18.7% and 21.1%; GPT-5.6 Sol as 34.4% vs 37.5%. OSWorld 2.0 and OSWorld-Verified are different harnesses. Trust like-for-like comparisons within one source, not cross-source headline numbers.
- **The rows marked [E]** in the recommendation table are extrapolations from Opus 4.5 effort data, generation deltas, and Anthropic role guidance — not measured for these specific subagent roles.
- **Recency risk is high.** Claude Code effort/subagent behavior has changed repeatedly across versions (ultrathink deprecated then restored; Explore's default model changed from Haiku to inherit; effort limits added in v2.1.195; Opus 5 requires v2.1.219+). Sonnet 5 pricing changes Sep 1, 2026. Verify against current docs before committing config.
- Several cited figures come from commercial blogs/aggregators; where possible prefer the primary Anthropic sources named in the text (news posts, platform docs, code docs, and the Opus 5 / Sonnet 5 system cards) for verification.

---

## Bibliography

**Primary — Artificial Analysis (per-effort Intelligence Index v4.1)**

[1a] Claude Opus 5 (low) — https://artificialanalysis.ai/models/claude-opus-5-low
[1b] Claude Opus 5 (medium) — https://artificialanalysis.ai/models/claude-opus-5-medium
[1c] Claude Opus 5 (high) — https://artificialanalysis.ai/models/claude-opus-5-high
[1d] Claude Opus 5 (xhigh) — https://artificialanalysis.ai/models/claude-opus-5-xhigh
[1e] Claude Opus 5 (max) — https://artificialanalysis.ai/models/claude-opus-5
[2a] Claude Sonnet 5 (low) — https://artificialanalysis.ai/models/claude-sonnet-5-low *(index: N/A)*
[2b] Claude Sonnet 5 (medium) — https://artificialanalysis.ai/models/claude-sonnet-5-medium *(index: N/A)*
[2c] Claude Sonnet 5 (high) — https://artificialanalysis.ai/models/claude-sonnet-5-high *(index: N/A)*
[2d] Claude Sonnet 5 (xhigh) — https://artificialanalysis.ai/models/claude-sonnet-5-xhigh *(index: N/A)*
[2e] Claude Sonnet 5 (max) — https://artificialanalysis.ai/models/claude-sonnet-5
[2f] Claude Sonnet 5 (Non-reasoning) — https://artificialanalysis.ai/models/claude-sonnet-5-non-reasoning
[3] AA model leaderboard (all index scores; confirms Sonnet 5 mid-ladder absent) — https://artificialanalysis.ai/leaderboards/models
[7] AA — "Claude Sonnet 5: strong agentic performance at a higher cost per task" — https://artificialanalysis.ai/articles/claude-sonnet-5-agentic-cost
[14] Claude Sonnet 4.6 — https://artificialanalysis.ai/models/claude-sonnet-4-6 · adaptive/max: https://artificialanalysis.ai/models/claude-sonnet-4-6-adaptive
[15] AA on X — Sonnet 4.6 launch summary (51 on then-current index) — https://x.com/ArtificialAnlys/status/2024259812176121952

**Primary — Anthropic**

[4] Effort — Claude Platform Docs — https://platform.claude.com/docs/en/build-with-claude/effort
[5] What's new in Claude Opus 5 — https://platform.claude.com/docs/en/about-claude/models/whats-new-opus-5 · Prompting Claude Sonnet 5 — https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-sonnet-5
[6] Introducing Claude Opus 5 — https://www.anthropic.com/news/claude-opus-5 · Claude Sonnet 5 — https://www.anthropic.com/news/claude-sonnet-5
[17] Create custom subagents (frontmatter field table incl. `effort`) — https://code.claude.com/docs/en/sub-agents
[18] Introducing Claude Opus 4.5 (the one clean primary effort-vs-token dataset: medium effort matches Sonnet 4.5's best SWE-bench Verified score with **76% fewer output tokens**; highest effort exceeds it by **4.3 points** with **48% fewer tokens**) — https://www.anthropic.com/news/claude-opus-4-5

**Independent quality measurements**

[8] arXiv 2607.02436 — "Reasoning effort, not tool access, buys first-try reliability in agentic code generation" (90 runs; High→xHigh: 28%→89% first-try perfect) — https://arxiv.org/abs/2607.02436
[9] CodeRabbit — Claude Opus 5 for AI code review (3 effort configs, ~100 error patterns, 3 runs each) — https://www.coderabbit.ai/blog/opus-5-model-review · summary: https://x.com/coderabbitai/status/2080701295036375486

**Secondary / transcribed from Anthropic charts — directional only**

[10] CursorBench 3.2 per-effort table — https://caylent.com/blog/claude-opus-5-changes-improvements-and-how-it-compares-to-fable-5 · https://www.jaikin.eu/en/blog/opus-5-benchmarks
[11] FrontierCode v1.1 per-effort (medium = peak) — https://www.sitepoint.com/claude-opus-5-medium-effort-frontiercode-benchmark/ *(403 on fetch 2026-08-02; figures via search index)*
[12] FrontierCode v1.1 main leaderboard — https://codingfleet.com/blog/frontiercode-v11-main-leaderboard-2026/ · https://benchmarklist.com/benchmarks/frontiercode/
[13] Frontier-Bench v0.1 (xhigh 44.4% > max 43.3%) — https://tosea.ai/blog/claude-opus-5-complete-guide

**Prior internal work**

[16] `SPEED-V5.md` Part 1 — latency per effort level (TTFAT figures used in §1.5/§1.9); also records the `model:`-pin host probe and the untested `effort:` pin.

---

## Methodology appendix

**Retrieval.** Five parallel fetch/search batches, 2026-08-01→02: (1) all five Opus 5 per-effort AA
pages; (2) all six Sonnet 5 per-effort AA pages; (3) AA leaderboard + Anthropic effort/Opus-5 docs +
the arXiv study + CursorBench search; (4) Claude Code subagent docs + both launch blogs + AA's
agentic-cost article; (5) independent per-effort measurements (CodeRabbit, FrontierCode) + the
Sonnet 4.6 bridge anchor.

**Verification applied.**
- *Independent re-extraction* — all five Opus index scores confirmed on AA's leaderboard [3], a
  different page from the per-model pages [1a–1e].
- *Negative confirmation* — the Sonnet mid-ladder gap was established by fetching each of the four
  pages individually [2a–2d] **and** by the leaderboard's explicit statement [3], rather than
  inferred from one failed fetch.
- *Error correction* — the prior report's `effort`-frontmatter claim was checked against the
  primary doc's field table and the local seat files, both of which contradict it (§1.8).
- *Contradiction hunting* — §1.6 vs §1.7 is a real tension in the evidence; §1.7 resolves it rather than
  dropping the inconvenient side. FrontierCode's inaccessible primary is flagged, not laundered.
- *Provenance* — every number traces to a fetched page. Derived figures carry their formula;
  estimates carry ranges and their anchors.

**Known gaps.** No per-effort index for Sonnet 5 at low/medium/high/xhigh. No Sonnet 4.6
reasoning-high score to close the second official equivalence. No independent replication of the
Opus per-effort curve. No per-effort data on tool-call counts, which §1.7 suggests is the mechanism
that matters most for agentic seats.

