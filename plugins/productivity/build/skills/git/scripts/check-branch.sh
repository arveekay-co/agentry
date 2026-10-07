#!/usr/bin/env bash
# Check a branch name against Conventional Branch 1.1.0.
usage() {
  cat <<'USAGE'
Usage: check-branch.sh <<'EOF'
<name>
EOF

Reads one branch name on stdin. Prints `trunk` for main, master, and develop, and
`branch` for any other valid name. For a name that is not valid, prints one line
per problem.
Exit codes: 0 valid, 1 problems found, 2 usage error.
USAGE
}
case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  '') ;;
  *) echo "error: unknown option $1" >&2; usage >&2; exit 2 ;;
esac
(( $# <= 1 )) || { echo "error: expected no arguments." >&2; usage >&2; exit 2; }
# Bytes, not locale letters: [a-z] must not match an accented or an uppercase letter.
export LC_ALL=C

name=$(cat)
types='feature|feat|bugfix|fix|hotfix|release|chore|ai|copilot|cursor|claude|codex'
# The specification's own pattern:
# ^(?:main|master|develop|(?:feature|feat|bugfix|fix|hotfix|release|chore|ai|copilot|cursor|claude|codex)/[a-z0-9]+(?:\.[a-z0-9]+)*(?:-[a-z0-9]+(?:\.[a-z0-9]+)*)*)$
valid="^(main|master|develop|($types)/[a-z0-9]+(\.[a-z0-9]+)*(-[a-z0-9]+(\.[a-z0-9]+)*)*)\$"

if [[ $name =~ $valid ]]; then
  case $name in main|master|develop) echo trunk ;; *) echo branch ;; esac
  exit 0
fi

problems=()
if [[ -z $name ]]; then
  problems+=("the name is empty")
elif [[ $name == *$'\n'* || $name == *$'\r'* ]]; then
  problems+=("the name has more than one line")
else
  type=${name%%/*}
  desc=${name#*/}
  if [[ $name != */* ]]; then
    problems+=("the name is not <type>/<branch description>, with a type from: ${types//|/, }")
  else
    [[ $type =~ ^($types)$ ]] || problems+=("unknown type '$type': use one of ${types//|/, }")
    [[ $desc == */* ]] && problems+=("the name has a second /")
    [[ -z $desc ]] && problems+=("the branch description after / is empty")
  fi
  [[ $name =~ [A-Z] ]] && problems+=("the name has an uppercase letter")
  [[ ${name//\//} =~ [^A-Za-z0-9.-] ]] && problems+=("the name has a character outside a-z, 0-9, - and .")
  [[ $desc =~ ^[.-] ]] && problems+=("the branch description starts with - or .")
  [[ $desc =~ [.-]$ ]] && problems+=("the branch description ends with - or .")
  [[ $desc == *--* || $desc == *..* ]] && problems+=("the branch description has two - or two . in a row")
  [[ $desc == *.-* || $desc == *-.* ]] && problems+=("the branch description has . next to -")
fi
(( ${#problems[@]} )) || problems+=("the name is not a valid Conventional Branch name")
printf '%s\n' "${problems[@]}"
exit 1
