# Merge mode

Merge a branch into its base, in this repository or through its PR on the host. The terms, the hard
rules, the writing rules, and the explorer are in `SKILL.md`. Below, `<branch>` is the branch to
merge and `<base>` is the branch that receives it.

```
/productivity:git merge <local|host> [<branch>] --into <base> --squash|--merge-commit
```

Start with the identity (see Repository identity in `SKILL.md`).

## The merge rule

Print the plan and stop, by default. Run the merge only when the user's own message is this command
with the place, `--into`, and the method flag. In every other case, the user approves by running
the command that the plan prints. These cases print the plan:

- A command with no place, no `--into`, or no method flag.
- A request in plain words, with any amount of detail.
- A run that you started with the Skill tool, whatever its arguments hold.
- A "yes" after a plan. It is not the command.

## The workflow

The workflow fills the plan. It never fills a run. It needs `main` and `develop`.

| `<branch>` | `<base>` | Method |
|---|---|---|
| `develop`, `release/…`, `hotfix/…` | `main` | merge commit |
| `main` | `develop` | merge commit |
| any other branch | `develop` | squash |

A squash gives `develop` one Conventional Commit for each change. A merge commit keeps the commits,
so `main` and `develop` share one history. A branch that started from another branch merges back
with `--into`: `--into feature/a`. Only the user gives that base.

## 1. Read the arguments

Read the text after `merge`.

- The place: `local` or `host`.
- `<branch>`: the first word that is not the place, not a flag, and not the value of `--into`. With
  no such word, the current branch (`git rev-parse --abbrev-ref HEAD`). If that command prints
  `HEAD`, the checkout is detached: report that and stop.
- `--into <base>`.
- The method flag: `--squash` or `--merge-commit`.

Read `references/pr.md`. Find the remote with the three numbered items of PR step 2. Do not do the
branch check of that step. This is a check: a local merge needs no remote.

## 2. Fill the plan

Fill only the values that the user did not give.

- No base: take the base of the row for `<branch>`.
- No method: take the method of the row whose `<branch>` and `<base>` both match. If no row
  matches, the method is `?`.
- No place: the place is `?`. Never choose the place.

If the row needs `main` or `develop`, make sure that the branch exists. For `host`, run the check
`git rev-parse -q --verify refs/remotes/<remote>/<base>`. For `local` or `?`, use
`refs/heads/<base>`. If it prints nothing, report that the workflow needs `<base>` and that it is
missing. Write `?` for the base. Never use another branch in its place.

## 3. Print the plan, or continue

If the merge rule allows the run, go to step 4 (`host`) or step 5 (`local`). Otherwise, print the
plan and stop:

```
merge plan
  place:  <local|host|?>
  branch: <branch>
  base:   <base|?>
  method: <squash|merge commit|?>
To run it: /productivity:git merge <place> <branch> --into <base> <--squash|--merge-commit>
```

- When the place is `?`, print two commands: one with `local` and one with `host`.
- When the base or the method is `?`, print no command and no example. Say which value the user
  must add. Name no branch as a possible base.
- Write the method flag as `--squash` or `--merge-commit`.

## 4. Merge through the host

Find the host with the `detect-host.sh` command of PR step 2. Do not do the branch check of that
step. Then find the open PR from `<branch>` into `<base>`:

```bash
gh pr list --head <branch> --base <base> --state open --json number,url,title,body,isDraft,headRefOid
```

```bash
twg bitbucket pull-requests query --workspace <workspace> --repo <slug> --source <branch> --dest <base> --state OPEN -o json --output-summary none --select id,title,description,draft,source.commit.hash,links.html.href
```

`twg` prints the PR body as `description` and the head hash as `source.commit.hash`. Stop with a
report in each of these cases:

- The checkout is detached and the user named no `<branch>`.
- No PR is open. Print `/productivity:git pr <base>`.
- The PR is a draft. Print its URL. This skill does not mark a PR ready.
- The check `git rev-parse -q --verify refs/heads/<branch>` prints a hash that is not the head
  hash of the PR. The PR does not hold the local commits. A short head hash matches as a prefix.
- The method is squash, and the title fails the `check-message.sh --title` command. Print
  `/productivity:git pr --update`.

Check the identity. Then run the one command for this host and method.

A squash on GitHub. The commit gets the title, then ` (#<number>)`, as its header line. This suffix
is outside the 72 characters. The PR body goes on stdin, exactly as the host returned it:

```bash
gh pr merge --squash <number> --match-head-commit <head hash> --subject '<title> (#<number>)' --body-file - <<'EOF'
<PR body>
EOF
```

A merge commit on GitHub. The host writes the message:

```bash
gh pr merge --merge <number> --match-head-commit <head hash>
```

On Bitbucket Cloud. Write the method as `squash` or `merge_commit`. For a squash, add
`--merge-message '<title> (#<number>)'`. The PR body stays in the PR.

```bash
twg bitbucket pull-requests merge --workspace <workspace> --repo <slug> --pull-request <number> --merge-strategy <method> --keep-source-branch -o json --output-summary none
```

- In the title, write each `'` as `'\''`.
- If the command fails for any cause, show the output exactly and stop. Do not try again.
- Report `merged` only when the output of the host says so. If it says auto-merge or queue, report
  `not merged yet`. Show the output in both cases.

Go to step 7.

## 5. Merge in this repository

Stop with a report in each of these cases:

- `git status --porcelain` prints a line that does not start with `??`. The working tree holds
  changes.
- `git rev-parse --abbrev-ref HEAD` prints `HEAD`. The checkout is detached.
- The check `git rev-parse -q --verify refs/heads/<branch>` prints nothing. Do the same for
  `<base>`.
- `git rev-list --count <base>..<branch>` prints `0`. `<base>` has every commit of `<branch>`.

Record the hash of the base: `git rev-parse --short <base>`.

For a squash, draft the message before you switch. Read the range with commands 1 to 3 of the
numbered list in PR step 5. These are the log, the stat, and the diff. Write the local `<base>` with
no remote in front, and `<branch>` for `HEAD`. Draft the message with the commit rules in
`SKILL.md`. The header line describes the net effect of the branch. Check the
message with `check-message.sh`.

Check the identity. Then switch to the base:

```bash
git switch <base>
```

For a squash, check the identity. Then run:

```bash
git merge --squash <branch>
```

Then run `git diff --cached --shortstat`. If it prints nothing, `<base>` already has this change.
Report that. Print `git switch <branch>`, and stop. Otherwise, check the identity, and commit the
message in the form of commit step 4: `git commit --cleanup=whitespace -F -`. Do not do the branch
check of that step: this commit belongs on `<base>`.

For a merge commit, check the identity. Then run this command. Git writes the message.

```bash
git merge --no-ff --no-edit <branch>
```

## 6. If a command fails or is denied after the switch

Show its output or the denial exactly. Do not resolve a conflict. Do not undo the merge yourself. Report these
lines, and stop:

```
HEAD is on <base>. <base> was at <hash>. The merge is not complete.
To undo it: <undo>, then git switch <the branch you were on>
```

The undo is `git merge --abort` for a merge commit, and `git reset --merge` for a squash.

## 7. Report

```
<the PR URL, or the new short hash and its header line>
merged <branch> into <base> (<method>, <place>)
```

For a local merge commit, take the hash and the header line from `git log -1 --format='%h %s'`.

Then add one line for each case that applies:

- `note: the workflow gives <value> for this merge.` — a typed base or method is not the one of
  the workflow.
- `HEAD is on <base>. <base> was at <hash> before this merge.` — a local merge.
- `This skill does not push. The remote can refuse a direct push to <base>.` — a local merge.
- `<base> is <n> commits ahead of <remote>/<base>.` — a local merge, when the check
  `git rev-parse -q --verify refs/remotes/<remote>/<base>` prints a hash. Take `<n>` from
  `git rev-list --count <remote>/<base>..<base>`.
- `Local <base> does not have the merge until you fetch.` — a host merge.
- `next: /productivity:git merge <place> main --into develop --merge-commit` — a merge of a
  `release/` or `hotfix/` branch into `main`, or a local merge into `main`.
  For `host`, first print: update local `main`, then run `/productivity:git pr develop` on `main`.

A merge commit keeps the default message of git or of the host. This departs from Conventional
Commits on purpose. Add no attribution to it.

Run one merge for each run. Never push. The hard rules in `SKILL.md` list the flags that you never
use.
