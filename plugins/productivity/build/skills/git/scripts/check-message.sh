#!/usr/bin/env bash
# Check a draft commit message (or, with --title, a PR title) against the header-line rules.
usage() {
  cat <<'USAGE'
Usage: check-message.sh [--title] <<'EOF'
<message>
EOF

Reads the draft on stdin. Prints one line per problem.
  --title   check only the header line (for a PR title)
Exit codes: 0 no problems, 1 problems found, 2 usage error.
USAGE
}
title_only=false
case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  --title) title_only=true ;;
  '') ;;
  *) echo "error: unknown option $1" >&2; usage >&2; exit 2 ;;
esac

msg=$(cat)
subject=${msg%%$'\n'*}
types='feat|fix|perf|refactor|docs|test|build|ci|chore|style|revert'
problems=()

[[ $subject =~ ^($types)(\([^()[:space:]]+\))?!?:\ [^[:space:]] ]] ||
  problems+=("header is not <type>(<scope>)!: <description>, with a type from: ${types//|/, }")
(( ${#subject} <= 72 )) || problems+=("header has ${#subject} characters, more than 72: shorten the description")
[[ $subject =~ [.!?]$ ]] && problems+=("header ends with punctuation")
if ! $title_only; then
  [[ $msg == *$'\n'* && ${msg#*$'\n'} != $'\n'* && -n ${msg#*$'\n'} ]] &&
    problems+=("put one blank line after the header")
  [[ $subject =~ ^[a-z]+(\([^\)]*\))?!: && $msg != *$'\nBREAKING CHANGE: '* ]] &&
    problems+=("header has ! but the message has no 'BREAKING CHANGE: ' footer")
fi

(( ${#problems[@]} == 0 )) && exit 0
printf '%s\n' "${problems[@]}"
exit 1
