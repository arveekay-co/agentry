#!/usr/bin/env bash
# Name the code host and the repository behind one remote of the current repository.
usage() {
  cat <<'USAGE'
Usage: detect-host.sh <remote>

Reads the URLs of <remote> in the git repository of the current directory and
prints two lines:

  host github|bitbucket
  repo <owner>/<name>

For bitbucket, <owner> is the workspace and <name> is the repository slug.
An ssh host alias is resolved with `ssh -G`. A host that `gh` is logged in to
counts as github (GitHub Enterprise).

Exit codes, each with one `error: ` line on stderr and no output:
  2  usage error, not inside a git repository, or no such remote
  3  the remote is not on GitHub or Bitbucket Cloud
  4  the CLI for the host is not on PATH (gh for github, twg for bitbucket)
  5  the fetch and push URLs of the remote point at different repositories
USAGE
}
case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  '') echo "error: <remote> is required." >&2; usage >&2; exit 2 ;;
esac
git rev-parse --git-dir >/dev/null 2>&1 || { echo "error: not inside a git repository." >&2; exit 2; }

REMOTE=$1
FETCH=$(git remote get-url -- "$REMOTE" 2>/dev/null) && [ -n "$FETCH" ] ||
  { echo "error: no remote named '$REMOTE' in this repository." >&2; exit 2; }
PUSH=$(git remote get-url --push --all -- "$REMOTE" 2>/dev/null)

lower() { printf '%s' "$1" | tr '[:upper:]' '[:lower:]'; }

# redact <url>: the URL without its user[:password]@ part.
redact() {
  local u=$1 rest auth
  case "$u" in
    *://*) rest=${u#*://}; auth=${rest%%/*}
           printf '%s' "${u%%://*}://${auth##*@}${rest#"$auth"}" ;;
    /*|.*|*/*:*) printf '%s' "$u" ;;
    *:*) auth=${u%%:*}; printf '%s' "${auth##*@}:${u#*:}" ;;
    *) printf '%s' "$u" ;;
  esac
}

# parse <url>: sets U_HOST (lower case) and U_REPO (owner/name); fails for a URL without both.
parse() {
  local u=$1 rest auth path
  U_HOST=; U_REPO=
  case "$u" in
    file://*) return 1 ;;
    *://*) rest=${u#*://}; auth=${rest%%/*}
           case "$rest" in */*) path=${rest#*/} ;; *) path= ;; esac
           auth=${auth##*@}; auth=${auth%%:*} ;;
    /*|.*|*/*:*) return 1 ;;
    *:*) auth=${u%%:*}; auth=${auth##*@}; path=${u#*:} ;;
    *) return 1 ;;
  esac
  while [ "${path#/}" != "$path" ]; do path=${path#/}; done
  while [ "${path%/}" != "$path" ]; do path=${path%/}; done
  path=${path%.git}
  while [ "${path%/}" != "$path" ]; do path=${path%/}; done
  case "$path" in */*/*|/*|*/) return 1 ;; */*) ;; *) return 1 ;; esac
  case "$auth" in ''|-*) return 1 ;; esac
  U_HOST=$(lower "$auth"); U_REPO=$path
}

known() {
  case "$1" in
    github.com|ssh.github.com) K_KIND=github; K_CANON=github.com ;;
    bitbucket.org|altssh.bitbucket.org) K_KIND=bitbucket; K_CANON=bitbucket.org ;;
    *) return 1 ;;
  esac
}

# classify <host>: sets K_KIND (github|bitbucket) and K_CANON (the host to compare by).
classify() {
  local h=$1 r
  K_KIND=; K_CANON=
  known "$h" && return 0
  if command -v ssh >/dev/null 2>&1; then
    r=$(ssh -G "$h" 2>/dev/null </dev/null | awk '$1 == "hostname" { print $2; exit }')
    r=$(lower "$r")
    case "$r" in ''|-*) ;; *) h=$r ;; esac
    known "$h" && return 0
  fi
  if command -v gh >/dev/null 2>&1 && gh auth status --hostname "$h" >/dev/null 2>&1 </dev/null; then
    K_KIND=github; K_CANON=$h; return 0
  fi
  return 1
}

if ! parse "$FETCH" || ! classify "$U_HOST"; then
  echo "error: remote '$REMOTE' ($(redact "$FETCH")) is not on GitHub or Bitbucket Cloud; a GitHub Enterprise host needs \`gh auth login --hostname ${U_HOST:-<host>}\`." >&2
  exit 3
fi
KIND=$K_KIND; CANON=$K_CANON; REPO=$U_REPO

while IFS= read -r p; do
  [ -n "$p" ] || continue
  parse "$p" && classify "$U_HOST" || continue
  if [ "$K_CANON" != "$CANON" ] || [ "$(lower "$U_REPO")" != "$(lower "$REPO")" ]; then
    echo "error: remote '$REMOTE' fetches from $(redact "$FETCH") and pushes to $(redact "$p"), which are different repositories." >&2
    exit 5
  fi
done <<EOF
$PUSH
EOF

case "$KIND" in
  github) CLI=gh; WHAT="GitHub; gh, the GitHub CLI," ;;
  bitbucket) CLI=twg; WHAT="Bitbucket; twg, the Atlassian CLI," ;;
esac
command -v "$CLI" >/dev/null 2>&1 || { echo "error: remote '$REMOTE' is on $WHAT is not on PATH." >&2; exit 4; }

echo "host $KIND"
echo "repo $REPO"
