#!/usr/bin/env bash
# Rank the branches that the current branch could merge into, nearest first.
usage() {
  cat <<'USAGE'
Usage: resolve-base.sh <remote> [<default-branch>]

Ranks every local branch and every branch on <remote> as a possible PR base for
the current branch. Prints up to 5 lines, best first:

  <distance> <tier> <default> <branch>

  distance  commits on this branch since it left the candidate (lower wins)
  tier      1 = the candidate's tip is in this branch, 2 = both moved on
  default   0 = the candidate is <default-branch>, 1 = it is not

No output means that no branch is a plausible base.
Exit codes: 0 ranked (output can be empty), 2 usage error or not a git repository.
USAGE
}
case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  '') echo "error: <remote> is required." >&2; usage >&2; exit 2 ;;
esac
git rev-parse --git-dir >/dev/null 2>&1 || { echo "error: not inside a git repository." >&2; exit 2; }

REMOTE=$1; D=${2:-}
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
