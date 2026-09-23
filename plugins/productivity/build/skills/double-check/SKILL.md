---
name: double-check
description: Adversarially review the work just done, apply the findings that hold up, verify the fixes
argument-hint: "[optional context or focus]"
disable-model-invocation: true
---

# Double-check

One adversarial review of work that already exists, then one check that the agreed fixes landed.
Two subagents, two rounds, stop.

Both subagents exist for measured reasons. A session cannot reliably find fault in what it just
produced — asked to self-correct without outside signal, models defend their own choices and the
output gets worse. And a session that simply applies whatever a critic says gets worse too:
challenged on an answer, models abandon correct ones about half the time. So the critic never sees
your reasoning, and you never adopt a finding you have not checked yourself.

## Hard rules

These bind this run from invocation to the final report. A later, direct instruction from the user
governs itself.

- **NEVER produce the work being checked.** Nothing to check yet → say so and stop.
- **NEVER run a second critic pass.** One critic, one verifier, done. A verifier FAIL is fixed, not
  re-reviewed.
- **NEVER hand a subagent your reasoning** — not why you chose this approach, not what you already
  considered, not what you think it will find. Files and criteria only.
- **NEVER accept a finding you have not confirmed against the artifact yourself.**
- **NEVER change anything no accepted finding named.** An unrequested improvement is a defect this
  command introduced.
- **NEVER report done with an accepted finding unfixed**, and never quietly downgrade one to make
  the report clean.

## Step 0 — Fix what is being checked

Read the user's context for this run, which may be empty. It can name the target, add criteria, or
point at a specific worry:

$ARGUMENTS

That slot is the user speaking. Where it names a target, a standard, or a worry, it outranks what
you would have inferred: use it as given, and treat anything it does not cover as still yours to
settle below.

Settle three things before dispatching anything. The critic reads files; it cannot read this
conversation.

- **Artifact** — concrete paths. Uncommitted work: `git status --short` and `git diff --stat` name
  it. Committed this session: the commit range. Work that exists only as text in this conversation
  — a plan, an answer, a design: write it to a file first and say where you put it.
- **Standard** — what this has to be right about, in one or two lines. Take it from the user's
  context above, else from the artifact's own stated purpose, else from the task that produced it.
  Unstated, the critic invents its own bar and the whole round is spent arbitrating against a
  standard nobody set.
- **Scope** — what is in, and what is deliberately out. Name the out-of-scope parts; unnamed, they
  come back as findings.

Nothing produced yet → report that and stop. Producing it first is not this command's job.

## Step 1 — One critic, fresh context

Dispatch a single `crew:deep` subagent. That tier because recall is the whole job here: Step 2
catches a false positive cheaply, nothing catches a miss, and this run gets exactly one critic. Never
`crew:exhaustive`; on review work the top rung finds *fewer* real defects and produces far more
nitpicks.

Hand it the paths, the standard, and the scope, and this brief:

> Review an artifact you did not produce and do not own. Read <paths> and try to break them
> against <standard>. In scope: <scope>. Out of scope: <out>.
>
> Report each finding on one line:
> `SEVERITY | file:line | what is wrong | the smallest fix`
>
> - **MAJOR** — wrong, broken, or violates a rule the standard states. Must be fixed.
> - **MEDIUM** — materially degrades fitness for the stated purpose.
> - **MINOR** — polish.
>
> Cover the scope rather than picking highlights, and do not soften anything inside it. Carry your
> own confidence on each finding. Name what you could not check. For anything newly added,
> steelman leaving it out — argue it should not exist. **Finding nothing is a valid result**: say
> so plainly rather than promoting a preference to a MEDIUM. Review only — never edit the
> artifact, never draft a replacement, never propose a rewrite.

Give it nothing beyond that. Not your rationale, not the trade-offs you weighed, not the parts you
already know are weak.

## Step 2 — Rule on every finding

This step decides whether the run helps or hurts. Do it before touching a file.

Take each MAJOR and MEDIUM and confirm the claim yourself — read the cited line, run the command,
check the actual behavior. Then accept or reject it, and print the ruling:

| # | Sev | Finding | Ruling | Why |
|---|-----|---------|--------|-----|

Reject when the critic misread the artifact, when it applied a standard that is not the standard,
when the point is real but out of scope, when you cannot confirm it against the artifact either
way, or when the fix costs more than the defect. "The critic said so" is not a reason to accept,
and neither is wanting a clean table.

MINOR findings go in the table and are not acted on.

**Rejecting everything is a legitimate outcome.** Nothing accepted → print the table, say the work
stands, stop. No fix step, no verification.

## Step 3 — Apply only what you accepted

The smallest change that resolves each accepted finding. Do not refactor around it, do not tidy
what you notice on the way, do not fix things no finding named.

## Step 4 — One verifier, fresh context

Dispatch a single `crew:balanced` subagent. Half this brief is a handed-over checklist, but the other
half is the open-ended collateral-damage sweep, and a two-part brief is where the rung below thins
out.

Give it this brief:

> Check <paths> against the list below of changes that were supposed to be made. For each, one
> line: `PASS` / `FAIL` / `CANNOT CHECK`, with `file:line` evidence — the line that settles it.
>
> <one line per accepted finding, and what was changed for it>
>
> Then, separately: did these edits break, contradict, or delete anything around them? Tag each as
> MAJOR (wrong or broken), MEDIUM (materially worse at its stated purpose), or MINOR (polish).
>
> Check only this list and that question. Do not review the artifact at large and do not raise
> preferences. Never edit anything.

## Step 5 — Close it out

Fix what came back FAIL, plus any MAJOR the verifier found in the edits themselves. **That is the
last change this command makes** — no third dispatch, no re-critique, nothing noticed along the
way.

A FAIL that cannot be fixed without reopening the design stops here: hand it to the user with the
specific decision it needs.

## Final output

1. One line — what was checked, against what standard.
2. The ruling table from Step 2.
3. What changed, by file.
4. The verifier's result, and anything still open.
