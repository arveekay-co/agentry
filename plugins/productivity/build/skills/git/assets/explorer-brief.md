# Explorer brief

Send the explorer with the Agent tool:

- `subagent_type`: `crew:balanced`
- `description`: a few words, such as "Read staged diff"
- `prompt`: the template below. Replace `<identity>` and `<commit | PR>`. Replace
  `<the commands>` with the command list from commit step 2 or PR step 5, with `<base>` filled in.
  Leave `<path>` for the explorer.

````
Read only. Do not edit, write, stage, commit, or push. Do not use cd or git -C.
First, run git rev-parse --absolute-git-dir. Compare the output with
<identity>
If they differ, you are in a different repository. Run nothing else. Report
only that output under NOT CHECKED.
Run only the commands below. Do not read files from disk: the working tree can
hold changes that are not in this <commit | PR>.

<the commands>

Report in exactly this format. Write "none" for an empty label. Quote names and
error lines exactly. Do not paste large parts of the diff.

LOG:          (commit) the log lines, verbatim
COMMITS:      (PR) per commit: short hash, header line, and the stated reason in a
              short quote. Mark wip, fixup!, and commits reverted in the range.
STAT:         files changed, insertions, deletions
CHANGES:      per change: before -> after, and side effects. Most important
              first, behavior before cosmetic. Group related files.
BREAKING:     what breaks for a user of this code, with the evidence
ERROR TEXT:   error or log lines that the change adds, fixes, or handles
NUMBERS:      figures written in the diff or the commit messages
REFERENCES:   issue numbers, commit hashes, and footers
TESTS:        test files added or changed, and what they cover
BINARY:       binary files
MISMATCH:     (PR) where a commit message says what the diff does not show
UNCOMMITTED:  (PR) the paths from git status
NOT CHECKED:  what you could not read, and why
````
