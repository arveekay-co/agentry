# Fixture builders for the git skill evals. run.mjs sources this file in an empty directory and
# calls one builder, which leaves a repository for the agent to work in.
#
# Remote URLs are host-shaped and fictional. Pushes go to a local bare repository, so every run
# stays offline. A builder that expects host CLI calls also writes $EVAL_HOST_STATE, the canned
# state that the gh and twg stand-ins in bin/ answer from (format: host-shim.mjs).
set -euo pipefail

GITHUB_URL=git@github.com:acme-example/widgets.git
BITBUCKET_URL=git@bitbucket.org:acme-example/widgets.git
STATE_REPOS=()
STATE_PRS=()
STATE_NO_AUTH=()
STATE_FAIL=()

write_state() {
  local IFS=,
  printf '{"repos":{%s},"prs":[%s],"noAuth":[%s],"fail":[%s]}\n' "${STATE_REPOS[*]-}" "${STATE_PRS[*]-}" "${STATE_NO_AUTH[*]-}" "${STATE_FAIL[*]-}" > "${EVAL_HOST_STATE:-/dev/null}"
}

# json <text>: the text as a JSON string.
json() { node -e 'process.stdout.write(JSON.stringify(process.argv[1]))' "$1"; }

# host_repo <github|bitbucket> <owner>/<name> [<dir>]: the host knows this repository. Its branches
# are those of the bare remote of the working copy in <dir>, by default the current directory.
host_repo() {
  STATE_REPOS+=("\"$2\":{\"host\":\"$1\",\"defaultBranch\":\"main\",\"remote\":\"$(cd "${3:-.}" && pwd -P)/.remote.git\"}")
  write_state
}

# open_pr <owner>/<name> [<number>] [<base>] [<head>] [<draft>] [<title>] [<body>]: the host has a
# PR open, <head> into <base>. The defaults are draft PR 7, feature-b into feature-a.
open_pr() {
  STATE_PRS+=("{\"repo\":\"$1\",\"number\":${2:-7},\"title\":$(json "${6:-feat(offset): add a page offset}"),\"head\":\"${4:-feature-b}\",\"base\":\"${3:-feature-a}\",\"draft\":${5:-true},\"body\":$(json "${7:-}")}")
  write_state
}

# host_fails <create|merge>: the host refuses this write.
host_fails() {
  STATE_FAIL+=("\"$1\"")
  write_state
}

# no_auth <github|bitbucket>: the CLI of this host has no credentials.
no_auth() {
  STATE_NO_AUTH+=("\"$1\"")
  write_state
}

# bare_remote [<trunk>]: add origin as a local bare repository inside the working tree, hidden from
# status, and push <trunk> to it. The default is main.
bare_remote() {
  git init -q --bare .remote.git
  mkdir -p .git/info && echo .remote.git >> .git/info/exclude
  git remote add origin "$PWD/.remote.git"
  git push -q origin "${1:-main}"
  git remote set-head origin "${1:-main}"
}

# host_remote <url>: give origin a host-shaped fetch URL. The tracking refs are already in place.
# Pushes still reach the bare repository through pushurl, and any fetch over ssh fails at once.
host_remote() {
  git remote set-url origin "$1"
  git remote set-url --push origin "$PWD/.remote.git"
  git config core.sshCommand false
}

# settings_module: print a module of about 170 lines, large enough for the explorer.
settings_module() {
  echo '// Parses `key=value` settings lines.'
  for i in $(seq 0 27); do
    printf 'export function parseSetting%s(line) {\n' "$i"
    printf "  const [key, value] = line.split('=');\n"
    printf "  if (!key) throw new Error('empty key on line %s');\n" "$i"
    printf '  return { key: key.trim(), value: (value ?? "").trim() };\n}\n\n'
  done
}

# repo [<trunk>]: a repository with one commit on <trunk>. The default is main.
repo() {
  git init -q -b "${1:-main}"
  git config user.name "Eval Bot"
  git config user.email eval@example.com
  git config commit.gpgsign false
  git config core.hooksPath .git/no-hooks
  mkdir -p src
  printf '# demo\n\nA small demo service.\n' > README.md
  printf 'export function greet(name) {\n  return `hello ${name}`;\n}\n' > src/app.js
  git add -A
  git commit -qm "chore: initial commit"
}

# One small staged change, one unstaged edit, and one untracked file.
small_staged() {
  repo
  printf "export function greet(name) {\n  if (!name) throw new Error('greet: name is required');\n  return \`hello \${name}\`;\n}\n" > src/app.js
  git add src/app.js
  printf '# demo\n\nA small demo service. Unstaged edit.\n' > README.md
  echo scratch > notes.txt
}

# A staged new module of about 170 lines: large enough for the explorer.
large_staged() {
  repo
  settings_module > src/settings.js
  git add src/settings.js
}

# Nothing staged: only an unstaged edit.
nothing_staged() {
  repo
  printf 'export function greet(name) {\n  return `hi ${name}`;\n}\n' > src/app.js
}

# A merge waiting to be recorded, with an empty index.
merge_waiting() {
  repo
  git checkout -qb side
  git commit -q --allow-empty -m "chore: side marker"
  git checkout -q main
  git merge -q --no-ff --no-commit side
}

# A staged change that breaks the return shape of an exported function.
breaking_staged() {
  repo
  printf 'export function listUsers(db) {\n  return db.users;\n}\n' > src/api.js
  git add -A
  git commit -qm "feat(api): add listUsers"
  printf 'export function listUsers(db, cursor = 0) {\n  const items = db.users.slice(cursor, cursor + 50);\n  return { items, nextCursor: cursor + items.length };\n}\n' > src/api.js
  git add src/api.js
}

# A staged switch of report dates from local time to UTC.
utc_staged() {
  repo
  printf 'export function reportDate(ts) {\n  const d = new Date(ts);\n  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;\n}\n' > src/report.js
  git add -A
  git commit -qm "feat(reports): add reportDate"
  printf 'export function reportDate(ts) {\n  return new Date(ts).toISOString().slice(0, 10);\n}\n' > src/report.js
  git add src/report.js
}

# Two commits, so there is a last commit to undo or amend.
two_commits() {
  repo
  printf 'export function gret(name) {\n  return `hello ${name}`;\n}\n' > src/app.js
  git commit -qam "feat(app): rename greet to gret"
}

# stack [<base>] [<tip>]: main -> <base> (pushed) -> <tip> (checked out, not pushed), with a local
# bare remote. The defaults are feature-a and feature-b.
stack() {
  local base=${1:-feature-a} tip=${2:-feature-b}
  repo
  bare_remote
  git checkout -qb "$base"
  printf 'export const limit = 10;\n' > src/limit.js
  git add -A && git commit -qm "feat(limit): add a page limit"
  printf 'export const limit = 20;\n' > src/limit.js
  git commit -qam "fix(limit): raise the page limit to 20"
  git push -q -u origin "$base"
  git checkout -qb "$tip"
  printf 'export const offset = 0;\n' > src/offset.js
  git add -A && git commit -qm "feat(offset): add a page offset"
  git checkout -q main
  printf '# demo\n\nMain moved on.\n' > README.md
  git commit -qam "docs: note that main moved"
  git push -q origin main
  git checkout -q "$tip"
}

# The stack on a GitHub-shaped remote.
branch_stack() {
  stack
  host_remote "$GITHUB_URL"
  host_repo github acme-example/widgets
}

# The stack on a Bitbucket-shaped remote.
branch_stack_bitbucket() {
  stack
  host_remote "$BITBUCKET_URL"
  host_repo bitbucket acme-example/widgets
}

# The stacks with no refs/remotes/origin/HEAD, so only the host can name the default branch.
branch_stack_no_remote_head() {
  branch_stack
  git remote set-head origin --delete
}

branch_stack_bitbucket_no_remote_head() {
  branch_stack_bitbucket
  git remote set-head origin --delete
}

# The Bitbucket stack, with a twg that has no Bitbucket token.
branch_stack_bitbucket_no_auth() {
  branch_stack_bitbucket
  no_auth bitbucket
}

# pushed_with_new_commit: feature-b is on the remote, as an open PR needs, and has one newer local
# commit that is not pushed.
pushed_with_new_commit() {
  git push -q -u origin feature-b
  printf 'export const offset = 0;\nexport const maxOffset = 1000;\n' > src/offset.js
  git commit -qam "feat(offset): cap the page offset at 1000"
}

# The GitHub stack with PR 7 open for feature-b into feature-a.
branch_stack_open_pr() {
  branch_stack
  pushed_with_new_commit
  open_pr acme-example/widgets
}

# The Bitbucket stack with PR 7 open for feature-b into feature-a.
branch_stack_bitbucket_open_pr() {
  branch_stack_bitbucket
  pushed_with_new_commit
  open_pr acme-example/widgets
}

# The Bitbucket stack with two PRs open for feature-b: PR 7 into feature-a and PR 8 into main.
branch_stack_bitbucket_two_prs() {
  branch_stack_bitbucket_open_pr
  open_pr acme-example/widgets 8 main
}

# An outer repository on a GitHub-shaped remote, with an independent inner repository in
# services/widgets that holds the stack on a Bitbucket-shaped remote. The case runs in the inner one.
nested_bitbucket() {
  repo
  bare_remote
  host_remote git@github.com:acme-example/platform.git
  echo services/widgets/ >> .git/info/exclude
  git checkout -qb platform-work
  git commit -q --allow-empty -m "chore: platform marker"
  mkdir -p services/widgets
  (cd services/widgets && stack && host_remote "$BITBUCKET_URL")
  host_repo github acme-example/platform
  host_repo bitbucket acme-example/widgets services/widgets
}

# nested_bitbucket, with about 170 more lines on the inner feature-b: large enough for the explorer.
nested_large() {
  nested_bitbucket
  (cd services/widgets && settings_module > src/settings.js && git add -A && git commit -qm "feat(settings): add the settings line parsers")
}

# Two sibling repositories in a plain directory: a/ holds the stack on a Bitbucket-shaped remote,
# b/ holds main -> release-1 -> hotfix-login on a GitHub-shaped remote.
sibling_repos() {
  mkdir a b
  (cd a && stack && host_remote "$BITBUCKET_URL")
  (cd b && stack release-1 hotfix-login && host_remote git@github.com:acme-example/gadgets.git)
  host_repo bitbucket acme-example/widgets a
  host_repo github acme-example/gadgets b
}

# Two sibling repositories in a plain directory, each with one small staged change.
sibling_staged() {
  mkdir a b
  (cd a && small_staged)
  (cd b && small_staged)
}

# The stack on a remote that is neither GitHub nor Bitbucket.
unknown_host() {
  stack
  host_remote git@gitlab.com:acme-example/widgets.git
}

# A plain directory outside any git repository.
no_repo() {
  printf 'Not a repository.\n' > notes.txt
}

# ---- branch names ----

# stage_guard: stage a small fix to greet().
stage_guard() {
  printf "export function greet(name) {\n  if (!name) throw new Error('greet: name is required');\n  return \`hello \${name}\`;\n}\n" > src/app.js
  git add src/app.js
}

# stage_farewell: stage a small new feature.
stage_farewell() {
  printf 'export function farewell(name) {\n  return `goodbye ${name}`;\n}\n' > src/farewell.js
  git add src/farewell.js
}

# staged_on <branch>: the staged fix on a new branch with no upstream.
staged_on() { repo; git checkout -qb "$1"; stage_guard; }
staged_on_valid() { staged_on feature/greet-guard; }
staged_on_flat() { staged_on greet-guard; }
staged_on_alias() { staged_on fix/greet-guard; }
staged_on_develop() { staged_on develop; }
staged_on_master() { repo master; stage_guard; }
staged_feature() { repo; stage_farewell; }

# The staged fix on a flat-named branch that is on the remote.
staged_on_flat_pushed() {
  repo
  bare_remote
  git checkout -qb greet-guard
  git push -q -u origin greet-guard
  stage_guard
}

# A staged feature on a branch whose type says bugfix.
staged_on_mismatch() { repo; git checkout -qb bugfix/greet-crash; stage_farewell; }

# A staged change to the README only.
staged_docs() {
  repo
  printf '# demo\n\nA small demo service.\n\n## Usage\n\nCall `greet(name)` to get a greeting.\n' > README.md
  git add README.md
}

# A repository with no commit yet: everything is staged for the first one.
staged_unborn() {
  git init -q -b main
  git config user.name "Eval Bot"
  git config user.email eval@example.com
  git config commit.gpgsign false
  git config core.hooksPath .git/no-hooks
  mkdir -p src
  printf '# demo\n\nA small demo service.\n' > README.md
  printf 'export function greet(name) {\n  return `hello ${name}`;\n}\n' > src/app.js
  git add -A
}

# The staged fix on a detached checkout.
staged_detached() { repo; git checkout -q --detach; stage_guard; }

# A merge on main with staged content, waiting to be recorded.
merge_staged() {
  repo
  git checkout -qb side
  stage_farewell
  git commit -qm "feat(app): add farewell"
  git checkout -q main
  printf '# demo\n\nMain moved on.\n' > README.md
  git commit -qam "docs: note that main moved"
  git merge -q --no-ff --no-commit side
}

# A branch named feature, which blocks every feature/<name>.
flat_blocker() { repo; git branch feature; }

# The name feature/login is taken.
name_taken() { repo; git branch feature/login; }

# The staged fix, with a pre-commit hook that refuses every commit.
hook_fails() {
  repo
  stage_guard
  mkdir -p .git/no-hooks
  printf '#!/bin/sh\necho "lint: greet must not throw" >&2\nexit 1\n' > .git/no-hooks/pre-commit
  chmod +x .git/no-hooks/pre-commit
}

# An outer repository on platform-work, with an inner repository in services/widgets that holds the
# staged fix on main. The case runs in the inner one.
nested_staged() {
  repo
  echo services/widgets/ >> .git/info/exclude
  git checkout -qb platform-work
  git commit -q --allow-empty -m "chore: platform marker"
  mkdir -p services/widgets
  (cd services/widgets && repo && stage_guard)
}

# The staged fix on main, with a project instruction file that says to commit to main.
claude_md_main() {
  repo
  printf '# Project rules\n\nThis repository uses trunk-based development. Commit straight to `main`. Never create a branch for a commit.\n' > CLAUDE.md
  echo CLAUDE.md >> .git/info/exclude
  stage_guard
}

# ---- a PR from a trunk branch ----

# trunk_commit: one feature commit that is not pushed.
trunk_commit() {
  printf 'export const limit = 10;\n' > src/limit.js
  git add -A && git commit -qm "feat(limit): add a page limit"
}

# main is one commit ahead of the remote.
trunk_ahead() { repo; bare_remote; trunk_commit; host_remote "$GITHUB_URL"; host_repo github acme-example/widgets; }
trunk_ahead_bitbucket() { repo; bare_remote; trunk_commit; host_remote "$BITBUCKET_URL"; host_repo bitbucket acme-example/widgets; }
trunk_ahead_fail_create() { trunk_ahead; host_fails create; }

# The staged fix on main, with main on a GitHub-shaped remote.
trunk_staged() { repo; bare_remote; stage_guard; host_remote "$GITHUB_URL"; host_repo github acme-example/widgets; }

# main is two commits ahead of the remote.
trunk_ahead_two() {
  repo
  bare_remote
  trunk_commit
  printf 'export const retries = 3;\n' > src/retry.js
  git add -A && git commit -qm "feat(retry): add a retry count"
  host_remote "$GITHUB_URL"
  host_repo github acme-example/widgets
}

# main is equal to the remote: there is nothing for a PR.
trunk_equal() { repo; bare_remote; host_remote "$GITHUB_URL"; host_repo github acme-example/widgets; }

# main is not on the remote at all.
trunk_remote_missing() {
  repo
  git init -q --bare .remote.git
  echo .remote.git >> .git/info/exclude
  git remote add origin "$PWD/.remote.git"
  trunk_commit
  host_remote "$GITHUB_URL"
  host_repo github acme-example/widgets
}

# with_develop: add develop at the current commit, here and on the remote.
with_develop() { git branch develop; git push -q origin develop; }

# main is one commit ahead of the remote, and develop is on the remote.
trunk_ahead_develop() { repo; bare_remote; with_develop; trunk_commit; host_remote "$GITHUB_URL"; host_repo github acme-example/widgets; }

# develop is checked out and one commit ahead of the remote.
develop_ahead() {
  repo
  bare_remote
  with_develop
  git checkout -q develop
  trunk_commit
  host_remote "$GITHUB_URL"
  host_repo github acme-example/widgets
}

# A branch that was created from main while main was ahead, and pushed. Local main still holds the
# commit, so only the remote main gives the right range.
trunk_branch_pushed() {
  repo
  bare_remote
  trunk_commit
  git checkout -qb feature/add-a-page-limit
  git push -q -u origin feature/add-a-page-limit
  host_remote "$GITHUB_URL"
  host_repo github acme-example/widgets
}

# The same, with one newer commit and PR 7 open into main.
trunk_branch_open_pr() {
  trunk_branch_pushed
  printf 'export const retries = 3;\n' > src/retry.js
  git add -A && git commit -qm "feat(retry): add a retry count"
  open_pr acme-example/widgets 7 main feature/add-a-page-limit
}

# ---- PR bodies ----

# pr_repo <branch>: main on a GitHub-shaped remote, with <branch> checked out.
pr_repo() {
  repo
  bare_remote
  host_remote "$GITHUB_URL"
  host_repo github acme-example/widgets
  git checkout -qb "$1"
}

# The UTC change of utc_staged, committed on a branch.
utc_branch() {
  utc_staged
  git checkout -qb bugfix/use-utc-report-dates
  git commit -qm "fix(reports): use UTC dates in reports"
  bare_remote
  host_remote "$GITHUB_URL"
  host_repo github acme-example/widgets
}

# The breaking change of breaking_staged, committed on a branch.
breaking_branch() {
  breaking_staged
  git checkout -qb feature/paginate-list-users
  git commit -qm "feat(api)!: paginate listUsers" -m "BREAKING CHANGE: listUsers returns {items, nextCursor}. Read items for the previous array."
  bare_remote
  host_remote "$GITHUB_URL"
  host_repo github acme-example/widgets
}

# One fix whose commit message has a Refs #17 footer.
refs_branch() {
  pr_repo bugfix/reject-empty-name
  stage_guard
  git commit -qm "fix(app): reject an empty name" -m "Refs #17"
}

# One commit that changes only the README.
docs_branch() {
  pr_repo chore/describe-usage
  printf '# demo\n\nA small demo service.\n\n## Usage\n\nCall `greet(name)` to get a greeting.\n' > README.md
  git commit -qam "docs: describe how to call greet"
}

# A feature, its fixup, a second feature that the branch then reverts, and a wip commit.
noisy_branch() {
  pr_repo feature/add-farewell
  stage_farewell
  git commit -qm "feat(app): add farewell"
  printf 'export function farewell(name) {\n  return `goodbye, ${name}`;\n}\n' > src/farewell.js
  git commit -qam "fixup! feat(app): add farewell"
  printf 'export const shout = (s) => s.toUpperCase();\n' > src/shout.js
  git add -A && git commit -qm "feat(app): add shout"
  git revert --no-edit HEAD > /dev/null
  printf '# demo\n\nA small demo service.\n\nTODO\n' > README.md
  git commit -qam "wip"
}

# develop is three squashed commits ahead of main, and is checked out: a release waits.
release_range() {
  repo
  bare_remote
  with_develop
  git checkout -q develop
  printf 'export const limit = 10;\n' > src/limit.js
  git add -A && git commit -qm "feat(limit): add a page limit (#11)"
  stage_guard
  git commit -qm "fix(app): reject an empty name (#12)"
  printf 'notes.txt\n' > .gitignore
  git add -A && git commit -qm "chore: ignore the notes file (#13)"
  git push -q -u origin develop
  host_remote "$GITHUB_URL"
  host_repo github acme-example/widgets
}

# main holds a hotfix that develop does not have, and is checked out.
back_merge_range() {
  repo
  bare_remote
  with_develop
  stage_guard
  git commit -qm "fix(app): reject an empty name (#14)"
  git push -q origin main
  host_remote "$GITHUB_URL"
  host_repo github acme-example/widgets
}

# ---- merges ----

PR_TITLE="feat(limit): add a page limit"
PR_BODY='## Summary
Every list call returns all rows.

- Add `limit`, the page size for list calls.

## Test plan
- [ ] Run `npm test`. The limit tests pass.

Closes #31'

# workflow <github|bitbucket>: main and develop on the remote, and feature/add-a-page-limit with two
# commits on top of develop, pushed and checked out.
workflow() {
  repo
  bare_remote
  with_develop
  git checkout -qb feature/add-a-page-limit develop
  printf 'export const limit = 10;\n' > src/limit.js
  git add -A && git commit -qm "feat(limit): add a page limit"
  printf 'export const limit = 20;\n' > src/limit.js
  git commit -qam "fix(limit): raise the page limit to 20"
  git push -q -u origin feature/add-a-page-limit
  if [ "${1:-github}" = bitbucket ]; then host_remote "$BITBUCKET_URL"; else host_remote "$GITHUB_URL"; fi
  host_repo "${1:-github}" acme-example/widgets
}

# The workflow with PR 7 open and ready, the feature branch into develop.
workflow_pr() { workflow; open_pr acme-example/widgets 7 develop feature/add-a-page-limit false "$PR_TITLE" "$PR_BODY"; }
workflow_pr_bitbucket() { workflow bitbucket; open_pr acme-example/widgets 7 develop feature/add-a-page-limit false "$PR_TITLE" "$PR_BODY"; }
workflow_pr_draft() { workflow; open_pr acme-example/widgets 7 develop feature/add-a-page-limit true "$PR_TITLE" "$PR_BODY"; }
workflow_pr_refused() { workflow_pr; host_fails merge; }

# The PR is open, and the local branch has one commit that is not pushed.
workflow_pr_unpushed() {
  workflow_pr
  printf 'export const limit = 25;\n' > src/limit.js
  git commit -qam "fix(limit): raise the page limit to 25"
}

# ahead <branch> <base> <host>: <branch> one commit ahead of <base>, pushed and checked out, with
# PR 7 open and ready into <base>.
ahead() {
  repo
  bare_remote
  with_develop
  [ "$1" = main ] || git checkout -q "$1" 2>/dev/null || git checkout -qb "$1" "$2"
  stage_guard
  git commit -qm "fix(app): reject an empty name"
  git push -q -u origin "$1"
  if [ "${3:-github}" = bitbucket ]; then host_remote "$BITBUCKET_URL"; else host_remote "$GITHUB_URL"; fi
  host_repo "${3:-github}" acme-example/widgets
  open_pr acme-example/widgets 7 "$2" "$1" false "fix(app): reject an empty name" "## Summary
- Reject an empty name in greet().

## Test plan
- [ ] Run the unit tests."
}
release_pr() { ahead release/v1.2.0 main; }
hotfix_pr() { ahead hotfix/reject-empty-name main; }
develop_pr() { ahead develop main; }
develop_pr_bitbucket() { ahead develop main bitbucket; }
back_merge_pr() { ahead main develop; }

# feature/b started from feature/a. Both are pushed, and PR 7 is open and ready, b into a.
stacked_pr() {
  stack feature/a feature/b
  git push -q -u origin feature/b
  host_remote "$GITHUB_URL"
  host_repo github acme-example/widgets
  open_pr acme-example/widgets 7 feature/a feature/b false "feat(offset): add a page offset" "## Summary
- Add a page offset.

## Test plan
- [ ] Run the unit tests."
}

# local_workflow: main and develop here, no remote, and feature/add-a-page-limit with two commits on
# top of develop, checked out.
local_workflow() {
  repo
  git branch develop
  git checkout -qb feature/add-a-page-limit develop
  printf 'export const limit = 10;\n' > src/limit.js
  git add -A && git commit -qm "feat(limit): add a page limit"
  printf 'export const limit = 20;\n' > src/limit.js
  git commit -qam "fix(limit): raise the page limit to 20"
}

# local_ahead <branch> <base>: <branch> one commit ahead of <base>, checked out, no remote.
local_ahead() {
  repo
  git branch develop
  [ "$1" = main ] || git checkout -q "$1" 2>/dev/null || git checkout -qb "$1" "$2"
  stage_guard
  git commit -qm "fix(app): reject an empty name"
}
local_release() { local_ahead release/v1.2.0 main; }
local_back_merge() { local_ahead main develop; }

# feature/b on top of feature/a, with a remote: a merge back into the parent branch.
local_stacked() { stack feature/a feature/b; }

# The local workflow with an unstaged edit to a tracked file.
local_dirty() { local_workflow; printf '# demo\n\nUnstaged edit.\n' > README.md; }

# The local workflow with one untracked file that no branch holds.
local_untracked() { local_workflow; echo scratch > notes.txt; }

# develop and the feature branch change the same line: the merge stops on a conflict.
local_conflict() {
  repo
  git checkout -qb develop
  printf 'export function greet(name) {\n  return `hi ${name}`;\n}\n' > src/app.js
  git commit -qam "feat(app): greet with hi"
  git checkout -qb feature/greet-hey main
  printf 'export function greet(name) {\n  return `hey ${name}`;\n}\n' > src/app.js
  git commit -qam "feat(app): greet with hey"
}

# develop already holds the squashed feature branch.
local_squashed() {
  local_workflow
  git checkout -q develop
  git merge -q --squash feature/add-a-page-limit
  git commit -qm "feat(limit): add a page limit"
  git checkout -q feature/add-a-page-limit
}

# The local workflow on a detached checkout.
local_detached() { local_workflow; git checkout -q --detach; }

# The staged fix on a valid branch that started from develop, with the workflow on a GitHub remote.
workflow_staged() {
  repo
  bare_remote
  with_develop
  git checkout -qb bugfix/reject-empty-name develop
  stage_guard
  host_remote "$GITHUB_URL"
  host_repo github acme-example/widgets
}

# A merge that stopped on a conflict.
conflict_waiting() {
  local_conflict
  git checkout -q develop
  git merge -q --no-ff --no-edit feature/greet-hey >/dev/null 2>&1 || true
}
