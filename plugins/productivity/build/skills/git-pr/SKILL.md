---
name: git-pr
description: Opens a pull request for the current branch, with a Conventional Commits title and a structured description drafted from the commits and the diff. Infers the base branch from commit topology — the branch this one was cut from, not `main` by default — and takes an explicit base as an argument. Stops and links the PR when one is already open.
disable-model-invocation: true
context: fork
agent: crew:balanced
background: false
argument-hint: "[base-branch] [--update|--new] [--ready] [extra context, e.g. Closes #42]"
allowed-tools:
  - Bash(git rev-parse *)
  - Bash(git symbolic-ref *)
  - Bash(git for-each-ref *)
  - Bash(git merge-base *)
  - Bash(git rev-list *)
  - Bash(git log *)
  - Bash(git show *)
  - Bash(git diff *)
  - Bash(git status --porcelain=v1)
  - Bash(git remote)
  - Bash(git push --set-upstream *)
  - Bash(gh repo view *)
  - Bash(gh pr list *)
  - Bash(gh pr create *)
  - Bash(gh pr edit *)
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

# git-pr

Open a pull request for the current branch, into the branch it was cut from, with a title and
description drafted from the commits and the diff that separate the two.

## Hard rules

These bind this skill's own run, from invocation to the reported PR URL. A later, direct
instruction from the user governs itself.

- **NEVER rewrite history or move a ref.** No `commit`, `rebase`, `reset`, `merge`, `cherry-pick`,
  `revert`, `stash`, `tag`, `branch -d`, `checkout -B`, and nothing carrying `--force`.
- **NEVER push anything but the current branch to its own name on the remote.** Step 6's push is the
  only one. The base branch is read, never written.
- **NEVER pause for approval of the draft.** Draft it, open it, report it. Step 3's already-open PR
  is the one place this run stops to let the user choose.
- **NEVER merge, close, review, or comment on a pull request**, and never edit one other than the PR
  Step 3 found on this branch.
- **NEVER fetch PR or commit conventions at runtime.** The rules in Step 5 are the only source — not
  a web page, not another file in this repo.
- **NEVER self-heal a failed `git` or `gh` command.** Print the error verbatim, stop, let the user
  decide.
- **NEVER let uncommitted or untracked files shape the title or the description.** They are not in
  the pull request.

The commands written out in Steps 1–6 are pre-approved, so they run without a permission prompt.
That is all the frontmatter does — it does not fence this run, and the rules above are what hold. If
a command is denied anyway, report it verbatim and stop.

## Step 0 — Read the arguments

Everything the user passed, which may be empty:

$ARGUMENTS

That slot is the user speaking, and beyond it only a project instruction file reaches this skill —
no conversation does. Read four things out of it, in this order, and treat what remains as author
context:

- **An explicit base branch**, either as `--base <branch>` / `--into <branch>`, or as a bare first
  token. Take a bare token as the base only when `git rev-parse --verify --quiet '<token>^{commit}'`
  resolves it; a token that does not resolve is ordinary context, so `Closes #42` stays context.
- **`--update`** — rewrite the pull request Step 3 finds.
- **`--new`** — open a second pull request alongside it.
- **`--ready`** — open the pull request ready for review instead of as a draft.
- **Everything else** is author context. A reason, an issue reference, a caveat, or a `Test plan`
  item given there outranks your own inference: apply it exactly as written.

`--update` and `--new` together, or an explicit base that does not resolve, is a usage error. Print
the `argument-hint` line and stop.

## Step 1 — Locate the branch and the remote

```bash
git rev-parse --abbrev-ref HEAD
```

`HEAD` means the checkout is detached — there is no branch to open a pull request from. Report that
and stop.

Then the remote: `git rev-parse --abbrev-ref '@{upstream}'` names it if the branch is tracking one
(take the part before the first `/`). Otherwise use `origin` when `git remote` lists it, or the sole
remote when there is exactly one. No remote, or several with nothing tracking, → report and stop.

Everything below writes this remote as `<remote>` and the current branch as `<branch>`.

## Step 2 — Resolve the base branch

Skip this whole step when Step 0 supplied a base. Validate that one instead: it must resolve, and it
must not be `<branch>` itself. Then go to Step 3.

Git records no memory of where a branch came from, so the branch it was cut from is *derived* — from
where its history rejoins each other branch. Find the remote's default branch first, since the
ranking uses it to break exact ties:

```bash
git symbolic-ref --quiet --short refs/remotes/<remote>/HEAD
```

That prints `<remote>/<default>`; strip the prefix. If it prints nothing, ask GitHub:

```bash
gh repo view --json defaultBranchRef -q .defaultBranchRef.name
```

If neither answers, run the block below with `D=` left empty — only the tie-break is lost — and say
so in the final output.

Then run the resolution, substituting `<remote>` and `<default>`:

```bash
REMOTE=<remote>; D=<default>
CUR=$(git rev-parse --abbrev-ref HEAD); H=$(git rev-parse HEAD)
{ git for-each-ref --format='%(refname:short)' refs/heads
  git for-each-ref --format='%(refname:lstrip=3)' "refs/remotes/$REMOTE"; } \
| sort -u | grep -Fvx 'HEAD' | grep -Fvx "$CUR" | while read -r n; do
    ev="$n"
    git rev-parse -q --verify "refs/remotes/$REMOTE/$n" >/dev/null && ev="$REMOTE/$n"
    mb=$(git merge-base "$H" "$ev" 2>/dev/null) || continue
    [ "$mb" = "$H" ] && continue
    [ "$mb" = "$(git rev-parse "$ev^{commit}")" ] && t=1 || t=2
    [ "$n" = "$D" ] && p=0 || p=1
    echo "$(git rev-list --count "$mb..$H") $t $p $n"
  done | sort -k1,1n -k2,2n -k3,3n | head -5
```

**The base is the branch named on the first line.** No output at all means nothing in this
repository is a plausible base; report that and ask for an explicit one.

Read the columns before moving on, because the final output has to say how the base was chosen:

- **Column 1, the distance** — commits on this branch since its history parted from the candidate's.
  This is the primary ranking, and it is what makes the nearest fork point win: a branch cut from
  `feature-a` resolves to `feature-a`, not to the `main` sitting further back behind it. It is also
  why an abandoned branch never wins — sitting further back is exactly what a large distance
  measures.
- **Column 2, the tier.** `1` means the candidate's tip is contained in this branch: this branch is
  strictly ahead of it, and nothing has landed on the candidate since they parted. `2` means both
  have moved on. This only breaks a distance tie.
- **Column 3** breaks a remaining tie toward the default branch, for when two candidates sit on the
  same commit.

A candidate whose history already contains this branch entirely never enters the ranking at all —
there would be nothing to merge.

**When the winning row is tier `2` and any tier-`1` row appears below it, the base is genuinely
ambiguous.** Take the winner, and name that tier-1 branch in the final output as the alternative.
Two branches that parted mid-history and then both moved on look identical from either side — git
cannot distinguish "I was cut from it" from "it was cut from me" — so this is the one shape where
the answer is a judgement rather than a measurement, and `--base` is how the user settles it. Give
the first two rows the same treatment when they are equal in all three columns.

Finally, the base has to exist on the remote, because GitHub is the one comparing against it:

```bash
git rev-parse -q --verify refs/remotes/<remote>/<base>
```

Nothing → report that `<base>` exists only locally, and stop. Pushing it is the user's call.

## Step 3 — Check for an open pull request

```bash
gh pr list --head <branch> --state open --json number,url,title,baseRefName,isDraft
```

`[]` → nothing is open for this branch; go to Step 4.

If `gh` reports that it is unauthenticated, or that the repository has no GitHub remote, print its
output verbatim and stop.

Otherwise a pull request already exists. Unless Step 0 supplied `--update` or `--new`, **stop here**,
before reading a single commit, and report it in this shape:

```
PR #<number> is already open for `<branch>`:
  <url>
  <its title>  →  base: <its baseRefName>

  /git-pr --update             rewrite #<number>'s title and description from the current commits
  /git-pr --new --base <other> open a second PR — GitHub allows one open PR per head→base pair,
                               so a new one needs a different base
```

Name the resolved base from Step 2 in that report when it differs from the open PR's own base — that
difference is the whole reason `--new` might be what the user wants.

With `--update`, carry the PR number to Step 6. With `--new`, compare the resolved base against the
open PR's `baseRefName` first: **equal bases mean GitHub will refuse the second pull request**, so
report that and stop rather than spending the analysis to watch `gh` fail.

## Step 4 — Read the range

The range is everything on this branch that the base does not have. Read the commit messages first:

```bash
git log --reverse --no-merges --cherry-pick --right-only \
  --format='%n----COMMIT %H----%n%B' <base>...HEAD
```

The three dots are required — `..` selects a different set. `--cherry-pick --right-only` drops
commits whose patch is already in the base, which is what a branch looks like after an earlier part
of it was squash-merged or rebase-merged and the work carried on.

Empty output means this branch adds nothing the base lacks. Report that and stop.

Then read what actually changed, because the description describes the change and not the commit
messages:

```bash
git diff --stat <base>...HEAD
```

Three dots again: that is the merge-base-to-HEAD diff, exactly what the pull request will show.

When that summary is small enough to read — roughly under 500 changed lines — read the diff itself:

```bash
git diff --no-color --no-ext-diff --find-renames <base>...HEAD
```

At or above that, work from the summary plus `git diff <base>...HEAD -- <path>` on the files
carrying the behavioral change. For a binary file the `Binary files … differ` marker is the whole
story.

Last, check what is *not* in the pull request:

```bash
git status --porcelain=v1
```

Non-empty → note the paths, continue anyway, and repeat the note in the final output. These changes
are uncommitted, so they are not in the range and must not appear in the description.

## Step 5 — Draft the title and description

Every **MUST** below is binding. Every **SHOULD** is the default — depart from one only when this
branch gives you a reason, and never depart from a MUST. A direct instruction from `$ARGUMENTS`
overrides a format rule where it plainly says so; it never relaxes the Hard rules.

Draft in this order: title → `## Summary` → `## Test plan` → the conditional sections. Then go
straight to Step 6. Do not print the rules or a conformance check.

### Who you are writing for

**A reviewer who has never seen this work and has not decided yet whether to read the diff.** They
have the file list, the title, and about thirty seconds.

- **MUST NOT** explain the language, the framework, the domain, or how to read a diff. They are
  competent, and that padding is what makes a description go unread.
- **MUST** name the problem this branch solves and any identifier the reviewer needs to navigate the
  diff. They have no context, and that omission is what makes a description useless.
- **MUST** be self-contained. Summarize what a ticket, a link, or a discussion establishes. A
  reference may support the explanation; it may never carry it.
- **SHOULD** point at what to look at first when the diff has an obvious centre of gravity and a
  long tail of mechanical follow-on.

### Title

- **MUST** follow `<type>(<optional scope>)<optional !>: <description>`.
- **MUST** describe the branch's **net effect**. The last commit's subject is not the title, and
  neither is the first one's.
- **MUST** use imperative mood: "add", "fix", "rename" — never "added" / "adds" / "adding".
- **MUST** put a single space after the colon. The description starts lowercase unless its first
  word is a proper noun, acronym, identifier, or filename.
- **MUST NOT** end with a period or any other terminal punctuation, and **MUST NOT** use an emoji
  prefix. No Gitmoji.
- **SHOULD** keep the title ≤ 72 characters, aiming for ~50. 72 is a hard ceiling.
- **SHOULD** include a scope when the branch is localized to a clear, named area: a package, module,
  subsystem, or surface. Omit it when the branch spans the codebase or no single noun fits, and
  never invent a vague one like `(misc)` or `(stuff)`.
- **MUST NOT** write a line from the left column. Write what the right column asks for.

| Instead of | Write |
|---|---|
| `update`, `change`, `improve`, `handle` | the operation performed: `batch`, `cache`, `escape`, `retry`, `extract` |
| `fix bug`, `fix issue`, `fix build` | the symptom fixed: `fix crash on empty payload` |
| `refactor <thing>` as the whole title | the structural move: `extract`, `inline`, `split`, `rename` |
| `misc`, `cleanup`, `various changes` | the one change that matters most |
| `proper`, `better`, `weird`, `convenience` | the concrete property: `idempotent`, `UTC`, `paginated` |
| `This PR…`, `Update some files` | the change itself, with no preamble |
| a bare filename, or a ticket's own title | what the branch did to that file, or what it did specifically |
| `address review comments`, `as discussed`, `rebased` | what the code now does — never how the branch came about |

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
| `revert` | Revert | Reverts prior work. The description MUST name what was reverted in the form Footers requires, plus the reason. |

Use the most specific applicable type for the branch as a whole. If two apply, pick the
higher-impact one — a branch that improves performance and refactors along the way is `perf`.

### Description

- **MUST** open with `## Summary`: 1–4 bullets, ordered by impact. Behavior-affecting changes
  (`feat`, `fix`, `perf`, behavioral `refactor`) come before cosmetic ones (`style`, `docs`,
  comments, renames, formatting). One idea per bullet.
- **MUST** follow with `## Test plan`: a `- [ ]` checklist where each item names a concrete action
  and the outcome that confirms it. When nothing manual applies, say so in one line and name the
  automated coverage that stands in for it.
- **MUST** add `## Breaking changes` when anything in the range breaks a consumer — what breaks and
  the migration path — and mark the title with `!` immediately before the colon. Both, never one.
- **SHOULD** add `## Related` when the commit messages or `$ARGUMENTS` carry issue references. Use
  GitHub's closing keywords (`Closes #123`, `Fixes #789`, `Resolves #456`) when the branch fully
  resolves the issue, `Refs #456` when it does not.
- **MUST NOT** restate the title, and **MUST NOT** open with filler — "This PR…", "This change…".
  Reviewer attention is the constraint.
- **SHOULD** wrap prose at ~72 characters, and stay readable as plain text apart from the section
  headings and checklist syntax GitHub renders. Backticks around identifiers are fine and expected.
- **SHOULD** carry a number for a performance, memory, or size claim only when the diff or
  `$ARGUMENTS` supplies one. Never estimate a figure; describe the change without claiming a
  magnitude instead.
- **SHOULD** name a deliberate omission, a known shortcoming, or a follow-up the branch leaves open
  when the diff or `$ARGUMENTS` shows one. Do not infer authorial intent that is not in front of you.
- **MUST** reference a prior commit by its short hash *and* its subject in quotes —
  `4f2c1ab ("use libvirt reset for hard reboot")` — never a bare hash.

### Synthesis

The range is raw material, not an outline.

- **MUST** collapse the range into its net delta. A fix later reverted inside the same branch is not
  a summary bullet; neither is a `wip`, a `fixup!`, or a rebase artifact.
- **MUST NOT** emit one bullet per commit. Four commits touching the same subsystem are one bullet.
- **SHOULD** prefer concise specifics over exhaustive enumeration when many trivial files change —
  "rename `foo` to `bar` across 14 call sites", not a 14-line file list.
- **SHOULD** let the diff correct the commit messages where they disagree. What the branch does is
  what is in the diff.

### Worked examples

Two titles that fail, and their repairs:

```
WEAK    feat(auth): add changes from this week
        Names the calendar, not the capability. It would fit any branch.
STRONG  feat(auth): accept SAML assertions from Okta and Entra
```

```
WEAK    fix(api): address review comments
        Describes how the branch came about, which no future reader cares about.
STRONG  fix(api): reject negative `limit` instead of returning the whole table
```

A full draft for a branch of six commits, three of them fixups:

```
perf(search): fetch facet counts in one query instead of per facet

## Summary
- Collapse the per-facet count queries into a single grouped query. A 12-facet
  search issued 13 round trips and now issues 2.
- Cache the facet schema for the lifetime of the request, since the collapsed
  query needs it once per search rather than once per facet.
- Drop `FacetCounter`, which had no caller left after the change.

## Test plan
- [ ] `pnpm test packages/search` — the facet fixtures cover the 0-, 1-, and
      12-facet cases.
- [ ] Search for a term with no results and confirm every facet reads 0 rather
      than the section disappearing.

## Related
Closes #4471
```

## Step 6 — Push, then open or update

The branch has to be on the remote before GitHub can compare it:

```bash
git push --set-upstream <remote> HEAD
```

A rejected push means the remote branch has moved. Print the output verbatim and stop — resolving a
divergence is the user's call, and `--force` is never this skill's answer.

Then, for a new pull request:

```bash
gh pr create --base <base> --draft --title '<title>' --body-file - <<'EOF'
<description>
EOF
```

Drop `--draft` when Step 0 read `--ready`. Do not switch to `--body`, and do not escape characters
inside the description.

For `--update`, against the number Step 3 found:

```bash
gh pr edit <number> --title '<title>' --body-file - <<'EOF'
<description>
EOF
```

Add `--base <base>` to that command **only** when Step 0 supplied an explicit base. An inferred base
never retargets a pull request that already exists.

On failure — auth, a protected branch, a missing base, anything — print the output verbatim and
stop. On success `gh` prints the pull request URL. Take it from that line, never from memory.

## Final output

```
<url>
<title>
base: <base> (inferred | from arguments)
```

Then one line each, only where it applies:

- `updated PR #<number>` — when this run took the `--update` path rather than creating.
- `not in this PR: <paths>` — the uncommitted files from Step 4.
- `base is ambiguous; <alternative> is the other candidate — pass it as an argument to use it` —
  from Step 2.
- `default branch could not be determined; the base tie-break ran without it` — from Step 2.
