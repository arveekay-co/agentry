---
name: git
description: >-
  Commits staged changes, creates branches, opens pull requests on GitHub or Bitbucket Cloud, and
  merges branches, with Conventional Commits text and Conventional Branch names. Use it for every
  commit, new branch, pull request, and merge. Do not run `git commit`, `git switch -c`,
  `gh pr create`, `gh pr merge`, or `twg` directly. Use it when the user asks ("commit this",
  "write a commit message", "put up a PR", "start a branch for this fix", "merge this into
  develop"). Use it when a task you are doing reaches one of these steps. The first argument is
  the mode: `commit`, `branch`, `pr`, or `merge`. It commits exactly what is staged. If nothing is
  staged, stage the changed files that the request means first. On `main`, `master`, or
  `develop`, commit mode and PR mode create a branch first. Merge mode prints a plan. It merges
  only when the user typed the full command. Not for other git work: staging on its own,
  switching or deleting branches, amending, rebasing, resolving conflicts, or reviewing a PR.
compatibility: Claude Code. Needs git. Pull requests and host merges need the CLI of the repository's host - gh for GitHub, twg for Bitbucket Cloud.
argument-hint: "commit [context] | branch [name] [context] | pr [base] [--update|--new] [--ready] [context] | merge <local|host> [<branch>] --into <base> --squash|--merge-commit"
allowed-tools:
  - Bash(git rev-parse *)
  - Bash(git symbolic-ref *)
  - Bash(git rev-list *)
  - Bash(git log *)
  - Bash(git show *)
  - Bash(git diff *)
  - Bash(git status --porcelain)
  - Bash(git remote)
  - Bash(git commit --cleanup=whitespace -F - *)
  - Bash(git push --set-upstream *)
  - Bash(git switch *)
  - Bash(git merge --squash *)
  - Bash(git merge --no-ff --no-edit *)
  - Bash(gh repo view *)
  - Bash(gh pr list *)
  - Bash(gh pr create *)
  - Bash(gh pr edit *)
  - Bash(gh pr merge --squash *)
  - Bash(gh pr merge --merge *)
  - Bash(twg bitbucket repo get *)
  - Bash(twg bitbucket pull-requests query *)
  - Bash(twg bitbucket pull-requests create *)
  - Bash(twg bitbucket pull-requests update *)
  - Bash(twg bitbucket pull-requests merge *)
  - Bash(bash ${CLAUDE_SKILL_DIR}/scripts/detect-host.sh *)
  - Bash(bash ${CLAUDE_SKILL_DIR}/scripts/resolve-base.sh *)
  - Bash(bash ${CLAUDE_SKILL_DIR}/scripts/check-message.sh *)
  - Bash(bash ${CLAUDE_SKILL_DIR}/scripts/check-branch.sh *)
  - Read(/${CLAUDE_SKILL_DIR}/**)
---

# git

Commit the staged changes, create a branch, open a pull request (PR) for the current branch, or
merge a branch. You write the text in this session, so use what the conversation says about why the
work was done. For a large change, a read-only subagent reads the diff for you. These steps replace
your built-in commit, branch, PR, and merge steps.

## Files

Paths are relative to this skill's directory. Load each file only when a step asks for it.

- `references/pr.md`: the PR steps and the PR body rules. Read it at the start of PR mode.
- `references/branch.md`: the branch name rules and the branch steps. Read it at the start of
  branch mode, and when a branch check prints `trunk` or a problem.
- `references/merge.md`: the merge steps. Read it at the start of merge mode.
- `assets/explorer-brief.md`: the prompt for the explorer. Read it when a step sends the explorer.
- `scripts/check-message.sh`: checks a draft message or title. The draft steps run it as
  `bash ${CLAUDE_SKILL_DIR}/scripts/check-message.sh [--title] <<'EOF'`, with the draft on stdin.
- `scripts/check-branch.sh`: checks a branch name. A branch check runs it as
  `bash ${CLAUDE_SKILL_DIR}/scripts/check-branch.sh <<'EOF'`, with the name on stdin. It prints
  `trunk`, `branch`, or one line for each problem.
- `scripts/resolve-base.sh`: ranks the branches that the PR could merge into. PR step 3 runs it as
  `bash ${CLAUDE_SKILL_DIR}/scripts/resolve-base.sh <remote> [<default>]`.
- `scripts/detect-host.sh`: names the host of a remote, GitHub or Bitbucket Cloud. PR step 2 runs it
  as `bash ${CLAUDE_SKILL_DIR}/scripts/detect-host.sh <remote>`.

Run each script with this exact path and no quotes around it.

## Terms

Each term has one meaning in this skill.

| Term | Meaning |
|---|---|
| context | The user's text after the mode word and the flags. It can be empty. |
| header line | The first line of a commit message, and the PR title: `<type>(<scope>)!: <description>`. |
| title | The header line of a PR. |
| type | The label that classes the change, in a header line or in a branch name. |
| description | The text after `: ` in a header line. |
| branch description | The text after `/` in a branch name. |
| PR body | The text under the title. |
| footer | A last line of the form `Token: value` or `Token #value`. |
| trunk branch | `main`, `master`, or `develop`. |
| valid branch name | A name for which `check-branch.sh` prints `branch`. |
| base | The branch that a PR or a merge goes into. |
| range | The commits on this branch that the base does not have. |
| hash | A commit identifier. |
| identity | The repository of this run: the output of `git rev-parse --absolute-git-dir` at the start. |
| the write | The command that changes the repository or the host. |
| place | Where a merge runs. `local`: in this repository. `host`: through the PR on the host. |
| method | How a merge runs: `squash` or `merge commit`. |
| host | Where the remote lives: `github` or `bitbucket`. PR step 2 finds it. |
| explorer | The read-only subagent that reads a large change. |
| findings | What the explorer sends back. |
| check | A command whose failure its step handles. A failed check is not an error. |
| stop | Show the reason, end the run, and try no workaround. |

## Arguments

The user's text, which can be empty:

$ARGUMENTS

- The first word selects the mode: `commit`, `branch`, `pr`, or `merge`. With no mode word, use
  the mode that the request asks for. If that is not clear, use commit mode.
- In commit mode, the rest of the text is the context, or all of it when there is no mode word. In
  the other modes, step 1 of the mode reads the rest.
- A flag is one of `--base`, `--into`, `--update`, `--new`, `--ready`, `--squash`, `--merge-commit`.
- If the mode is not `pr` or `merge` and a flag comes before any context, print this usage and
  stop:

  ```
  /productivity:git commit [context]
  /productivity:git branch [name] [context]
  /productivity:git pr [base] [--update|--new] [--ready] [context]
  /productivity:git merge <local|host> [<branch>] --into <base> --squash|--merge-commit
  ```

When you start this skill yourself:

- This skill decides how to commit, create a branch, open a PR, or merge. The normal rules of the
  session decide whether to.
- Pass only the user's own words as the context.
- Before commit mode, look at the index. If some files are staged, stage nothing more. If nothing
  is staged, stage the changed files that the request means, by path, and tell the user which.
- If the run stops, give the stop reason to the user. Do not stage files and run again.
- To commit and then open a PR, run commit mode, then PR mode. If commit mode stops, do not start
  PR mode.
- On a trunk branch, commit mode creates the branch. Do not run branch mode first.
- In merge mode, print the plan and stop. Only a command that the user typed runs a merge.

## Sources

- Take what changed from the diff or the findings. If the conversation disagrees, the diff is correct.
- Take why it changed from the context first, then from the conversation.
- From the conversation, take only what the writing rules allow. That is the reason, a measured
  number, a side effect, an omission, a follow-up, a requested footer, or a user instruction. Never
  take secrets, personal data, or private links.
- The context outranks your own inference. Apply a reason, an issue reference, a caveat, a footer,
  or a Test plan item from it exactly as written.
- A user instruction can override a writing rule when it says so plainly. It can come from the
  context, the conversation, or a project instruction file. No instruction relaxes a hard rule.

## Hard rules

Obey these rules from the start of the run to the final report. They do not bind a new instruction
that the user gives after the run. The merge rule is the exception. It also binds after the run.

**All modes**

- Do not pause for approval of the draft. Write the text, run the write, and report it. The run
  stops for a choice in three cases:
  - an open PR (PR step 4)
  - an explicit branch name that is not valid
  - a merge plan
- Take the conventions only from this skill. Do not read them from a web page or another file.
- Do not change history or move a ref. Run none of these: `commit`, `rebase`, `reset`, `merge`,
  `cherry-pick`, `revert`, `stash`, `tag`, `branch -d`, `checkout -B`. Use no `--force`.
- The steps give the only exceptions. `commit` runs in commit step 4 and in merge step 5.
  `git switch -c <name>` runs in branch mode, commit step 4, and PR step 2. `git switch <base>` and
  `git merge` run in merge step 5.
- `git switch` takes only `-c <name>` or one branch name. Never use `-C`, `--discard-changes`,
  `--force`, `--detach`, or `--orphan`.
- **The merge rule.** Merge mode prints the plan and stops, by default. Run the merge only when the
  user's own message is `/productivity:git merge` with the place, `--into`, and the method flag. If
  you called the Skill tool to start this run, the user did not type it. A "yes" in plain words is
  not the command: print the command again.
- If a `git`, `gh`, or `twg` command fails, show its output exactly and stop. Do not repair it or try again.
  A check is the exception: its step says what to do.
- Stay in one repository. Run every command from the directory where the run started: no `cd` and
  no `git -C`. Check the identity where a step says so (see Repository identity).
- If a command is denied, show the denial exactly and stop. If it was the commit or PR write, also
  show the draft, so the user can reuse it.
- Describe only what is in the commit or PR. Unstaged, uncommitted, and untracked files are not in
  it. Work that the conversation only discusses is not in it.

**Commit mode**

- Do not change the index: no `git add`, `git rm`, `git mv`, `git stash`, or `git commit -a`. The
  user decides what the commit holds.
- Do not amend, push, or skip hooks: no `--amend`, no `git push`, and no `--no-verify`.

**PR mode**

- Push only the current branch, to its own name on the remote. Only read the base branch.
- Do not merge, close, review, or comment on a PR. Edit only the open PR of this branch, and only
  with `--update`.

**Merge mode**

- Run one merge for each run. Never push.
- Never use `--admin`, `--auto`, `--delete-branch`, `--close-source-branch`, or `--force`.
- Never resolve a conflict. Show git's output. Give the undo of merge step 6, and stop.

When the user types the command, the frontmatter pre-approves the commands in these steps for that
turn. It does not block other commands. Only these rules limit the run. Run each command as its own
call, exactly as written. A combined or reworded command loses its pre-approval.

In a commit message, a title, and a PR body, start no word with `=`. The shell check reads a word
such as `=x` as a command and denies the write. Keep text in front of the sign with no space
between, as in `key=x`. Or write the sign as a word: "an equals sign, then x".

## Repository identity

Every mode starts with this command:

```bash
git rev-parse --absolute-git-dir
```

If it fails, the working directory is not inside a git repository. Say so and stop. Otherwise, the
output is the identity. It names the repository that this directory belongs to. In a repository
inside another repository, that is the inner one. Where this skill's files are installed plays no
part.

A step that says **check the identity** runs the same command again, immediately before a write. If
the output is not the identity, the working directory has moved to another repository. Report both
paths and stop. Do not move back and continue.

## Commit mode

Start with the identity (see Repository identity).

### 1. Check the index

```bash
git diff --cached --shortstat
```

The index is empty only when the output is empty. A mode-only change prints `1 file changed`.

If the output is empty, run the check `git rev-parse -q --verify MERGE_HEAD`.

- If it succeeds, a merge is waiting. A plain `git commit` records it with git's prepared message.
  Report that and stop.
- Otherwise, print this line word for word, and stop. Do not stage files to unblock the commit.

  ```
  Nothing is staged. Stage what you want committed (`git add`, `git rm`, `git mv`) and re-run.
  ```

### 2. Read the change

Add the insertions and the deletions from step 1.

- If the sum is 100 or more, do not read the diff yourself. Send the explorer with the commands
  below.
- Otherwise, run the commands yourself, one at a time.

```
1. git log --oneline -15
   This is a check, because a new repository has no log. If it fails,
   continue without it.
2. git diff --cached --no-color --no-ext-diff --find-renames
   At about 500 changed lines or more, skip this command. Run
   git diff --cached --stat, then git diff --cached -- <path> only on
   the files with behavior changes.
   For a binary file, the "Binary files ... differ" marker is enough.
3. git show :<path>, to see a whole staged file. The working tree can
   differ from the index.
```

Use the log only for the scopes this repository uses and for the uniqueness test. Do not copy its
wording. The writing rules outrank it.

### 3. Draft

Draft in this order: type, scope, description, body (only if the rules call for one), footers. Follow
the writing rules and the commit message rules below. Describe the staged changes as they are. Do
not propose a split into several commits. Do not show the draft or a rules review.

Check the draft with `check-message.sh` (see Files), with the whole message on stdin. If it prints a
problem, fix the draft and check again. To shorten a header line, name the change, not every
identifier.

### 4. Commit

First, do the branch check. Run the check `git symbolic-ref --quiet --short HEAD`. No output means
a detached checkout: go on to the commit. Otherwise, check the name with `check-branch.sh` (see
Files).

- If it prints `branch`, go on to the commit.
- If it prints `trunk` or a problem, read `references/branch.md`. Follow "Commit mode on a trunk
  branch" or "A name that is not valid". Then go on to the commit.

Check the identity. Then run exactly this form, with the message between the markers:

```bash
git commit --cleanup=whitespace -F - <<'EOF'
<header line>

<body, if any>

<footers, if any>
EOF
```

- Do not use `-m`. Do not escape characters in the message.
- On success, git prints `[<branch> <short-hash>] <header line>`. Take the hash and the header line
  from that line, never from memory.
- If the commit fails (a pre-commit hook, signing, or any other cause), show git's output exactly
  and stop. Do not retry with `--no-verify`. Do not change the message to get past a hook. If this
  run created a branch, add its `branch:` line.

### 5. Report

```
<short-hash> <header line>
```

Add a second line only when git's output shows something the user must act on. A hook that rewrote
files is one example. Then add the `branch:` lines that step 4 gave, if any.

## Branch mode

Read `references/branch.md`, and follow it.

## PR mode

Read `references/pr.md`, and follow it.

## Merge mode

Read `references/merge.md`, and follow it.

## Explorer

The explorer reads a large change, so the diff stays out of this session. It only reads. You draft
and write. To send it, read `assets/explorer-brief.md` and follow it. Wait for the findings before you
draft. If the findings show that a diff command failed or was denied, stop. If they show that the
explorer was not in this repository, run its commands yourself.

## Writing rules

These rules cover the header line, the commit body, and the PR body. **Rules** apply unless
a user instruction plainly overrides them. **Defaults** apply unless this change gives a reason to
differ. Never break a Rule to keep a Default.

### The reader

- **Commit:** a competent colleague who forgot this work. They meet the message in `git log`,
  `git blame`, or a bisect.
- **PR:** a reviewer who has never seen this work. They have the file list, the title, and about
  thirty seconds to decide whether to read the diff.

Rules:

- Do not explain the language, the framework, the domain, or how to read a diff. Padding makes the
  reader stop.
- Name the problem, and each identifier the reader needs. Commit: also name the prior behavior. PR:
  name what the reviewer needs to find their way in the diff.
- Make the text self-contained. Summarize what a ticket, a link, or a discussion says. A reference
  can support the text, but never replace it.
- Commit: stop at the reason. Examples, code snippets, and implementation detail go in the code or
  the tracker.

Default (PR): if one main change has a long tail of mechanical follow-up, say what to review first.

### Plain language

These rules apply to the commit body and the PR body. They are based on the principles of
ASD-STE100 (Simplified Technical English). Identifiers, quoted errors, and code keep their exact form.

- A list item or Test plan step has 20 words or fewer. Any other sentence has 25 or fewer.
- Write one idea per sentence and one topic per paragraph.
- Use the active voice. Use the present tense for current behavior, and the imperative for the
  change.
- Give one thing one name, and keep that name all through the text.
- Stack no more than three nouns: "the retry limit for uploads", not "upload retry limit value".
- Keep articles ("a", "the"). Leave them out only in the header line.
- Do not use semicolons. Write two sentences.
- Use the common word: "use" (not utilize), "start" (not commence), "make sure" (not ensure),
  "about" (not approximately), "because" (not due to the fact that), "before" (not prior to).

### The header line

Rules:

- Use the form `<type>(<optional scope>)<optional !>: <description>`, with one space after the
  colon.
- Start the description in lowercase. Use a capital only for a proper noun, an acronym, an
  identifier, or a filename.
- Use the imperative mood: "add", "fix", "rename". Never "added", "adds", or "adding".
- End with no period or other end punctuation. Use no emoji prefix (no Gitmoji).
- Keep the line to 72 characters or fewer, backticks included.
- Say what changed and, where it fits, why. Never say how: the diff shows how. A commit body can
  give the mechanism when the mechanism is not obvious.
- Do not use a vague scope, such as `(misc)` or `(stuff)`.
- Do not write a phrase from the left column of the table below. Write what the right column asks
  for.
- Commit: pass the uniqueness test. Could another commit in this repository carry the same line?
  Compare it with the log. If yes, add the detail that makes it unique: the identifier, the
  symptom, the format, or the version.
- PR: describe the net effect of the branch, not the header line of its first or last commit.

Defaults:

- Aim for about 50 characters.
- Add a scope when the change is in one named area: a package, a module, or a subsystem. Leave it
  out when the change spans the codebase or no single noun fits.
- Reuse a scope that the log (commit) or the range (PR) already uses, not a synonym.
- For many trivial files, write one specific summary, not a list: "rename `foo` to `bar` across 14
  call sites".

| Instead of | Write |
|---|---|
| `update`, `change`, `improve`, `handle` | the operation: `batch`, `cache`, `escape`, `retry`, `extract` |
| `fix bug`, `fix issue`, `fix build` | the symptom that is fixed: `fix crash on empty payload` |
| `refactor <thing>` as the whole line | the structural move: `extract`, `inline`, `split`, `rename` |
| `misc`, `cleanup`, `various changes` | the one change that matters most |
| `proper`, `better`, `weird`, `convenience` | the concrete property: `idempotent`, `UTC`, `paginated` |
| `This commit…`, `This PR…`, `Update some files` | the change itself, with no preamble |
| a bare filename, or the title of a ticket | what changed in that file, or what this work did specifically |
| `address review comments`, `as discussed`, `rebased` | what the code does now, never how the change came about |

**Type.** Use one type from this table, in lowercase. Use the most specific type. If two apply, use
the one with more impact: a change that improves performance and refactors is `perf`. For a PR,
choose the type for the branch as a whole.

| Type | Use it when the change… |
|---|---|
| `feat` | adds a capability that users can see. SemVer MINOR. |
| `fix` | corrects wrong behavior. SemVer PATCH. |
| `perf` | improves speed, memory, or throughput, with no change in behavior. |
| `refactor` | changes the structure, with no change in behavior and no fix. |
| `docs` | changes only docs, comments, READMEs, or examples. |
| `test` | adds or fixes tests, with no change to production code. |
| `build` | changes build scripts, packaging, or dependency manifests (npm, pip, cargo). |
| `ci` | changes CI pipelines, workflows, runners, or deploy automation. |
| `chore` | is routine upkeep with no effect on source, tests, or build, for example `.gitignore`. |
| `style` | changes only formatting or whitespace. Not for UI or visual changes: use `feat` or `fix`. |
| `revert` | reverts earlier work. Give the reason in the body. Name the reverted commit in a `Refs:` footer. |

### Evidence and format

Rules:

- Refer to an earlier commit by its short hash and its header line in quotes, never by a bare
  hash: `4f2c1ab ("use libvirt reset for hard reboot")`. This applies in a body, a PR body, and a
  footer. In a footer, write `Refs: 4f2c1ab ("use libvirt reset for hard reboot")`. A line such
  as `Reverts 4f2c1ab` has no `: ` and is not a footer.
- Mark a breaking change in two places, never in one only:
  - Commit: put `!` just before the colon (`feat(api)!: drop v1 endpoints`). Add a
    `BREAKING CHANGE: <description>` footer that gives the break and the migration path.
  - PR: put `!` in the title. Add the same `BREAKING CHANGE: <description>` footer to the PR body.

Defaults:

- Give a number for a speed, memory, or size claim only when a source supplies it (see Sources).
  Never estimate a figure. Without a number, claim no size.
- Commit: next to a number, name its cost that is not obvious.
- Name a side effect, a deliberate omission, a known shortcoming, or an open follow-up when a
  source shows one. Do not guess an intent that you cannot see.
- Wrap prose at about 72 characters with real newlines. Do not wrap URLs or code blocks.
- Keep the text readable as plain text: no headings, tables, or emphasis markup. Backticks around
  identifiers are expected. A PR body may use its section headings and checklists. A squashed PR
  body keeps its headings.

### Weak header lines, and their repairs

```
WEAK    fix(compute): fix missing import
        Which import, and why? The line fits hundreds of commits.
STRONG  fix(compute): import `exception` in compute utils

WEAK    perf(api): improve query performance
        "improve" is a judgment, not a change. No reader can check it.
STRONG  perf(api): fetch accounts in one query instead of per row
```

## Commit message rules

### Whether to write a body

Defaults:

- Write one when the context or the conversation gives a reason that the diff does not show. Put
  that reason in the body.
- Write one when the header line does not make the reason clear. Also write one when the change alone
  leaves the intent unclear, or when the commit holds several distinct changes.
- Write none when the change explains itself. Examples are a typo fix, formatting, added tests,
  annotation changes, a routine version bump, and a pure rename.
- A dependency bump made for a reason, such as a security advisory or a new capability, needs one.

### How to write the body

Rules:

- Put one blank line between the header line and the body, and one between the body and the
  footers.
- Open with the problem: what is wrong with the code before this change. Then give the change in
  the imperative, as an order to the codebase. "Currently" is not needed.
- Put the most important paragraph first, and the most important point first in each paragraph. A
  reader stops at the first paragraph that does not interest them.
- Put behavior (`feat`, `fix`, `perf`) before cosmetic content (`style`, `docs`, comments, renames,
  formatting).
- Keep one idea per paragraph or bullet. Use prose by default. Use bullets only for items that are
  independent of each other.

Defaults:

- When behavior changes, mark it: "Previously, … Now, …". Do not leave it to the tense.
- Give the reason that fits. A fix gives the error case and its effect on users. A feature gives the
  need or the outside requirement. A quality change gives its goal.
- For a reported failure, quote the error line, so a later engineer can search for it. Quote the
  line, not the traceback.

### Footers

Rules:

- Write each footer as `Token: value` or `Token #value`. A token of several words uses `-` for each
  space (`Co-authored-by`, `Signed-off-by`). `BREAKING CHANGE` is the one exception.
- Write all footers as one paragraph, with no blank line between them.
- Add no sign-off, reviewer, or DCO (Developer Certificate of Origin) footer on your own
  initiative.
- Append a footer that the user asks for exactly as given, and never drop it. The request can come
  from the context, the conversation, or a project instruction file.
- Claude Code or a project instruction file can ask for an attribution line, such as
  `Co-Authored-By`. Append it last, exactly as given.

Default: use footers for issue references (`Closes #123`, `Refs #456`, `Fixes #789`), co-authors
(`Co-authored-by: Name <email>`), and breaking-change notes.

### Examples

A header line that needs no body: `fix(reports): use UTC timestamps in generated reports`

A full body: the problem first, the earlier commit as hash and header line, the exact error text, then
the change in the imperative. It does not explain what libvirt is.

```
fix(compute): require libvirt 0.9.7 or newer

The `reset` API adopted in 4f2c1ab ("use libvirt reset for hard
reboot") does not exist before libvirt 0.9.7. A hard reboot on an
older host fails with `libvirtError: unsupported flags`.

Check the libvirt version when the compute service starts. Refuse to
start on an older libvirt, so the failure does not wait for the first
reboot.

Closes #1012689
```

A breaking change, with the before and the after marked:

```
feat(api)!: paginate the list endpoints

Unbounded list calls time out for large accounts.

Previously, the list endpoints returned a bare array. Now they return
`{items, nextCursor}`, and `items` holds the previous payload.

BREAKING CHANGE: list endpoints return `{items, nextCursor}` instead
of a bare array. Read `items` for the previous payload.
```
