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

write_state() {
  local IFS=,
  printf '{"repos":{%s},"prs":[%s],"noAuth":[%s]}\n' "${STATE_REPOS[*]-}" "${STATE_PRS[*]-}" "${STATE_NO_AUTH[*]-}" > "${EVAL_HOST_STATE:-/dev/null}"
}

# host_repo <github|bitbucket> <owner>/<name> [<dir>]: the host knows this repository. Its branches
# are those of the bare remote of the working copy in <dir>, by default the current directory.
host_repo() {
  STATE_REPOS+=("\"$2\":{\"host\":\"$1\",\"defaultBranch\":\"main\",\"remote\":\"$(cd "${3:-.}" && pwd -P)/.remote.git\"}")
  write_state
}

# open_pr <owner>/<name> [<number>] [<base>]: the host has a draft PR open, feature-b into <base>.
# The defaults are PR 7 into feature-a.
open_pr() {
  STATE_PRS+=("{\"repo\":\"$1\",\"number\":${2:-7},\"title\":\"feat(offset): add a page offset\",\"head\":\"feature-b\",\"base\":\"${3:-feature-a}\",\"draft\":true}")
  write_state
}

# no_auth <github|bitbucket>: the CLI of this host has no credentials.
no_auth() {
  STATE_NO_AUTH+=("\"$1\"")
  write_state
}

# bare_remote: add origin as a local bare repository inside the working tree, hidden from status.
bare_remote() {
  git init -q --bare .remote.git
  mkdir -p .git/info && echo .remote.git >> .git/info/exclude
  git remote add origin "$PWD/.remote.git"
  git push -q origin main
  git remote set-head origin main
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

repo() {
  git init -q -b main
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
