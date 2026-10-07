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
  # A footer counts only in the last paragraph. BREAKING-CHANGE is the same token.
  last=${msg##*$'\n\n'}
  [[ $msg == *$'\n\n'* ]] || last=
  bang=false; footer=false
  [[ $subject =~ ^[a-z]+(\([^\)]*\))?!: ]] && bang=true
  [[ $'\n'$last =~ $'\n'BREAKING[\ -]CHANGE:\ [^[:space:]] ]] && footer=true
  $bang && ! $footer &&
    problems+=("header has ! but the last paragraph has no 'BREAKING CHANGE: <description>' footer: keep all footers in one paragraph")
  $footer && ! $bang &&
    problems+=("message has a 'BREAKING CHANGE: ' footer but the header has no ! before the colon")
fi

(( ${#problems[@]} == 0 )) && exit 0
printf '%s\n' "${problems[@]}"
exit 1
