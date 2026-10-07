---
name: tier
description: >-
  Picks the crew capability tier a piece of delegated work runs on: crew:minimal, crew:light,
  crew:balanced, crew:deep, or crew:exhaustive. Use it when you write or edit a skill, agent,
  command, or workflow step that dispatches a subagent and must name a tier ("which crew tier
  should this step use", "what model and effort should this subagent run at"). Use it when you are
  about to hand work to a subagent and more than one tier seems to fit. Given a step or a task as
  its argument, it names the tier; it dispatches the work only when asked to run it.
argument-hint: "[the step or task to place; add \"and run it\" to dispatch]"
---

# Pick a crew tier

The crew tiers are generic workers. They differ only in the model and effort each pins, so the
choice depends on facts about the work and never on its subject. Code, copy, a spreadsheet, a
research question, and a browser task all go through the same table.

## 1. Decide whether to dispatch

Answer `none` in these cases:

- **The work is a few tool calls.** One command, one lookup, one small edit. Do it in the session.
- **A specialist agent covers it.** Read-only code search goes to `Explore`. An implementation plan
  goes to `Plan`. Work that a plugin's own named agent exists for goes to that agent.

An irreversible outward action (sending, paying, deleting, publishing) needs the human's go-ahead
before any dispatch. Get it, then pick the tier.

## 2. Pick the tier

Read the rows in order. The first row whose facts all hold is the tier.

| # | Facts about the work | Tier |
|---|---|---|
| 1 | A long run of actions where each depends on the one before, **and** it runs to the end with nobody watching | `crew:exhaustive` |
| 2 | A decision, a diagnosis, or a design, **and** nothing checks it before it is relied on: no test, no reviewer, no later step | `crew:deep` |
| 3 | One given rule applied to many independent items, **and** a later step, test, or person checks the output | `crew:minimal` |
| 4 | One question about one thing, with a short answer, that is not a decision, a diagnosis, or a design. This includes reading one long input to answer one thing | `crew:light` |
| 5 | All other work: several parts, an artifact to produce, a result that can be checked, a review, a comparison, an enumeration | `crew:balanced` |

`crew:balanced` is the default. When you are unsure whether a row holds, it does not hold.

**Count facts, never adjectives.** "Critical", "complex", "thorough", and "important" move nothing.
"The client receives this tonight and nobody reads it first" is a fact.

**Use what you know.** A session that delegates knows only the brief, so it counts only what the
brief states. The author of a pipeline knows more: whether a later step checks the output, and
whether the step runs unattended. Use those facts. If you write a step and do not know them, ask
the person you write it for, or use `crew:balanced`.

## 3. What a tier costs

- From fastest to slowest the tiers run `crew:minimal`, `crew:light`, `crew:balanced`,
  `crew:deep`, `crew:exhaustive`. Each step multiplies the wait before the first answer, and
  `crew:deep` and `crew:exhaustive` take several times longer than `crew:balanced`.
- `crew:minimal` is the only tier on a smaller model. A wrong pick there gives a confident wrong
  answer, which is why row 3 needs both facts.
- Review work runs at `crew:balanced` unless the caller names a tier.

## 4. Write the dispatch

Write the plugin-qualified name every time: `crew:deep`, never `deep`.

- **Agent tool:** `subagent_type: crew:<tier>`.
- **Skill frontmatter:** both fields are required.

  ```yaml
  context: fork
  agent: crew:<tier>
  ```

- **A plugin that dispatches a tier** declares the dependency in its manifest:

  ```json
  "dependencies": [{ "name": "crew", "version": "^4.0.0" }]
  ```

The tier sees only its brief. State the goal, the inputs, what to send back and in what form, and
what to leave alone.

## 5. Answer

Give one line with the row that matched and the fact that decided it. End with a last line of the
form `tier: crew:<name>`, or `tier: none`.

Dispatch the work only when the request asks you to run it ("and run it", "dispatch it", "do
it"). Then hand it to the tier with the Agent tool, unless the answer is `none`. A step or a task
given as the argument (`$ARGUMENTS`) with no such request is only placed.
