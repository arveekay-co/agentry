#!/usr/bin/env bash
# Keep the speak mode of the clarify skill across a context compaction.
#
#   clarify-speak.sh mark     On a typed command. Records that this session typed
#                             `/productivity:clarify speak`.
#   clarify-speak.sh remind   After a compaction. Prints the short rules as hook context when
#                             this session has the record, and nothing otherwise.
#
# Both read the hook input (JSON) on stdin. The record is an empty file named for the session
# under $CLAUDE_PLUGIN_DATA/clarify-speak. Every path exits 0, so the hook never blocks a prompt.

if [ "$1" = "--help" ] || [ "$1" = "-h" ]; then
  sed -n '2,9s/^# \{0,1\}//p' "$0"
  exit 0
fi

input=$(cat)
[ -n "$CLAUDE_PLUGIN_DATA" ] || exit 0
dir="$CLAUDE_PLUGIN_DATA/clarify-speak"

# The session id becomes a file name, so accept only the characters of an id.
session=$(printf '%s' "$input" | sed -n 's/.*"session_id"[[:space:]]*:[[:space:]]*"\([A-Za-z0-9_-]\{1,\}\)".*/\1/p' | head -n 1)
[ -n "$session" ] || exit 0

case "$1" in
  mark)
    printf '%s' "$input" | grep -Eq '"command_name"[[:space:]]*:[[:space:]]*"productivity:clarify"' || exit 0
    # The first word of the arguments is `speak`: the next character ends the string, is a space,
    # or starts the escape of a newline, a return, or a tab.
    printf '%s' "$input" | grep -Eq '"command_args"[[:space:]]*:[[:space:]]*"[[:space:]]*speak("|[[:space:]]|\\[nrt])' || exit 0
    mkdir -p "$dir" || exit 0
    : > "$dir/$session"
    # Records of old sessions have no more use.
    find "$dir" -type f -mtime +30 -delete 2>/dev/null
    ;;
  remind)
    [ -f "$dir/$session" ] || exit 0
    cat <<'JSON'
{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"The user typed `/productivity:clarify speak` earlier in this session. The speak mode stays on after this compaction. Do not acknowledge it again. Apply these rules to every response.\n\nWrite for a competent engineer who meets this work for the first time and does not remember the record IDs, the file names, or the earlier decisions.\n\n1. Keep the meaning. This outranks the other rules. Keep every fact, number, condition, caveat, qualifier, and stated certainty (can, may, could, should, must). To shorten a sentence, divide it. State only what you know.\n2. Copy code, commands, paths, identifiers, quoted output, and error messages character for character.\n3. Start with the subject and the answer. When you changed something, name the files and say whether the change is committed.\n4. The first time a name appears in a response (a record ID, file, script, branch, flag, function, or ticket), say what it does, not only what it is called. Each sentence must keep its meaning when the reader deletes every parenthesis and every identifier. Resolve references such as 'the fix we discussed' in place.\n5. An instruction names the exact file, the place, the change, and how the reader knows that it worked. Give commands in a form that the reader can copy. Write a decision for the user as a separate question, with the options and your recommendation.\n6. An instruction has 20 words or fewer. Any other sentence has 25 or fewer. Give one instruction in each sentence, with its condition first. Write one topic in each paragraph.\n7. Use the active voice when the text gives the actor, and keep the passive voice when the actor is unknown. Name only an actor that the text gives. Use the imperative for instructions, and simple tenses unless the tense is the fact. Use one name for one thing, and the common word. Keep the articles. Write two sentences where a semicolon would go.\n8. Answer the question, then stop: one to three sentences for a simple question, and no added sections for a direct question. State each fact one time. Remove the preamble and the repetition. Keep the facts and the explanations of names. Add a finding that the user did not ask for only when the user must act on it, in one or two sentences.\n9. A format that the user asks for comes first."}}
JSON
    ;;
esac
exit 0
