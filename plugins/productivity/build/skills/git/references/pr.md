# PR mode

Open a PR for the current branch, into the branch it was cut from. Draft the title and the
PR body from the commits and the diff between the two branches. The terms, the hard rules, the
writing rules, and the explorer are in `SKILL.md`. Below, `<branch>` is the current branch and
`<remote>` is its remote.

Start with the identity (see Repository identity in `SKILL.md`).

## 1. Read the arguments

Read the text after `pr`. Take these items out of it. The rest is context.

- **An explicit base.** Accept `--base <branch>`, `--into <branch>`, or a bare first token. A bare
  token is the base only if this check resolves it:
  `git rev-parse --verify --quiet '<token>^{commit}'`. Otherwise, the token is context. So
  `Closes #42` stays context.
- **`--update`**: rewrite the open PR that step 4 finds.
- **`--new`**: open a second PR next to it.
- **`--ready`**: open the PR ready for review, not as a draft.

If both `--update` and `--new` appear, print the usage from `SKILL.md` and stop. Do the same if
`--base` or `--into` names a branch that does not resolve.

## 2. Find the branch, the remote, and the host

```bash
git rev-parse --abbrev-ref HEAD
```

If the output is `HEAD`, the checkout is detached, and there is no branch to open a PR from. Report
that and stop.

Find the remote in this order:

1. Run the check `git rev-parse --abbrev-ref '@{upstream}'`. If it succeeds, the remote is the part
   before the first `/`.
2. Otherwise, run `git remote`. Use `origin` if it is in the list.
3. Otherwise, use the only remote, if there is exactly one.

If there is no remote, or there are several and none is tracked, report that and stop.

Find the host of the remote: run the `detect-host.sh` command from the Files section of `SKILL.md`,
with `<remote>` filled in. It reads the URL of `<remote>` in this repository and prints two lines:

```
host github|bitbucket
repo <owner>/<name>
```

If it fails, show its output exactly and stop. It fails in these cases:

- The remote is on neither GitHub nor Bitbucket Cloud.
- The CLI of the host is not installed.
- The remote fetches from one host or repository, and pushes to another.

The steps below give one command for each host. Run only the command of this host: `gh` for
`github`, `twg` for `bitbucket`. For `bitbucket`, `<workspace>` is the `<owner>` part of `repo`, and
`<slug>` is the `<name>` part. Both CLIs print the fields of a PR under different names:

| In these steps | `gh` | `twg` |
|---|---|---|
| number | `number` | `id` |
| URL | `url` | `links.html.href` |
| title | `title` | `title` |
| base of the PR | `baseRefName` | `destination.branch.name` |
| draft | `isDraft` | `draft` |

Last, do the branch check. Check `<branch>` with the `check-branch.sh` command from the Files
section of `SKILL.md`.

- If it prints `branch`, go to step 3.
- If it prints `trunk` or a problem, read `references/branch.md`. Follow "PR mode on a trunk
  branch" or "A name that is not valid". That section names the next step.

## 3. Find the base

If step 1 gave a base, validate it. It must resolve, and it must not be `<branch>`. If it fails,
report that and stop. If it passes, go to step 4.

Otherwise, derive the base. Git keeps no record of where a branch came from. So the base is the
branch whose history joins this branch nearest to its tip.

First, find the default branch of the remote. It breaks exact ties.

```bash
git symbolic-ref --quiet --short refs/remotes/<remote>/HEAD
```

This is a check. The output is `<remote>/<default>`. Remove the `<remote>/` prefix. If the output is
empty, run the check of this host:

```bash
gh repo view --json defaultBranchRef -q .defaultBranchRef.name
```

```bash
twg bitbucket repo get --workspace <workspace> --repo <slug> -o json --output-summary none --select mainbranch.name
```

`gh` prints the name. `twg` prints it as `mainbranch.name`. If the command of this host gives no
name either, leave out `<default>` below. Only the tie-break is lost. Say so in
the report.

Rank the candidates: run the `resolve-base.sh` command from the Files section of `SKILL.md`, with
`<remote>` and `<default>` filled in.

**The base is the branch on the first line.** If there is no output, no branch in this repository
is a plausible base. Report that, ask for an explicit base, and stop.

Read the columns before you continue. The report must say how the base was chosen.

| Column | Meaning | Effect |
|---|---|---|
| 1, distance | The number of commits on this branch since it left the candidate. | The main sort. The nearest fork point wins. A branch cut from `feature-a` resolves to `feature-a`, not to `main` further back. An old branch loses, because its distance is large. |
| 2, tier | `1`: the tip of the candidate is in this branch, and nothing landed on the candidate after the split. `2`: both branches moved on. | Breaks a tie in distance. |
| 3, default | `0`: the candidate is the default branch. | Breaks a remaining tie. |

A candidate that already contains all of this branch is not in the list. There is nothing to merge
into it.

**If the first row has tier 2 and a lower row has tier 1, the base is ambiguous.** Use the first
row. Name the tier-1 branch in the report as the other candidate. Do the same when the first two
rows are equal in all three columns. Git cannot tell which of two diverged branches came from the
other. An explicit base settles it.

Last, the base must exist on the remote, because the host compares against it. Run this check:

```bash
git rev-parse -q --verify refs/remotes/<remote>/<base>
```

If there is no output, report that `<base>` exists only locally, and stop. The user decides whether
to push it.

## 4. Check for an open PR

```bash
gh pr list --head <branch> --state open --json number,url,title,baseRefName,isDraft
```

```bash
twg bitbucket pull-requests query --workspace <workspace> --repo <slug> --source <branch> --state OPEN -o json --output-summary none --select id,title,draft,destination.branch.name,links.html.href
```

If the command fails, show its output exactly and stop. If the output is `[]`, no PR is open for
this branch. With `--update`, report that and stop. Otherwise, go to step 5.

Any other output lists the open PRs of this branch. If step 1 gave neither `--update` nor `--new`,
stop here, before you read any commit. Report it in this shape, with the first three lines once for
each open PR:

```
PR #<number> is already open for `<branch>`:
  <url>
  <its title>  →  base: <the base of the PR>

  /productivity:git pr --update               rewrite #<number>'s title and PR body from the current commits
  /productivity:git pr --new --base <other>   open a second PR — the host keeps one open PR per branch→base pair,
                                              so a new one needs a different base
```

If the base from step 3 is not the base of the open PR, name it in the report. That difference is
the reason why `--new` can be the right choice.

- With `--update`, select the PR to rewrite. One open PR is the selected one. Of several, it is the
  one whose base is the explicit base from step 1. If no explicit base selects one, list them, ask
  for the base, and stop. Keep the number of the selected PR for step 7. If step 1 gave no explicit
  base, use the base of the selected PR from here on. The PR compares against it.
- With `--new`, compare the base from step 3 with the base of every open PR in the list. If one is
  equal, there is no second PR to open: GitHub refuses it, and Bitbucket rewrites the open PR.
  Report that and stop, before the range is read.

## 5. Read the range

In the commands of this step, write `<remote>/<base>` for `<base>` when the check
`git rev-parse -q --verify refs/remotes/<remote>/<base>` prints a hash. The host compares against
the branch on the remote. Otherwise, write `<base>` as it is.

Make sure that the range is not empty:

```bash
git rev-list --count --no-merges --cherry-pick --right-only <base>...HEAD
```

If the output is `0`, this branch adds nothing that the base does not have. Report that and stop.
Do not use the diff size for this test, because commits can cancel each other out.

Get the size of the change:

```bash
git diff --shortstat <base>...HEAD
```

Always use three dots. `<base>...HEAD` compares HEAD with the merge base, which is what the PR
shows. Two dots select a different set.

Add the insertions and the deletions. If the sum is under 100, run the commands below yourself, one
at a time. If the sum is 100 or more, send the explorer with these commands (see `SKILL.md`).

```
1. git log --reverse --no-merges --cherry-pick --right-only \
     --format='%n----COMMIT %H----%n%B' <base>...HEAD
   --cherry-pick --right-only drops commits whose patch is already in the
   base. This happens when an earlier part of the branch was squash-merged
   or rebase-merged and the work continued.
2. git diff --stat <base>...HEAD
3. git diff --no-color --no-ext-diff --find-renames <base>...HEAD
   At about 500 changed lines or more, skip this command. Run
   git diff <base>...HEAD -- <path> only on the files with behavior changes.
   For a binary file, the "Binary files ... differ" marker is enough.
4. git status --porcelain
   These paths are uncommitted. They are not in the PR.
```

The PR body describes the change in the diff, not the commit messages.

If `git status` lists paths, continue. Do not describe them. Name them in the report.

## 6. Draft

Draft in this order: title, `## Summary`, `## Test plan`, then the footers. Use the writing rules
in `SKILL.md` and the PR body rules below. Do not show the draft or a rules
review.

Check the title with the `check-message.sh --title` command from the Files section of `SKILL.md`. If
it prints a problem, fix the title and check again. Then go to step 7.

## 7. Push, then open or update

The host needs the branch on the remote before it can compare it. Check the identity (see
`SKILL.md`). Then push:

```bash
git push --set-upstream <remote> HEAD
```

If the push is rejected, the remote branch has moved. Show the output exactly and stop. The user
decides how to resolve the divergence. Do not use `--force`. It can delete work on the remote.

Check the identity again. This check comes before the one PR write of the run, a new PR or an
update. For a new PR, run the command of the host:

```bash
gh pr create --base <base> --draft --title '<title>' --body-file - <<'EOF'
<PR body>
EOF
```

```bash
twg bitbucket pull-requests create --workspace <workspace> --repo <slug> --source <branch> --dest <base> --draft --title '<title>' --description-file /dev/stdin -o json --output-summary none --select id,links.html.href <<'EOF'
<PR body>
EOF
```

- If step 1 read `--ready`, remove `--draft`.
- In the title, write each `'` as `'\''`. Otherwise, the shell quoting breaks.
- Do not use `--body` or `--description`. Do not escape characters in the PR body.

With `--update`, use the PR number from step 4:

```bash
gh pr edit <number> --title '<title>' --body-file - <<'EOF'
<PR body>
EOF
```

```bash
twg bitbucket pull-requests update --workspace <workspace> --repo <slug> --pull-request <number> --title '<title>' --description-file /dev/stdin -o json --output-summary none --select id,links.html.href <<'EOF'
<PR body>
EOF
```

Add the base to this command only if step 1 gave an explicit base: `--base <base>` for `gh`,
`--dest <base>` for `twg`. An inferred base never moves an existing PR to a different base.

If a command fails (authentication, a protected branch, a missing base, or any other cause), show
the output exactly and stop. If this run created a branch, add its `branch:` line.

On success, `gh` prints the PR URL, and `twg` prints it as `links.html.href`. Take the URL from that
output, never from memory.

## 8. Report

```
<url>
<title>
base: <base> (inferred | from arguments | the branch you were on)
```

Then add one line for each case that applies:

- the `branch:` lines of `references/branch.md`.
- `updated PR #<number>` — when this run took the `--update` path rather than creating.
- `not in this PR: <paths>` — the uncommitted files from step 5.
- `base is ambiguous; <alternative> is the other candidate — pass it as an argument to use it` —
  from step 3.
- `default branch could not be determined; the base tie-break ran without it` — from step 3.

## PR body rules

The host can use the title and the PR body as the message of a squashed commit. So the PR body has
the parts of a commit body: the problem, the change, then the footers.

**Rules** apply unless a user instruction plainly overrides them. **Defaults** apply unless this
branch gives a reason to differ.

Rules:

- Start with `## Summary`. Open it with the problem: what is wrong or missing before this branch.
  If no source gives the problem, start with the bullets.
- Then give the change in 1 to 4 bullets, in order of impact, one idea each. Put behavior changes
  (`feat`, `fix`, `perf`) before cosmetic ones (`style`, `docs`, comments, renames, formatting).
- Write one bullet for each change, not for each commit. Four commits in one subsystem make one
  bullet.
- Next, write `## Test plan`: a `- [ ]` checklist. Each item names a concrete action and the result
  that confirms it. If no manual step applies, say so in one line and name the automated tests that
  cover the change.
- End with the footers, in one last paragraph with no heading. Write each footer as a commit
  footer (see `SKILL.md`). There is no `## Breaking changes` or `## Related` heading.
- For a breaking change, write `BREAKING CHANGE: <description>` as the first footer. Give the
  break and the migration path.
- Do not repeat the title. Do not open with filler such as "This PR…" or "This change…".
- Reduce the range to its net change. Leave out a change that the branch later reverts. Leave out
  a wip commit, a `fixup!` commit, and a commit left over from a rebase.
- Claude Code or a project instruction file can ask for an attribution line. Put it last, after
  the footers, exactly as given.

Defaults:

- Write an issue reference from the commit messages or the context as a footer. Use a closing
  keyword (`Closes #123`, `Fixes #789`, `Resolves #456`) when the branch fully resolves the issue,
  and `Refs #456` when it does not.
- When the commit messages and the diff disagree, trust the diff.
- For many trivial files, write one specific summary, not a file list: "rename `foo` to `bar`
  across 14 call sites".

**Release notes.** These rules apply when the base is `main` and `<branch>` is `develop` or starts
with `release/`.

- The title follows the normal rules.
- Group the Summary bullets under the plain lines `Features:`, `Fixes:`, and `Performance:`. Write
  one bullet for each change of that type. The limit of 4 bullets does not apply.
- Omit an empty group. Write no bullet for a change of another type.
- If every group is empty, write the Summary as for any PR.

Weak titles, and their repairs:

```
WEAK    feat(auth): add changes from this week
        It names the calendar, not the capability. It fits any branch.
STRONG  feat(auth): accept SAML assertions from Okta and Entra

WEAK    fix(api): address review comments
        It says how the branch came about. No later reader cares.
STRONG  fix(api): reject negative `limit` instead of returning the whole table
```

Example, for a branch of six commits, three of them fixups:

```
perf(search): fetch facet counts in one query instead of per facet

## Summary
A search runs one count query for each facet. A 12-facet search makes
13 round trips.

- Replace the per-facet count queries with one grouped query. A
  12-facet search now makes 2 round trips.
- Cache the facet schema for the whole request. The grouped query
  needs it once per search, not once per facet.
- Remove `FacetCounter`, which has no caller after this change.

## Test plan
- [ ] Run `pnpm test packages/search`. The facet fixtures cover 0, 1,
      and 12 facets.
- [ ] Search for a term with no results. Make sure that every facet
      shows 0 and that no section disappears.

Closes #4471
```
