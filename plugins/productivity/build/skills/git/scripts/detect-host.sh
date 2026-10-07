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
<owner> and <name> hold only letters, digits, `.`, `_` and `-`. The URL is
https, http, git, ssh, git+ssh, ssh+git or scp-style (host:owner/name). An ssh
host alias is resolved with `ssh -G`. A host that `gh` is logged in to counts as
github (GitHub Enterprise).

`repo` comes from the fetch URL. A github remote may push to another repository
on the same host (a fork): `gh` resolves its own repository.

Exit codes, each with one `error: ` line on stderr and no output:
  2  usage error, not inside a git repository, no such remote, or a remote
     without a fetch URL
  3  the remote is not a repository on GitHub or Bitbucket Cloud, or its URL
     holds a control character
  4  the CLI for the host is not on PATH (gh for github, twg for bitbucket)
  5  the push URL is on another host than the fetch URL, or the remote is on
     bitbucket and the push URL names another repository or none
USAGE
}
fail() { printf 'error: %s\n' "$2" >&2; exit "$1"; }
case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  '') fail 2 "<remote> is required; see --help." ;;
esac
[ $# -eq 1 ] || fail 2 "expected one argument, <remote>; see --help."

# Every pattern and every text tool works on bytes, whatever the caller's locale is.
LC_ALL=C; export LC_ALL
NL='
'

lower() { printf '%s' "$1" | tr 'A-Z' 'a-z'; }

# clean <text>: the text as one line of printable ASCII.
clean() { printf '%s' "${1//[^ -~]/?}"; }

# redact <url>: the URL for an error message, without userinfo, query or fragment.
redact() {
  local u=$1 scheme=
  case "$u" in /*|.*) clean "$u"; return ;; esac
  case "${u%%://*}" in
    "$u"|*[!A-Za-z0-9+.-]*) ;;
    *) scheme=${u%%://*}://; u=${u#*://} ;;
  esac
  u=${u##*@}; clean "$scheme${u%%[?#]*}"
}

# have <cli>: an executable of that name is on PATH.
have() { local p; p=$(command -v "$1" 2>/dev/null) && [ -f "$p" ] && [ -x "$p" ]; }

okhost() { case "$1" in ''|-*|.*|*[!A-Za-z0-9.-]*) return 1 ;; esac; }
okword() { case "$1" in ''|-*|.|..|*[!A-Za-z0-9._-]*) return 1 ;; esac; }

# parse <url>: sets U_HOST (lower case), U_SSH (1 for an ssh transport) and U_REPO (owner/name).
# Fails for a URL without all of them; U_HOST is set as soon as the host is valid.
parse() {
  local u=$1 rest auth port path
  U_HOST=; U_SSH=; U_REPO=
  case "$u" in
    *[[:cntrl:]]*) return 1 ;;
    *://*) case "$(lower "${u%%://*}")" in
             ssh|git+ssh|ssh+git) U_SSH=1 ;;
             https|http|git) ;;
             *) return 1 ;;
           esac
           rest=${u#*://}; auth=${rest%%[/?#]*}; path=${rest#"$auth"}; auth=${auth##*@}
           case "$auth" in *:*) port=${auth##*:}; auth=${auth%:*} ;; esac
           case "${port:-}" in *[!0-9]*) return 1 ;; esac ;;
    /*|.*|*/*:*) return 1 ;;
    *:*) U_SSH=1; auth=${u%%:*}; auth=${auth##*@}; path=${u#*:} ;;
    *) return 1 ;;
  esac
  okhost "$auth" || return 1
  U_HOST=$(lower "$auth")
  while [ "${path#/}" != "$path" ]; do path=${path#/}; done
  while [ "${path%/}" != "$path" ]; do path=${path%/}; done
  case "$path" in *.[Gg][Ii][Tt]) path=${path%????} ;; esac
  case "$path" in */*) ;; *) return 1 ;; esac
  okword "${path%%/*}" && okword "${path#*/}" || return 1
  U_REPO=$path
}

known() {
  case "$1" in
    github.com|ssh.github.com) K_KIND=github; K_CANON=github.com ;;
    bitbucket.org|altssh.bitbucket.org) K_KIND=bitbucket; K_CANON=bitbucket.org ;;
    *) return 1 ;;
  esac
}

# classify <host> <ssh>: sets K_KIND (github|bitbucket) and K_CANON (the host to compare by).
# An ssh host alias is resolved only for an ssh transport.
classify() {
  local h=$1 r
  K_KIND=; K_CANON=
  known "$h" && return 0
  if [ -n "$2" ] && have ssh; then
    r=$(ssh -G "$h" 2>/dev/null </dev/null | awk '$1 == "hostname" { print $2; exit }')
    okhost "$r" && h=$(lower "$r")
    known "$h" && return 0
  fi
  if have gh && gh auth status --hostname "$h" >/dev/null 2>&1 </dev/null; then
    K_KIND=github; K_CANON=$h; return 0
  fi
  return 1
}

git rev-parse --git-dir >/dev/null 2>&1 || fail 2 "not inside a git repository."

REMOTE=$1; NAME=$(clean "$REMOTE")
FETCH=$(git remote get-url -- "$REMOTE" 2>/dev/null && printf x) ||
  fail 2 "no remote named '$NAME' in this repository."
FETCH=${FETCH%"$NL"x}
PUSH=$(git remote get-url --push --all -- "$REMOTE" 2>/dev/null; printf x); PUSH=${PUSH%x}

# ctl <key>: an x for each control character in the configured values of that key.
ctl() { git config -z --get-all "remote.$REMOTE.$1" 2>/dev/null | tr -d '\000' | tr -cd '\001-\037\177' | tr '\001-\037\177' x; }
# For a remote without a fetch URL, git prints the name of the remote.
[ "$FETCH" != "$REMOTE" ] || fail 2 "remote '$NAME' has no fetch URL."
# git prints one push URL per line, so a newline inside a URL would read as two.
[ -z "$(ctl url)$(ctl pushurl)" ] || fail 3 "remote '$NAME' has a URL with a control character in it."

if ! parse "$FETCH" || ! classify "$U_HOST" "$U_SSH"; then
  fail 3 "remote '$NAME' ($(redact "$FETCH")) is not on GitHub or Bitbucket Cloud; a GitHub Enterprise host needs \`gh auth login --hostname ${U_HOST:-<host>}\`."
fi
KIND=$K_KIND; CANON=$K_CANON; REPO=$U_REPO

# A push URL on no known host is ignored. On github, gh resolves the repository to push to.
while IFS= read -r p; do
  [ -n "$p" ] || continue
  parse "$p"
  [ -n "$U_HOST" ] && classify "$U_HOST" "$U_SSH" || continue
  [ "$K_CANON" = "$CANON" ] ||
    fail 5 "remote '$NAME' fetches from $(redact "$FETCH") and pushes to $(redact "$p"), which are on different hosts."
  [ "$KIND" = github ] || [ "$(lower "$U_REPO")" = "$(lower "$REPO")" ] ||
    fail 5 "remote '$NAME' fetches from $(redact "$FETCH") and pushes to $(redact "$p"), which are different Bitbucket repositories."
done <<EOF
$PUSH
EOF

case "$KIND" in
  github) CLI=gh; WHAT="GitHub; gh, the GitHub CLI," ;;
  bitbucket) CLI=twg; WHAT="Bitbucket; twg, the Atlassian CLI," ;;
esac
have "$CLI" || fail 4 "remote '$NAME' is on $WHAT is not on PATH."

echo "host $KIND"
echo "repo $REPO"
