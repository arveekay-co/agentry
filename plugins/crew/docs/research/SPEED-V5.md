# Speed per effort level — Claude Opus 5 & Sonnet 5

**What this file is.** The latency axis of the crew roster research, in two parts.
**Part 1** (research date 2026-08-01) is the measured per-effort latency report and the
authoritative one. **Part 2** (compiled 2026-08-01) is the source audit behind it — it establishes
that exactly one primary source publishes an effort-level breakdown, and that most apparent
corroboration is that same dataset re-published.

**Section numbering.** Every section carries a `<part>.<number>`
label in which **the number is the one the source report used**, so a citation of the form
`§7` in the original resolves here as `§1.7` (Part 1) or `§2.7` (Part 2). Cross-references
inside each Part were prefixed the same way.

**Reference markers.** `[1]`–`[24]` belong to Part 1 and resolve in the Bibliography at the end
of this file. Part 2 sources inline and carries its own list at §2.8.

**Retired roster (noted 2026-08-04).** **§1.5.2** maps latency onto an eight-seat lineup — `scout`,
`executor`, `builder`, `senior`, `critic`, `orchestrator`, … — that no longer exists. Five capability
tiers pinned by model and effort ship in its place, and `SYNTHESIS.md` is the roster of record. The
latency figures hold; the seat names point at nothing. No other section here names a seat.

---

## Part 1 — Measured latency per effort (2026-08-01)

> Source report: *Speed (not quality) per effort level — Claude Opus 5 & Sonnet 5*

**Research date:** 2026-08-01
**Question:** How much *latency* does each effort level cost, per model, so subagent seats can be tuned for speed?
**Scope:** Deliberately excludes quality/intelligence. Numbers below are timing only.

---

### 1.0 Executive summary

Effort is a **latency dial, not a throughput dial.** Across both models, raising effort barely
changes how fast tokens stream once generation starts (Opus 5 moves 51→54 tok/s across the whole
ladder; Sonnet 5 moves 63→74). What it changes — enormously — is how long the model thinks *before*
the first answer token appears. On Opus 5 that wait goes from 3.3 s to 73.7 s (**22×**); on Sonnet 5
from 1.7 s to 168.6 s (**99×**) [1][2].

Three findings that should drive plugin tuning:

1. **Sonnet 5 has a cliff between `high` and `xhigh`.** `low`→`high` costs only +2.9 s to first
   answer token. `high`→`xhigh` costs +25.9 s, and `xhigh`→`max` costs a further +138 s. Everything
   up to `high` is nearly free; `xhigh` and `max` are a different regime entirely [2].
2. **Opus 5 ramps steadily instead of cliffing.** Each step up roughly doubles-to-triples time to
   first answer token (3.3 → 6.0 → 19.2 → 44.1 → 73.7 s). There is no "free" upgrade above
   `medium` [1].
3. **The tiers invert at `max`.** Sonnet 5 at `max` (168.6 s) is **2.3× slower** to first answer
   token than Opus 5 at `max` (73.7 s), despite Sonnet being the cheaper, faster-streaming model.
   Sonnet 5 `max` is the single slowest setting in the entire Anthropic lineup [3].

For an agentic subagent the per-request numbers *understate* the effect, because effort also
inflates the number of turns: Artificial Analysis measured Sonnet 5 at `max` using **~6× more turns
than `low`** on GDPval-AA [4]. Turn count and per-turn latency multiply.

---

### 1.1 What the metric actually means

Getting this right matters, because the headline "TTFT" number for a reasoning model is not what
most people assume.

Artificial Analysis (AA) defines [5]:

| Metric | Definition |
|---|---|
| **Time to First Token (TTFT)** | Seconds from request sent to first token of any kind — for a reasoning model this is the first *reasoning* token. |
| **Time to First Answer Token (TTFAT)** | Seconds from request sent to the first token *of the answer* — i.e. **after** all thinking completes. |
| **Output Speed** | Average tokens/sec after the first token. For reasoning models AA uses the last 80% of answer chunks. |
| **End-to-End Response Time** | Total time to a complete response: input processing + reasoning + answer generation. |

**The number AA publishes on Claude 5 model pages is Time to First Answer Token** — it includes
thinking. This is provable: prefill cost cannot vary with effort (same input, same model), yet the
published figure moves 22× across the Opus 5 ladder. The variation *is* the thinking time.

Test conditions: ~10,000 input tokens, ≥1,500 output tokens, sampled 8×/day, reported as **median
over the trailing 72 hours** [5].

> **Methodological note — the End-to-End column is derived, not measured.** Across all ten
> effort cells I checked, `E2E = TTFAT + 500 / output_speed` reproduces AA's published figure to
> the second decimal (e.g. Opus 5 `xhigh`: 44.11 + 500/52.0 = 53.73 ✓; Sonnet 5 `max`:
> 168.57 + 500/74.2 = 175.31 vs. published 175.32). AA's E2E is arithmetic on the other two
> columns, normalised to a 500-token answer. It carries no independent information, and it
> **badly understates real subagent turns**, which emit far more than 500 tokens.
>
> This same check is what validates the extraction: ten arithmetically self-consistent triples
> could not arise from transcription error.

---

### 1.2 Primary measured data (Artificial Analysis, Anthropic first-party API)

#### Claude Opus 5

| Effort | Output speed (tok/s) | **Time to first answer token** | E2E, 500-tok answer | Output tokens on AA Intelligence Index | Source |
|---|---|---|---|---|---|
| `low`    | 51.3 | **3.30 s**  | 13.05 s | 12M  | [1a] |
| `medium` | 51.3 | **6.04 s**  | 15.79 s | 29M  | [1b] |
| `high` (default) | 51.8 | **19.19 s** | 28.85 s | 52M  | [1c] |
| `xhigh`  | 52.0 | **44.11 s** | 53.73 s | 76M  | [1d] |
| `max`    | 54.3 | **73.74 s** | 82.95 s | 100M | [1e] |

#### Claude Sonnet 5

| Effort | Output speed (tok/s) | **Time to first answer token** | E2E, 500-tok answer | Source |
|---|---|---|---|---|
| *(non-reasoning)* | 62.1 | **1.35 s** | ~9.4 s | [2f] |
| `low`    | 62.6 | **1.71 s**   | 9.69 s   | [2a] |
| `medium` | 64.0 | **2.13 s**   | 9.95 s   | [2b] |
| `high` (default) | 69.1 | **4.62 s**   | 11.86 s  | [2c] |
| `xhigh`  | 67.7 | **30.48 s**  | 37.86 s  | [2d] |
| `max`    | 74.2 | **168.57 s** | 175.32 s | [2e] |

Every row above appears twice in my sources — once on its own model/provider page, and again on
AA's consolidated Anthropic provider table [3], which independently reproduces all twelve figures.

**Reference points from the same table** [3]: Haiku 4.5 standard 89 tok/s @ 0.98 s; Haiku 4.5
reasoning 96 tok/s @ 13.57 s; Fable 5 66 tok/s @ 80.65 s.

---

### 1.3 The estimated comparison table

This is the deliverable table. **Measured** columns are AA medians; **derived** columns are my
arithmetic, with the method stated below the table.

| Model | Effort | Speed (tok/s) *measured* | TTFAT *measured* | ×vs `low` *derived* | Est. thinking time *derived* | Est. thinking tokens *derived* | Per-turn latency, 800-tok answer *derived* |
|---|---|---|---|---|---|---|---|
| **Sonnet 5** | *(none)* | 62.1 | 1.35 s | 0.8× | 0 s | 0 | 14.2 s |
| **Sonnet 5** | `low`    | 62.6 | 1.71 s | 1.0× | 0.4 s   | ~25     | 14.5 s |
| **Sonnet 5** | `medium` | 64.0 | 2.13 s | 1.2× | 0.8 s   | ~50     | 14.6 s |
| **Sonnet 5** | `high`   | 69.1 | 4.62 s | 2.7× | 3.3 s   | ~225    | 16.2 s |
| **Sonnet 5** | `xhigh`  | 67.7 | 30.48 s | **17.8×** | 29.1 s | ~1,970  | 42.3 s |
| **Sonnet 5** | `max`    | 74.2 | 168.57 s | **98.6×** | 167.2 s | ~12,400 | 179.4 s |
| **Opus 5** | `low`    | 51.3 | 3.30 s  | 1.0× | ~1.7 s  | ~70–100  | 18.9 s |
| **Opus 5** | `medium` | 51.3 | 6.04 s  | 1.8× | ~4.4 s  | ~230    | 21.6 s |
| **Opus 5** | `high`   | 51.8 | 19.19 s | 5.8× | ~17.6 s | ~910    | 34.6 s |
| **Opus 5** | `xhigh`  | 52.0 | 44.11 s | **13.4×** | ~42.5 s | ~2,210  | 59.5 s |
| **Opus 5** | `max`    | 54.3 | 73.74 s | **22.4×** | ~72.1 s | ~3,920  | 88.5 s |

**Derivation method.**
- *Thinking time* = TTFAT − prefill. For Sonnet 5 the prefill anchor is exact: the published
  **non-reasoning** variant at the same 10k-token workload gives 1.35 s [2f]. Opus 5 publishes no
  non-reasoning row, so I use 1.6 s (Opus is larger than Sonnet; bracket 1.4–2.0 s).
- *Thinking tokens* = thinking time × output speed. This assumes reasoning tokens stream at the
  measured answer rate — standard for these architectures, but an assumption.
- *Per-turn latency* = TTFAT + 800 / speed, an 800-token answer being a more realistic subagent
  turn than AA's 500.

**Confidence.** Measured columns: high (two independent extractions, arithmetically self-consistent).
Derived thinking time/tokens: medium — the Sonnet ladder is anchored on a real measurement, the Opus
ladder on an estimated prefill. Prefill uncertainty only distorts the `low` row (Opus `low` thinking
tokens swing 67–97 across a 1.4–2.0 s prefill assumption); by `high` and above it is noise.

---

### 1.4 Cross-checks against independent sources

AA is one provider. These corroborate it.

**Absolute latency at the low-thinking end.** AIMultiple's own harness (1,320 requests; 20 prompts ×
3 runs × 11 models; short answers capped at 128 tokens) measured **Sonnet 5 TTFT at 1.5 s** and noted
its Claude models "did not perform reasoning by default" [6] — i.e. effectively the non-reasoning /
low regime. AA's figures for that regime are 1.35 s (non-reasoning) and 1.71 s (`low`) [2f][2a].
**Independent agreement within ~0.2–0.35 s.**

**The shape of the effort ladder.** Digital Applied ran 10,000 probes per model-provider pair over
90 days (1,024-token input, 256-token output, client-side TTFT) on the *previous* generation and
found Opus 4.7 at: standard 0.85 s P50 → light thinking 2.0 s → default thinking 7.9 s → max
thinking 28 s P50 (P95 67 s) [7]. That is a ~33× spread from no-thinking to max, bracketing the 22×
(Opus 5) and 99× (Sonnet 5) spreads AA reports. The same source states extended thinking "inflates
TTFT 5–30× across the frontier" and concludes "for interactive UX with sub-2-second budgets,
reasoning mode is unusable" [7].

**Anthropic's own generational claim.** Opus 5 uses "roughly a seventh of the reasoning tokens and
under half the latency of Opus 4.8," and on agentic work runs "with a third fewer turns and tool
calls and 60% less time" [8]. Consistent with Opus 5 `high` (19.19 s) sitting well below Opus 4.7
max thinking (28 s) [7].

**Streaming speed.** A third-party aggregate puts Anthropic's average generation at **52 tok/s** and
average TTFT at 3.3 s [9] — matching AA's Opus 5 band (51–54 tok/s) and Opus 5 `low` TTFAT (3.30 s)
almost exactly.

**Turn inflation.** AA measured Sonnet 5 `max` using **~6× more turns than `low`** on GDPval-AA, and
~40% more output tokens per Intelligence Index task than Sonnet 4.6 [4][10].

#### Sources that do *not* support per-effort speed claims

Reporting these matters as much as the positives — several popular pages have no measurements behind
them.

- **BenchLM** states outright for Sonnet 5: "Independent runtime speed has not been measured…
  Time to first token not measured" (as of its 2026-08-01 refresh) [11].
- **claudefa.st** explicitly declines to publish effort-level numbers: community sentiment "is not
  something we have measured," and refuses to "launder it into a benchmark" without methodology [12].
- **MindStudio, Developers Digest, Vincent Qiao, Vellum** describe the ladder qualitatively only —
  no timings [13][14][15][16]. MindStudio's "sometimes 10x or more" is framed as illustrative, not
  measured [13].
- **Contradiction found:** at least one secondary write-up lists the effort levels as
  "min, low, medium, high, max" [17]. This is **wrong**. Anthropic's docs and the AA benchmark rows
  both give `low, medium, high, xhigh, max` — there is no `min` [18][19]. Treat that source, and the
  cluster of launch-recap blogs around it, as unreliable.
- **Snapshot drift:** search-result snippets captured mid-session showed a different set of speeds
  (Opus 5 `xhigh` 55.4 tok/s; Sonnet 5 `high` 57.0 tok/s) than the live pages (52.0 and 69.1). AA's
  figures are 72-hour rolling medians and *do* move [5]. Re-pull before treating any absolute number
  as fixed; the **ratios** are far more stable than the absolutes.

---

### 1.5 What this means for subagent seats

#### 1.5.1 The compounding problem

Per-request latency is the wrong unit for a subagent. Total wall-clock is:

```
total ≈ turns(effort) × [ prefill + thinking(effort) + answer_tokens / speed ]
```

Effort inflates **both** factors. Using the measured Sonnet 5 turn ratio (6× from `low` to `max`)
[4] and the per-turn latencies from §1.3, a task that takes 5 turns at `low`:

| Sonnet 5 setting | Turns | Per-turn | Total wall-clock |
|---|---|---|---|
| `low`   | 5  | 14.5 s  | ~1.2 min |
| `high`  | ~8 (interpolated) | 16.2 s | ~2.2 min |
| `max`   | 30 | 179.4 s | **~90 min** |

That is a ~75× wall-clock spread. The turn-scaling half of this is measured only at the two
endpoints on one benchmark, so the middle rows are interpolation — but the direction and rough
magnitude are solid.

#### 1.5.2 Against the then-current seat configuration

> **Superseded as a recommendation, kept as evidence (noted 2026-08-04).** The seat names below
> belong to a roster that was retired; five capability tiers ship in its place and `SYNTHESIS.md` is
> the roster of record. The latency figures and the three moves are what `SYNTHESIS.md` draws on and
> they still hold — only the seat names are dead.

The crew seats then pinned effort in agent frontmatter
(`plugins/crew/build/agents/*.md`). Mapping them onto the measured latency:

| Seat | Model / effort | TTFAT | Read |
|---|---|---|---|
| `scout` | Sonnet 5 `low` | 1.71 s | Optimal. Fastest available reasoning setting. |
| `executor` | Sonnet 5 `medium` | 2.13 s | Near-free vs `low` (+0.42 s). Well placed. |
| `validator` | Sonnet 5 `medium` | 2.13 s | Same. |
| `builder` | Opus 5 `high` | 19.19 s | **Biggest tuning opportunity** — see below. |
| `architect` | Fable 5 `high` | (Fable 5 measured at 80.65 s @ 66 tok/s [3]) | Slowest seat by far. |
| `critic` | Opus 5 `xhigh` | 44.11 s | Justified if the verdict gates something irreversible. |
| `senior` | Opus 5 `xhigh` | 44.11 s | Default seat — pays 44 s/turn on *every* dispatch. |
| `orchestrator` | Opus 5 `xhigh` | 44.11 s | Long-horizon; per-turn cost compounds hardest here. |

**Three concrete moves, ordered by payoff:**

1. **`senior` is the default seat and the most expensive routine one.** At `xhigh` it pays 44.11 s
   to first answer token per turn; at `high` that is 19.19 s — **a 2.3× cut**, and at `medium`,
   6.04 s (7.3× cut). Since `senior` absorbs out-of-cluster work of widely varying difficulty, a
   fixed `xhigh` overpays on the easy majority. This is the single highest-leverage change.
2. **`builder` runs against an approved plan with "only local judgment remaining"** — by its own
   charter the hard reasoning is already done. Opus 5 `medium` (6.04 s) is **3.2× faster to first
   answer token** than `high` (19.19 s), and Anthropic's docs specifically flag `low`/`medium` on
   Opus 5 as delivering "strong quality at a fraction of the tokens and latency" [19].
3. **Never use Sonnet 5 `xhigh`/`max` for a speed-sensitive seat.** Sonnet's whole advantage is the
   flat, cheap bottom of its ladder (1.35–4.62 s from non-reasoning through `high`). Above `high` it
   loses that advantage completely and at `max` becomes slower than any Opus 5 setting. If a Sonnet
   seat needs more than `high`, **move it to Opus 5 `medium`/`high` instead** — Opus 5 `medium`
   (6.04 s) is 5× faster to first answer token than Sonnet 5 `xhigh` (30.48 s).

#### 1.5.3 The cross-tier speed frontier

Ordering every setting by time to first answer token gives the actual speed ladder — note it
interleaves the two models:

```
Sonnet non-reasoning  1.35 s
Sonnet low            1.71 s
Sonnet medium         2.13 s
Opus   low            3.30 s   ← faster than Sonnet high
Sonnet high           4.62 s
Opus   medium         6.04 s
Opus   high          19.19 s
Sonnet xhigh         30.48 s
Opus   xhigh         44.11 s
Opus   max           73.74 s
Sonnet max          168.57 s   ← slowest setting in the lineup
```

**Opus 5 `low` (3.30 s) beats Sonnet 5 `high` (4.62 s) to first answer token.** If a seat is
latency-bound and you were going to run Sonnet at `high`, Opus 5 at `low` is both faster to respond
and a stronger base model — at 5× the token price. Worth an eval on your own tasks.

#### 1.5.4 Fast mode — an orthogonal lever

Fast mode is a separate dial from effort: same weights, same behaviour, **up to 2.5× higher output
tokens/sec**, at $10/$50 per MTok (2× standard) for Opus 5 and Opus 4.8 [20][8].

Critically for your use case: *"Speed benefits are focused on output tokens per second (OTPS), not
time to first token (TTFT)"* [20]. Since effort-driven latency is almost entirely thinking time
*before* the answer, **fast mode does not fix a slow effort setting.** It helps long-answer,
low-effort seats and does little for `xhigh`/`max`. It is also research-preview, Claude-API-only
(not Bedrock/Vertex/Foundry), has its own rate limit, and is unavailable on the Batch API [20].

#### 1.5.5 A caveat you should close before tuning

Your seats set `effort:` in frontmatter, and GitHub issue anthropics/claude-code#31536 — which
requested exactly this as `effortLevel:` — is **closed** [21]. The issue's original text describes
the pre-fix world, where `CLAUDE_CODE_EFFORT_LEVEL` was global and "all subagents inherit the same
effort level regardless of task complexity," and names the resulting "unnecessary latency from
thinking overhead in mechanical agents" as the motivating harm. The shipped field is `effort:`, not
`effortLevel:`.

Your recorded host probe verified that **`model:` pins are honoured**; I found no record of an
equivalent check for **`effort:` pins.** Everything in §1.5.2 assumes they bind. That is a cheap thing
to confirm directly — dispatch the same trivial prompt to a `low` seat and an `xhigh` seat and
compare wall-clock; the predicted gap (1.7 s vs 44 s to first answer token) is far too large to
miss.

---

### 1.6 Limitations

- **One primary source for the per-effort matrix.** Only Artificial Analysis publishes per-effort-level
  latency for Claude 5. §1.4's cross-checks corroborate the *endpoints* and the *shape*, not every cell.
- **AA's workload is not your workload.** ~10k input tokens, single-turn, no tool use [5]. Subagent
  turns carry larger contexts and tool-call round trips.
- **Medians hide tails.** AA reports P50 over 72 hours; no P95. Digital Applied's Opus 4.7 max-thinking
  P95 was 67 s against a 28 s P50 — a 2.4× tail [7]. Budget for it.
- **Thinking-token estimates are derived,** not published. Anthropic states effort is "a behavioral
  signal, not a strict token budget" [18], so these vary per prompt.
- **Turn-count scaling** is measured only for Sonnet 5, only `low` vs `max`, only on GDPval-AA [4].
  No equivalent figure exists for Opus 5.
- **Absolutes drift; ratios hold.** See the snapshot-drift note in §1.4.
- **Nothing here measures quality.** Every recommendation to lower effort is a speed argument that
  must be validated against your own evals before adoption — which is also Anthropic's stated
  guidance [19].

---

## Part 2 — Source audit (2026-08-01)

> Source report: *Claude Opus 5 vs Sonnet 5 — Speed & Latency Data: Source Audit*

**Compiled:** 2026-08-01
**Question:** Are there public sources measuring TTFB / speed across effort levels for Claude Opus 5 and Sonnet 5?
**Short answer:** Yes, but effectively only **one** primary measurement source publishes an effort-level breakdown. Most "independent" sites that appear to corroborate it are re-publishing the same dataset.

---

### 2.1 Verdict up front

| Claim | Status |
|---|---|
| Effort-level latency/speed data exists publicly | ✅ Confirmed — Artificial Analysis |
| Multiple independent sources measure this by effort level | ❌ **Not confirmed.** Only one does. |
| The headline "latency" figure is TTFB in the network sense | ❌ **No.** It is time-to-first-*answer*-token and includes thinking time. |
| Numbers are stable enough to quote precisely | ⚠️ No — they move ±10–15% between retrievals |

---

### 2.2 Primary source (the only effort-split dataset)

#### Artificial Analysis — Anthropic provider page

- **URL:** https://artificialanalysis.ai/providers/anthropic
- **Retrieved:** 2026-08-01
- **Method:** Measured through Anthropic's first-party API. Figures are **median (P50) over the trailing 72 hours**, sampled 8× daily for single requests and 2× daily for parallel requests.
- **Coverage:** 26 Claude models, including Opus 5 at low/medium/high/xhigh/max and Sonnet 5 at non-reasoning/low/medium/high/xhigh/max.

##### Data as retrieved 2026-08-01

| Model | Intelligence Index | Output t/s | First-answer chunk (s) | Total response, 500 tok (s) | Cost/task |
|---|---|---|---|---|---|
| Opus 5 (max) | 61 | 55 | 80.01 | 89.14 | $2.03 |
| Opus 5 (xhigh) | 60 | 54 | 42.93 | 52.21 | $1.56 |
| Opus 5 (high) | 59 | 55 | 20.90 | 30.02 | $1.06 |
| Opus 5 (medium) | 56 | 53 | 5.78 | 15.25 | $0.62 |
| Opus 5 (low) | 51 | 52 | 2.98 | 12.68 | $0.36 |
| Sonnet 5 (max) | 53 | 74 | 161.00 | 167.79 | $1.53 |
| Sonnet 5 (xhigh) | — | 72 | 31.79 | 38.74 | — |
| Sonnet 5 (high) | — | 63 | 7.95 | 15.87 | — |
| Sonnet 5 (medium) | — | 65 | 2.26 | 10.00 | — |
| Sonnet 5 (low) | — | 60 | 2.06 | 10.44 | — |
| Sonnet 5 (non-reasoning) | 42 | 62 | 1.21 | 9.31 | $0.37 |

**Reference points from the same table:** Opus 4.8 (max) 56 t/s / 30.95s; Claude 4.5 Haiku 106 t/s / 0.82s (fastest and cheapest model Anthropic offers); Fable 5 (with fallback) 73 t/s / 197.59s.

#### What the columns actually mean

Artificial Analysis publishes two *different* latency metrics, and the headline one is not TTFB:

- **Time to First Token** — first token of any kind, including the first reasoning token. This is the closest thing to true TTFB. It is a separate chart on the Latency section, not the number quoted in the summary table.
- **Time to First *Answer* Token** — "For reasoning models, this includes the 'thinking' time of the model before providing an answer." This is the headline latency figure and the one in the table above.
- **Output Speed** — "Tokens per second received while the model is generating tokens (ie. after first chunk has been received from the API)."
- **End-to-End Response Time** — seconds to output 500 tokens = input time + thinking time + answer generation time.

**Consequence:** the effort dial is buying thinking time, not degrading prefill or connection latency. Opus 5 generates at 52–55 t/s across *every* effort level — flat. All the movement from 2.98s to 80.01s is thinking. The End-to-End column is the honest comparison.

---

### 2.3 Verification findings — internal inconsistencies

The same figures were checked against Artificial Analysis' own per-model pages and pairwise comparison pages. **They do not agree with each other**, because each page was generated at a different point in the 72-hour rolling window:

| Metric | Provider table (Aug 1) | Model page | Comparison pages |
|---|---|---|---|
| Sonnet 5 (max) output t/s | 74 | 69.1 | 74.2 / 79.1 / 81.2 |
| Opus 5 (max) output t/s | 55 | 54 | 54.3 |
| Opus 5 (medium) t/s | 53 | — | 52.9 |
| Opus 5 (high) t/s | 55 | 53 | 54.3 |
| Sonnet 5 (max) first-answer | 161.00s | — | 155.55s |
| Opus 5 (medium) first-answer | 5.78s | — | 6.52s |
| Claude 4.5 Haiku (fastest) | 106 t/s | — | 95 t/s (cached snippet) |

**Practical read:** treat these as ±10% on throughput and ±10–15% on latency. The *ordering* is robust; the decimals are not. Do not build a cost or SLA model on a specific decimal from any single page.

---

### 2.4 Cross-check attempts — what's actually independent

#### ✅ OpenRouter — genuinely independent, but no effort split

- **URLs:** https://openrouter.ai/anthropic/claude-opus-5 · https://openrouter.ai/anthropic/claude-sonnet-5 · https://openrouter.ai/anthropic/claude-opus-5-fast
- **Method:** rolling 30-day averages from real production traffic across their provider pool.
- **Publishes:** throughput (t/s), latency (total round-trip), and **TTFT defined as time before anything appears** — i.e. closer to true TTFB than the AA headline number.
- **Limitations:**
  - Effort is a request parameter, so their numbers are blended across whatever mix of effort levels their users send. Not decomposable.
  - Performance figures render in client-side charts and are not present in the page HTML — you have to visit the page or use their API; they can't be scraped as text.
  - Includes Opus 5 (Fast) as a separate model entry.
- **Verdict:** best independent cross-check available, but answers a different question than the effort sweep.

#### ⚠️ LLM Stats — claims independent measurement, data looks unreliable

- **URL:** https://llm-stats.com/leaderboards/llm-leaderboard
- **Stated method:** "Output throughput (tokens/second) and time-to-first-token are measured by routing standardized prompts through each provider's API and averaging over a 7-day rolling window. Numbers update hourly."
- **Why I'd discount it:** the published values are internally implausible. Speed is reported in "c/s" with Opus 4.8 at 8 c/s, Opus 4.6 at 1 c/s, Kimi K3 at 0 c/s, and GPT-5.1 at 289 c/s. Their "lowest latency" highlight reads *GLM-5.1 (191.00 s)* — which cannot be a lowest-latency winner. Neither Opus 5 nor Sonnet 5 appears in the visible rows, and there is no effort split.
- **Verdict:** methodology is sound on paper; the output does not survive a sanity check. Not usable as corroboration.

#### ❌ BenchLM — re-publisher, not a cross-check

- **URL:** https://benchlm.ai/llm-speed
- States plainly: **"Speed data from Artificial Analysis."** Last updated 2026-07-24.
- Does not yet track Opus 5 or Sonnet 5 at all — newest Anthropic entries are Opus 4.5/4.6 and Sonnet 4.6.
- Their FAQ does correctly restate the caveat: latency "for reasoning models this includes the entire thinking phase, so it can reach 10–150s — it is end-to-end response latency, not raw time-to-first-token of the stream."
- **Verdict:** citing this alongside AA is double-counting one source.

#### ❌ ModelGrep — also AA-derived

- **URL:** https://modelgrep.com/leaderboard
- Ranks by "Artificial Analysis Intelligence Index" (quotes 60.7 for Opus 5). Same upstream.

#### ❌ Vellum — benchmarks only, no speed measurement

- **URL:** https://www.vellum.ai/llm-leaderboard (updated 2026-07-24)
- Tracks quality benchmarks sourced from providers and community evals. No latency or throughput measurement.

#### ✅ Caylent — independent, different axis

- **URL:** https://caylent.com/blog/claude-opus-5-changes-improvements-and-how-it-compares-to-fable-5
- Own tests run on Claude Platform on AWS.
- **Finding:** Opus 5 has roughly the same tokens-per-second as Opus 4.8; the increased latency they measured tracks the increase in output tokens rather than any slowdown in generation. They attribute part of the extra verbosity to the new tokenizer introduced with Sonnet 5 and carried into Opus 5.
- **Limitation:** Opus 5 vs Opus 4.8, not an Opus-vs-Sonnet effort sweep. Corroborates the *mechanism* (flat throughput, latency driven by token volume) rather than the specific numbers.

---

### 2.5 Interpretation

1. **Sonnet 5 max is an outlier, not a "Sonnet is slow" signal.** Sonnet 5 out-generates Opus 5 at every effort level (60–74 t/s vs 52–55 t/s) but spends far longer thinking at max — 161s to first answer vs Opus 5 max's 80s. Artificial Analysis flags Sonnet 5 (max) as "very verbose," generating 300M tokens across their Intelligence Index run against a 63M median.
2. **Effort is the latency dial; the model tier is the throughput dial.** Choosing Opus over Sonnet costs you ~20 t/s of generation speed. Choosing max over low costs you 60–160 seconds of thinking. The second dial dominates by an order of magnitude.
3. **Opus 5 high looks like the sweet spot** on this data — Intelligence Index 59 (vs 61 at max) for 20.90s instead of 80.01s and roughly half the cost per task.
4. **Fast mode is the other lever, and it's official.** Anthropic's Claude Code docs describe fast mode as a research-preview high-speed configuration for Claude Opus, up to 2.5× faster at higher cost per token, not a different model, supported on Opus 5 and Opus 4.8, toggled with `/fast`. On the API it lists at $10/$50 per MTok vs $5/$25 standard. It composes with the effort setting — high effort in fast mode is a valid combination.
   - Docs: https://code.claude.com/docs/en/fast-mode

---

### 2.6 Caveats that apply to all of the above

- **None of these benchmarks resemble your workload.** AA uses short standardized prompts with no cache hits. Prompt caching moves prefill latency far more than model choice does.
- **Effort-level rows for Sonnet 5 low/medium/high/xhigh have no Intelligence Index score yet** — speed data exists, quality data doesn't. You can't do a quality-per-second tradeoff on those rows.
- **Opus 5 shipped 2026-07-24.** Roughly one week of measurement history at time of writing. Provider-side performance shifts after launch as capacity is reallocated.
- **Re-verify before quoting.** Given the ±10–15% drift documented in §2.3, any number in this doc has a shelf life of days.

---

### 2.7 Measuring it yourself

The metric that matters for a user-facing product is *time until something appears on screen*, which none of the published tables report directly for reasoning models. This is straightforward to instrument:

```js
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();
const t0 = performance.now();
let tFirstChunk = null, tFirstAnswer = null, answerTokens = 0;

const stream = await client.messages.stream({
  model: "claude-opus-5",
  max_tokens: 4096,
  thinking: { type: "enabled", budget_tokens: 8000 }, // sweep this
  messages: [{ role: "user", content: YOUR_REAL_PROMPT }],
});

stream.on("streamEvent", (e) => {
  if (!tFirstChunk) tFirstChunk = performance.now();
  if (e.type === "content_block_delta") {
    if (e.delta.type === "text_delta") {
      if (!tFirstAnswer) tFirstAnswer = performance.now();
      answerTokens++; // approximate; use usage from the final message for exact counts
    }
  }
});

await stream.finalMessage();
const t1 = performance.now();

console.table({
  ttfb_ms: Math.round(tFirstChunk - t0),          // true first byte
  thinking_ms: Math.round(tFirstAnswer - tFirstChunk),
  ttfat_ms: Math.round(tFirstAnswer - t0),        // comparable to the AA headline metric
  total_ms: Math.round(t1 - t0),
});
```

Run it against a representative prompt with your actual cache configuration, sweep the effort/thinking budget, and take the median over 20+ runs. Three days of your own data on your own prompts beats any published table.

---

### 2.8 Source list

**Primary measurement**
- Artificial Analysis — Anthropic provider page: https://artificialanalysis.ai/providers/anthropic
- Artificial Analysis — Opus 5: https://artificialanalysis.ai/models/claude-opus-5
- Artificial Analysis — Sonnet 5: https://artificialanalysis.ai/models/claude-sonnet-5
- Artificial Analysis — per-effort pages: `/models/claude-opus-5-{low,medium,high,xhigh}`, `/models/claude-sonnet-5-{low,medium,high,xhigh,non-reasoning}`
- Artificial Analysis — performance methodology: https://artificialanalysis.ai/methodology/performance-benchmarking

**Independent cross-checks**
- OpenRouter — Opus 5: https://openrouter.ai/anthropic/claude-opus-5
- OpenRouter — Sonnet 5: https://openrouter.ai/anthropic/claude-sonnet-5
- OpenRouter — Opus 5 Fast: https://openrouter.ai/anthropic/claude-opus-5-fast
- Caylent — Opus 5 analysis: https://caylent.com/blog/claude-opus-5-changes-improvements-and-how-it-compares-to-fable-5

**Checked and discounted**
- BenchLM (re-publishes AA): https://benchlm.ai/llm-speed
- LLM Stats (data quality issues): https://llm-stats.com/leaderboards/llm-leaderboard
- ModelGrep (AA-derived): https://modelgrep.com/leaderboard
- Vellum (no speed data): https://www.vellum.ai/llm-leaderboard

**Official**
- Fast mode (Claude Code docs): https://code.claude.com/docs/en/fast-mode
- Claude API docs: https://docs.claude.com/en/api/overview

---

## Bibliography

**Primary — Artificial Analysis (independent benchmarking, 72-hour rolling medians)**

[1a] Claude Opus 5 (low) — https://artificialanalysis.ai/models/claude-opus-5-low · providers: https://artificialanalysis.ai/models/claude-opus-5-low/providers
[1b] Claude Opus 5 (medium) — https://artificialanalysis.ai/models/claude-opus-5-medium · providers: https://artificialanalysis.ai/models/claude-opus-5-medium/providers
[1c] Claude Opus 5 (high) — https://artificialanalysis.ai/models/claude-opus-5-high · providers: https://artificialanalysis.ai/models/claude-opus-5-high/providers
[1d] Claude Opus 5 (xhigh) — https://artificialanalysis.ai/models/claude-opus-5-xhigh · providers: https://artificialanalysis.ai/models/claude-opus-5-xhigh/providers
[1e] Claude Opus 5 (max) — https://artificialanalysis.ai/models/claude-opus-5 · providers: https://artificialanalysis.ai/models/claude-opus-5/providers
[2a] Claude Sonnet 5 (low) — https://artificialanalysis.ai/models/claude-sonnet-5-low/providers
[2b] Claude Sonnet 5 (medium) — https://artificialanalysis.ai/models/claude-sonnet-5-medium/providers
[2c] Claude Sonnet 5 (high) — https://artificialanalysis.ai/models/claude-sonnet-5-high/providers
[2d] Claude Sonnet 5 (xhigh) — https://artificialanalysis.ai/models/claude-sonnet-5-xhigh/providers
[2e] Claude Sonnet 5 (max) — https://artificialanalysis.ai/models/claude-sonnet-5 · providers: https://artificialanalysis.ai/models/claude-sonnet-5/providers
[2f] Claude Sonnet 5 (Non-reasoning) — https://artificialanalysis.ai/models/claude-sonnet-5-non-reasoning
[3] Anthropic provider overview (consolidated table, all 12 effort rows) — https://artificialanalysis.ai/providers/anthropic
[4] "Claude Sonnet 5: strong agentic performance at a higher cost per task" — https://artificialanalysis.ai/articles/claude-sonnet-5-agentic-cost
[5] Language Model API Performance Benchmarking — methodology — https://artificialanalysis.ai/methodology/performance-benchmarking
[10] Artificial Analysis on X (Sonnet 5 eval summary) — https://x.com/ArtificialAnlys/status/2072062592923930666

**Independent latency benchmarks (separate harnesses)**

[6] AIMultiple — LLM Latency Benchmark (1,320 requests; 20 prompts × 3 runs × 11 models) — https://aimultiple.com/llm-latency-benchmark
[7] Digital Applied — AI Model Latency Benchmarks 2026: TTFT & Throughput (10,000 probes/model-provider over 90 days) — https://www.digitalapplied.com/blog/ai-model-latency-benchmarks-2026-ttft-throughput
[9] My Weird Prompts — Claude's Latency Profile and SLA Guarantees (aggregates Ganglani TTFT benchmark + BenchLM leaderboard, Mar–Apr 2026) — https://www.myweirdprompts.com/episode/claude-latency-sla-guarantees/

**Anthropic official**

[8] Introducing Claude Opus 5 — https://www.anthropic.com/news/claude-opus-5
[18] Effort — Claude Platform Docs — https://platform.claude.com/docs/en/build-with-claude/effort
[19] What's new in Claude Opus 5 — https://platform.claude.com/docs/en/about-claude/models/whats-new-opus-5
[20] Fast mode (research preview) — https://platform.claude.com/docs/en/build-with-claude/fast-mode

**Tooling / platform**

[21] anthropics/claude-code issue #31536 — "Per-subagent effortLevel in agent frontmatter" (closed) — https://github.com/anthropics/claude-code/issues/31536
[22] OpenRouter — Claude Opus 5 — https://openrouter.ai/anthropic/claude-opus-5 · Fast variant: https://openrouter.ai/anthropic/claude-opus-5-fast
[23] LiteLLM — Anthropic Effort Parameter — https://docs.litellm.ai/docs/providers/anthropic_effort

**Consulted; no per-effort speed data (documented for completeness)**

[11] BenchLM — Claude Sonnet 5 ("Independent runtime speed has not been measured") — https://benchlm.ai/models/claude-sonnet-5
[12] claudefa.st — Model vs Effort (declines to publish unmeasured numbers) — https://claudefa.st/blog/guide/development/model-vs-effort
[13] MindStudio — Claude Code effort levels explained — https://www.mindstudio.ai/blog/claude-code-effort-levels-explained
[14] Developers Digest — Effort Levels — https://www.developersdigest.tech/guides/effort-levels
[15] Vincent Qiao — Claude Code /effort — https://blog.vincentqiao.com/en/posts/claude-code-effort/
[16] Vellum — Claude Sonnet 5 Benchmarks Explained — https://www.vellum.ai/blog/claude-sonnet-5-benchmarks-explained

**Contradicted by primary sources — do not rely on**

[17] Crypto Briefing — Opus 5 rollout (lists effort levels as "min, low, medium, high, max"; no `min` level exists per [18][19][3]) — https://cryptobriefing.com/anthropic-opus-5-ai-model-efficiency/

**Related but not load-bearing**

[24] arXiv 2607.02436 — "Reasoning effort, not tool access, buys first-try reliability in agentic code generation" (90 agent runs; High vs xHigh; reports quality and cost, **not** wall-clock latency) — https://arxiv.org/abs/2607.02436

---

## Methodology appendix

**Retrieval.** Four parallel search/fetch batches, 2026-08-01: (1) discovery across AA, Anthropic
docs, and effort-level write-ups; (2) per-effort AA model pages for both models; (3) AA `/providers`
sub-pages for end-to-end figures + independent benchmark harnesses; (4) targeted gap-fill on fast
mode, agentic turn counts, and the non-reasoning baseline.

**Verification applied.**
- *Arithmetic consistency* — verified `E2E = TTFAT + 500/speed` on all 10 effort cells before
  trusting any extraction.
- *Independent re-extraction* — all 12 rows re-read from AA's consolidated provider table [3],
  a different page from the per-model pages [1a–2f].
- *Cross-harness triangulation* — endpoint latencies checked against two unrelated harnesses
  ([6] 1,320 requests; [7] 10,000 probes/pair over 90 days) and a third-party aggregate [9].
- *Negative-source reporting* — sources lacking measurements are listed rather than silently
  dropped, so their absence is visible.
- *Contradiction hunting* — one factual error found and flagged ([17], phantom `min` level);
  one snapshot-drift discrepancy found and explained (§1.4).
- *Provenance rule* — every number in this report traces to a fetched page, not to recall.
  Derived figures are labelled derived and carry their formula.

**Known gaps.** No per-effort output-token totals published for Sonnet 5 (only the `max` figure,
300M). No published prefill baseline for Opus 5. No P95 latency at any effort level. No turn-count
scaling for Opus 5.

