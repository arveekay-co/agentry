# Branch names and branch mode

Branch names follow Conventional Branch 1.1.0. The terms, the hard rules, and the identity are in
`SKILL.md`. Below, `<branch>` is the current branch and `<name>` is the new name.

## Name rules

- A name has the form `<type>/<branch description>`.
- A trunk branch has no type: `main`, `master`, `develop`.
- The branch description has lowercase letters, digits, and hyphens between words.
- A dot is for a version number only: `release/v1.2.0`.
- No hyphen or dot comes first, comes last, or comes twice in a row.

You write five types. The checker also accepts the other types of the specification, such as
`feat/`, `fix/`, and `claude/`. Use such a name as the user gave it. Never change its type.

| Type of the header line | Type of the branch |
|---|---|
| any, when the user names a release and its version | `release/`, with the version as given: `release/v1.2.0` |
| `feat` | `feature/` |
| `fix` | `bugfix/`. Write `hotfix/` only when the user calls the fix urgent or a hotfix. |
| every other type | `chore/` |

The diff decides the type of a header line. A branch type never changes it. In branch mode there is
no header line: use the type that the context describes. For a header line with no type, use the
type that the diff gives.

## Draft a name

1. Take the description of the header line. In branch mode, take the user's words for the work.
2. Write it in lowercase.
3. Keep a dot only between two digits. Write one hyphen for every other run of characters outside
   `a-z` and `0-9`.
4. Remove a hyphen at the start and at the end.
5. Keep 50 characters or fewer. Cut at a hyphen.
6. Put an issue reference from the context first. Write `#123` as `issue-123-`, and `PROJ-123` as
   `proj-123-`.

Leave out the scope and `!`. If nothing is left, name the change in two or three plain words.

```
fix(auth): reject expired refresh tokens     ->  bugfix/reject-expired-refresh-tokens
feat(api)!: paginate the list endpoints      ->  feature/paginate-the-list-endpoints
docs: describe `greet()` in the README       ->  chore/describe-greet-in-the-readme
fix(compute): require libvirt 0.9.7          ->  bugfix/require-libvirt-0.9.7
the same, with "Closes #812" in the context  ->  bugfix/issue-812-require-libvirt-0.9.7
```

Check every name that you draft with `check-branch.sh`. If it prints a problem, fix the name and
check again.

## Branch mode

Start with the identity (see Repository identity in `SKILL.md`).

### 1. Read the arguments

Read the text after `branch`. The first word is an explicit name when it contains `/`, or when the
user calls it the name. The rest is the context.

### 2. Find the name

- An explicit name: check it with `check-branch.sh`.
  - If it prints `branch`, use the name as given.
  - If it prints a problem, print the output and one valid branch name for this work. Create
    nothing, and stop.
  - If it prints `trunk`, report that the name is a trunk branch, and stop.
- No explicit name: draft one from the context (see Draft a name).
- No explicit name and no context: print the usage from `SKILL.md` and stop.

### 3. Make sure that the name is free

```bash
git rev-parse -q --verify refs/heads/<name>
```

This is a check. If it prints a hash, report that `<name>` exists, and stop.

### 4. Create the branch

Check the identity. Then run:

```bash
git switch -c <name>
```

The branch starts at HEAD. Staged, unstaged, and untracked files stay as they are. If the command
fails, show its output exactly and stop.

### 5. Report

```
branch: <name>, created from <branch> at <short hash>
```

On a detached checkout, write `HEAD` for `<branch>`. Take the hash from `git rev-parse --short HEAD`.

## Commit mode on a trunk branch

Commit step 4 sends you here when the check prints `trunk`. The commit goes to a new branch.

Stay on the trunk branch in three cases. Then go on to the commit in commit step 4.

- A user instruction plainly says so. It can come from the context, the conversation, or a project
  instruction file.
- The check `git rev-parse -q --verify HEAD` fails. This is the first commit of the repository.
- The check `git rev-parse -q --verify MERGE_HEAD` prints a hash. The commit records a merge.

Otherwise:

1. Draft the name from the header line of the draft (see Draft a name).
2. Do step 3 of branch mode. If the name exists, the commit does not run.
3. Record `git rev-parse --short HEAD` for the created line. Check the identity. Then run
   `git switch -c <name>`. This is a check.
4. If git prints `cannot switch branch while`, an operation is not complete. Stay on the trunk
   branch. Go on to the commit in commit step 4.
5. If the switch fails for another reason, show its output exactly and stop.

After the switch, the index still holds the staged changes. Go on to the commit in commit step 4.
Add the created line (see Report lines) to the report of commit step 5. If the run stops after the
switch for any reason, add the created line to the stop report.

## PR mode on a trunk branch

PR step 2 sends you here when the check prints `trunk`. The PR needs a branch of its own.

Keep the trunk branch in three cases. Then go to PR step 3.

- PR step 1 read `--update`.
- PR step 1 read a base that is not `<branch>`.
- A user instruction plainly says to stay.

Otherwise:

1. Run the check `git rev-parse -q --verify refs/remotes/<remote>/<branch>`. If it prints nothing,
   report that `<branch>` is not on the remote, and stop.
2. Run `git rev-list --count <remote>/<branch>..HEAD`. If it prints `0`, report that no commit
   waits for a PR, and stop. On `develop`, also print `/productivity:git pr main`.
3. Read the newest header line: `git log -1 --format=%s`. Draft the name from it.
4. Run the check `git rev-parse -q --verify refs/heads/<name>`. Run the same check for
   `refs/remotes/<remote>/<name>`. If one prints a hash, report that `<name>` exists, and stop.
5. Record `git rev-parse --short HEAD` for the created line. Check the identity. Then run
   `git switch -c <name>`. If it fails, show its output exactly and stop.

From here, `<branch>` is `<name>`. The trunk branch is the base. PR step 3 does not rank: go to PR
step 4. In the report of PR step 8, write `base: <base> (the branch you were on)`. Add the created
line and the ahead line (see Report lines). If the run stops after the switch for any reason, add
the created line to the stop report.

## A name that is not valid

The steps send you here when the check prints a problem for the current branch. A name never blocks
a commit or a PR. Go on to the commit in commit step 4, or to PR step 3. Add the flag line to the
report.

In commit mode, run the check `git rev-parse --abbrev-ref '@{upstream}'`. If it fails, the branch
is not on a remote. Draft a valid branch name from the old name. Add the rename line. A branch
on a remote gets no rename line, because a rename leaves the remote branch and its PR behind. PR
mode gives none, because the run pushes the name. Never rename a branch yourself.

## Report lines

Add each line that applies to the report of the mode.

```
branch: <name>, created from <branch> at <short hash>
branch: <branch> is not a valid Conventional Branch name.
To rename it: git branch -m <valid branch name>
<trunk branch> is <n> commits ahead of <remote>/<trunk branch>. This skill does not move it.
```

- The first line: the created line. This run created the branch.
- The second line: the flag line. The third line: the rename line.
- The last line: the ahead line. PR mode created the branch. `<n>` is the count from step 2 of "PR
  mode on a trunk branch". The trunk branch still holds the commits of the PR.
