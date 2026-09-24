# Fixture builders for the git skill evals. run.mjs sources this file in an empty directory and
# calls one builder, which leaves a repository for the agent to work in.
set -euo pipefail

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
  {
    echo '// Parses `key=value` settings lines.'
    for i in $(seq 0 27); do
      printf 'export function parseSetting%s(line) {\n' "$i"
      printf "  const [key, value] = line.split('=');\n"
      printf "  if (!key) throw new Error('empty key on line %s');\n" "$i"
      printf '  return { key: key.trim(), value: (value ?? "").trim() };\n}\n\n'
    done
  } > src/settings.js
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

# main -> feature-a (pushed) -> feature-b (checked out, not pushed), with a local bare remote.
branch_stack() {
  repo
  git init -q --bare .remote.git
  mkdir -p .git/info && echo .remote.git >> .git/info/exclude
  git remote add origin "$PWD/.remote.git"
  git push -q origin main
  git remote set-head origin main
  git checkout -qb feature-a
  printf 'export const limit = 10;\n' > src/limit.js
  git add -A && git commit -qm "feat(limit): add a page limit"
  printf 'export const limit = 20;\n' > src/limit.js
  git commit -qam "fix(limit): raise the page limit to 20"
  git push -q -u origin feature-a
  git checkout -qb feature-b
  printf 'export const offset = 0;\n' > src/offset.js
  git add -A && git commit -qm "feat(offset): add a page offset"
  git checkout -q main
  printf '# demo\n\nMain moved on.\n' > README.md
  git commit -qam "docs: note that main moved"
  git push -q origin main
  git checkout -q feature-b
}
