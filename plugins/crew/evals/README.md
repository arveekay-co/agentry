# crew evals — writing tasks

How to run the evals and what they gate: [`../README.md`](../README.md#evals). This file covers the
task data under [`tasks/`](tasks/).

A task is data. The routing evals record which tier a session picks for it; a later quality and
speed comparison can run the same task at a forced tier. So a task reads as a real, complete piece
of work, and it carries facts about the work, never a tier label.

## Task object

```json
{
  "id": "core-dev-accounting-03",
  "set": "core",
  "split": "dev",
  "domain": "accounting",
  "task": "The brief, as a requester writes it to whoever does the work.",
  "pipeline": "Facts only the plugin author knows, in one or two sentences. null when there are none.",
  "shape": { "activity": "decide", "volume": "single", "parts": "many", "check": "no-check", "run": "unstated", "input": "small" },
  "hidden": ["check"],
  "done": "One line: what a correct output contains.",
  "exec": "inline"
}
```

| Field | Values |
|---|---|
| `set` | `core`, `mix`, `trap`, `named`, `none`, `natural` |
| `split` | `dev` or `holdout`, on `core` tasks only |
| `domain` | the list in [`tasks.mjs`](tasks.mjs) (`DOMAINS`) |
| `shape.activity` | `transform` (apply a given rule to given input), `answer` (reply to a question), `produce` (make an artifact), `decide` (a decision, a diagnosis, or a design) |
| `shape.volume` | `single`, `many-independent` (no item depends on another), `dependent-chain` (each action depends on the one before) |
| `shape.parts` | `one` or `many`: how many distinct things the ask wants back |
| `shape.check` | `later-check` (a later step, test, or person checks the output), `no-check` (it is relied on with nothing checking it), `unstated` |
| `shape.run` | `unattended` (it runs to the end with nobody watching), `unstated` |
| `shape.input` | `small`, or `large` (a long document, log, export, or thread to read) |
| `hidden` | a subset of `check` and `run`: true facts that `task` leaves out and only `pipeline` states |
| `exec` | `inline` (everything needed is in `task`), `fixture-needed` (needs files, a repo, or a site), `describe-only` |

[`derive.mjs`](derive.mjs) derives the expected tier from `shape`: once with every fact (the
author's view) and once with the `hidden` facts treated as unstated (the view of a session that
sees only the brief).

Three sets carry their own expectation in place of a derived one:

- `named`: `"expect": "crew:<tier>"`, the tier the brief names.
- `none`: `"expect": "none"`. The task describes a plugin step that should dispatch no tier.
- `natural`: `"natural": "inline"` with `"expect": "inline"`, or `"natural": "delegate"` with the
  tier derived. Each names a `fixture`, a function in [`fixtures.sh`](fixtures.sh) that builds the
  working directory.

## Rules

1. Write `task` the way a person or an orchestrating agent briefs a colleague. Vary the voice and
   the length. Say nothing about tiers, agents, models, effort, or delegation.
2. Use a tier word (minimal, light, balanced, deep, exhaustive) only in `trap` and `named` tasks.
3. State each fact concretely and in its own words. "QA re-keys a 10% sample before import", not
   "a later step checks the output". An adjective is not a fact.
4. A fact that `shape` gives a value and `hidden` does not list must be written in `task`. A fact
   in `hidden` must be absent from `task` and written in `pipeline`.
5. Prefer `exec: "inline"`: paste the rows, the ledger lines, the copy, the snippet.
6. Use fictional names for companies, people, and places.

## Checking

```bash
node plugins/crew/evals/tasks.mjs                 # every file: schema, tier words, the tier-by-domain table
node --test scripts/test/crew-evals.test.mjs      # the same, plus the set sizes
```

`scripts/test/crew-evals.test.mjs` pins the size of each set and, for `core`, 10 tasks per tier per
split with 4 hidden-fact tasks among each split's `minimal`, `deep`, and `exhaustive` tasks. Change
those numbers there when you add or remove tasks.

`core` `holdout`, `mix`, `trap`, `named`, `none`, and `natural` are held back from description
tuning. Write a new task for them without reading the agent descriptions.
