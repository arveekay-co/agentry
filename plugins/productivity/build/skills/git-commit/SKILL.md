---
name: git-commit
description: Writes a Conventional Commits message from the currently staged changes and runs git commit. Use when the user asks to commit, says "commit this", "commit the staged changes", "write a commit message", "commit to git" or otherwise wants staged work committed.
context: fork
agent: crew:balanced
background: false
argument-hint: "[extra context, e.g. Closes #42]"
allowed-tools:
  - Bash(git diff --cached *)
  - Bash(git log --oneline *)
  - Bash(git rev-parse -q --verify MERGE_HEAD)
  - Bash(git show *)
  - Bash(git commit --cleanup=whitespace -F - *)
disallowed-tools:
  - Edit
  - Write
  - NotebookEdit
  - Read
  - Grep
  - Glob
  - WebFetch
  - WebSearch
  - Agent
  - Skill
  - AskUserQuestion
---

# git-commit

Commit what is already staged, with a message drafted from the staged diff.

## Hard rules

These bind this skill's own run, from invocation to the reported commit. A later, direct
instruction from the user governs itself.

- **NEVER stage anything.** No `git add`, `git rm`, `git mv`, `git stash`, `git commit -a`. The
  index belongs to the user; commit it exactly as found.
- **NEVER amend, rewrite, or push.** No `git commit --amend`, no `--no-verify`, no `git push`.
- **NEVER pause for approval of the message.** Draft it, commit it, report it.
- **NEVER fetch commit conventions at runtime.** The rules in Step 3 are the only source — not a
  web page, not another file in this repo.
- **NEVER self-heal a failed git command.** Print the error verbatim, stop, let the user decide.
  Step 1's log read is the single exception, and it is labelled there.
- **NEVER let unstaged or untracked files shape the message.** They are not in the commit.

The frontmatter narrows the tools this skill reaches for; the commands in Steps 1–4 are the only
pre-approved ones. If a command is denied, report it verbatim and stop.

## Step 1 — Confirm something is staged

```bash
git diff --cached --stat
```

Empty output → check for an interrupted merge:

```bash
git rev-parse -q --verify MERGE_HEAD
```

If that succeeds, a merge is waiting to be recorded and a plain `git commit` will use git's own
prepared message. Report that and stop.

Otherwise report exactly this and stop:

> Nothing is staged. Stage what you want committed (`git add`, `git rm`, `git mv`) and re-run.

Staging it yourself to unblock the commit is never the answer.

With something staged, read the recent subjects:

```bash
git log --oneline -15
```

Optional context, wanted for two things: the scope names this repo already uses, and the uniqueness
check in Step 3. **This is the one command whose failure does not stop the run** — a repo with no
commits yet has no log, and that is fine. Continue without it. Do not imitate its wording either;
Step 3 outranks anything you see there.

## Step 2 — Read the staged change

When Step 1's summary is large enough that a full diff would be truncated rather than read —
roughly 500 changed lines and up — skip the command below and work from that summary plus
`git diff --cached -- <path>` on the files carrying the behavioral change.

Otherwise:

```bash
git diff --cached --no-color --no-ext-diff --find-renames
```

This is exactly what `git commit` will record: adds, edits, deletions, renames. For a binary
file, the `Binary files … differ` marker is the whole story — no hex dump.

To see a whole file as staged, use `git show :<path>`. The working tree is not the index: a file on
disk can hold changes this commit will not contain.

## Step 3 — Draft the message

Every **MUST** below is binding. Every **SHOULD** is the default — depart from one only when this
commit gives you a reason, and never depart from a MUST. A direct instruction from the user
overrides a format rule where it plainly says so; it never relaxes the Hard rules.

### This commit

Describe the staged set as it stands. Do not propose splitting it into several commits.

Author-supplied context for this commit, which may be empty:

$ARGUMENTS

That slot is the user speaking, and beyond it only a project instruction file reaches this skill —
no conversation does. A reason, an issue reference, or a trailer given there outranks your own
inference: apply it exactly as written.

Draft in this order: type → scope → subject → body (only if the rules call for one) → footers.
Then go straight to Step 4. Do not print the rules or a conformance check.

### Who you are writing for

One reader settles every wording question below: **a competent colleague who has long since
forgotten this work.** They meet this message in `git log`, in `git blame`, or mid-bisect, with no
memory of the discussion behind it.

- **MUST NOT** explain the language, the framework, the domain, or how to read a diff. They are
  competent, and that padding is what makes a message tedious to read.
- **MUST** name the problem, the prior behavior, and any identifier the reader needs to recognize
  the change. They have forgotten, and that omission is what makes a message useless.
- **MUST** be self-contained. Summarize what a ticket, a link, or a discussion establishes. A
  reference may support the explanation; it may never carry it.
- **MUST** stop at the rationale. Examples, code snippets, and implementation detail belong in the
  code or the tracker — the message explains the change, it does not demonstrate it.

### Shape

- **MUST** follow `<type>(<optional scope>)<optional !>: <description>`, then an optional body,
  then optional footers.
- **MUST** put exactly one blank line between subject and body, and between body and footers.
- **MUST** put a single space after the colon. The description starts lowercase unless its first
  word is a proper noun, acronym, identifier, or filename.
- **MUST NOT** end the subject with a period or any other terminal punctuation.
- **MUST NOT** use emoji prefixes. No Gitmoji.
- **SHOULD** keep the subject ≤ 72 characters, aiming for ~50. 72 is a hard ceiling.
- **SHOULD** wrap body lines at ~72 characters using real newlines — `git log` does not wrap at
  all. Do not wrap URLs or code blocks.
- **SHOULD** stay readable as plain text: no headings, tables, or emphasis markup that needs a
  renderer. Backticks around identifiers are fine and expected.

### Type

**MUST** be one value from this table, lowercase.

| Type | Meaning | When to use |
|---|---|---|
| `feat` | New feature | Adds user-visible capability. Triggers MINOR in SemVer. |
| `fix` | Bug fix | Corrects incorrect behavior. Triggers PATCH in SemVer. |
| `perf` | Performance | Improves speed / memory / throughput without changing behavior. |
| `refactor` | Refactor | Restructures code without behavioral change or fix. |
| `docs` | Documentation | Docs, comments, README, examples only. |
| `test` | Tests | Adds or fixes tests; no production-code change. |
| `build` | Build system | Build scripts, packaging, dependency manifests (npm, pip, cargo). |
| `ci` | CI config | CI pipelines, workflows, runners, deploy automation. |
| `chore` | Maintenance | Routine upkeep with no src / test / build impact (e.g. `.gitignore`, housekeeping). |
| `style` | Code style | Formatting / whitespace only — no logic change. Do NOT use for UI/visual changes; use `feat` or `fix` for those. |
| `revert` | Revert | Reverts a prior commit. Body MUST name the reverted commit in the form Footers requires, plus the reason. |

Use the most specific applicable type. If two apply, pick the higher-impact one — a perf
improvement that also refactors is `perf`.

### Scope

- **SHOULD** include a scope when the change is localized to a clear, named area: a package, module,
  subsystem, or surface. Omit it when the change spans the codebase or no single noun fits.
- **SHOULD** reuse a scope this repo already uses (Step 1's log) rather than coining a synonym for
  one that exists.
- **MUST NOT** invent a vague scope like `(misc)` or `(stuff)`.

### Subject

- **MUST** use imperative mood: "add", "fix", "rename" — never "added" / "adds" / "adding".
- **MUST** state *what* changed and, where it fits in the line, *why*. Never *how* — that binds the
  subject, and the diff already shows how. A body may state mechanism when the mechanism is the
  non-obvious part.
- **MUST** pass the uniqueness test: could another commit in this repo plausibly carry this same
  line? Check it against Step 1's log. If it could, add the distinguishing detail — the identifier,
  the symptom, the format, the version. A subject's job in a list is to let a reader pick *this*
  commit out of its neighbours.
- **MUST NOT** write a line from the left column. Write what the right column asks for.

| Instead of | Write |
|---|---|
| `update`, `change`, `improve`, `handle` | the operation performed: `batch`, `cache`, `escape`, `retry`, `extract` |
| `fix bug`, `fix issue`, `fix build` | the symptom fixed: `fix crash on empty payload` |
| `refactor <thing>` as the whole subject | the structural move: `extract`, `inline`, `split`, `rename` |
| `misc`, `cleanup`, `various changes` | the one change that matters most |
| `proper`, `better`, `weird`, `convenience` | the concrete property: `idempotent`, `UTC`, `paginated` |
| `This commit…`, `Update some files` | the change itself, with no preamble |
| a bare filename, or a ticket's own title | what changed in that file, or what this commit did specifically |
| `address review comments`, `as discussed`, `rebased` | what the code now does — never how the change came about |

- **SHOULD** prefer concise specifics over exhaustive enumeration when many trivial files change —
  "rename `foo` to `bar` across 14 call sites", not a 14-line file list.

### Body — whether to write one

- **SHOULD** include a body when the *why* is not obvious from the subject, when reviewing the
  change in isolation would leave intent unclear, or when several distinct changes are bundled.
- **SHOULD NOT** include a body when the reason is evident from the change itself: typo fixes,
  formatting, added tests, annotation changes, routine version bumps, pure renames. A dependency
  bump made *for* a reason — an advisory, a capability being adopted — does warrant one.

### Body — how to write one

- **MUST** open with the problem: what is wrong with the code as it stands, before the change.
  Then describe the change in imperative mood, as an instruction to the codebase. You do not need
  to write "Currently" — the opening is understood to describe the code without this change.
- **MUST** put the most important thing first, at every paragraph boundary. A reader stops at the
  first paragraph they do not care about, so nothing load-bearing sits below it. Where a commit
  mixes change types, behavior-affecting content (`feat`, `fix`, `perf`, behavioral `refactor`)
  comes before cosmetic content (`style`, `docs`, comments, renames, formatting).
- **MUST** hold one idea per paragraph or bullet. Prose paragraphs by default; a bullet list when
  the items are genuinely independent of each other.
- **SHOULD** mark before and after explicitly when behavior changes — "Previously, … Now, …" —
  rather than leaving the reader to infer it from tense. Where behavior changes these markers
  govern; elsewhere the problem statement carries the present tense on its own.
- **SHOULD** pick the *why* that fits the change: a fix states the error scenario and its user
  impact; a feature states the requirement or the external necessity that forced it; a quality
  change states the objective it serves.
- **SHOULD** quote the failure when fixing a reported one — the actual error line or message, so a
  future engineer greps the log for it and lands here. The line, not a whole traceback.
- **SHOULD** carry a number for a performance, memory, or size claim only when the staged diff or
  `$ARGUMENTS` supplies one, and name its non-obvious cost alongside it. Never estimate a figure;
  describe the change without claiming a magnitude instead.
- **SHOULD** name a side effect, a deliberate omission, or a known shortcoming when the diff or
  `$ARGUMENTS` shows one. Do not infer authorial intent that is not in front of you.

### Breaking changes

**MUST** mark a breaking change both ways, never just one: `!` immediately before the colon
(`feat(api)!: drop v1 endpoints`) **and** a `BREAKING CHANGE: <description>` footer giving the
break and the migration path.

### Footers

- **MUST** format footers as `Token: value` or `Token #value`. Multi-word tokens use `-` instead
  of spaces (`Co-authored-by`, `Signed-off-by`, `Reviewed-by`). `BREAKING CHANGE` is the sole
  uppercase-with-space exception.
- **MUST** reference a prior commit by its short hash *and* its subject in quotes —
  `4f2c1ab ("use libvirt reset for hard reboot")` — never a bare hash. This holds in the body and
  in a `Reverts` or `Fixes` line alike.
- **SHOULD** use footers for issue references (`Closes #123`, `Refs #456`, `Fixes #789`),
  co-authors (`Co-authored-by: Name <email>`), and breaking-change notes.
- **MUST NOT** add sign-off, reviewer, or DCO trailers on your own initiative. A trailer the user
  asks for is not your initiative: append it exactly as given and never drop it. Such a request
  reaches this skill through the `$ARGUMENTS` slot or a project instruction file.

### Worked examples

Two subjects that fail, and their repairs:

```
WEAK    fix(compute): fix missing import
        Which import, and why was it missing? The line would fit hundreds of commits.
STRONG  fix(compute): import `exception` in compute utils
```

```
WEAK    perf(api): improve query performance
        "improve" states a judgment, not a change, and no reader can audit it.
STRONG  perf(api): fetch accounts in one query instead of per row
```

A subject alone, where the change is its own explanation:

```
fix(reports): use UTC timestamps in generated reports
```

A full body — problem first and in present tense, the prior commit as hash *and* subject, the
literal error string a future engineer would grep for, the change in imperative mood, and no
explanation of what libvirt is:

```
fix(compute): require libvirt 0.9.7 or newer

The `reset` API adopted in 4f2c1ab ("use libvirt reset for hard
reboot") does not exist before libvirt 0.9.7, so a hard reboot on an
older host fails with `libvirtError: unsupported flags`.

Check the connection version when the compute service starts and
refuse to start on an older libvirt, rather than failing at the first
reboot.

Closes #1012689
```

A breaking change, with the before and after marked rather than implied:

```
feat(api)!: paginate the list endpoints

Unbounded list calls time out for large accounts.

Previously the list endpoints returned a bare array. They now return
`{items, nextCursor}`, where `items` holds the previous payload.

BREAKING CHANGE: list endpoints return `{items, nextCursor}` instead
of a bare array. Read `items` for the previous payload.
```

## Step 4 — Commit

Run exactly this form, with the drafted message between the markers:

```bash
git commit --cleanup=whitespace -F - <<'EOF'
<subject>

<body, if any>

<footers, if any>
EOF
```

Do not switch to `-m`, and do not escape characters inside the message.

On success git prints `[<branch> <short-sha>] <subject>`. Take the SHA and the subject for the
final output from that line, never from memory.

On failure — pre-commit hook, signing, anything — print git's output verbatim and stop. Retrying
with `--no-verify` is never the answer, and neither is quietly reshaping the message to get past
a hook.

## Final output

After a successful commit:

```
<short-sha> <subject>
```

Add a second line only when git's output reports something the user must act on, such as a hook
having rewritten files.
