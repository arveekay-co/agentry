# Write mode

Rewrite the prose of one file so that it follows the rules in `SKILL.md`. The file keeps its
facts, its structure, and its reader.

## 1. Find the file

Resolve the path from the working directory. In each of these cases, leave the file as it is,
give the reason, and stop.

- The file does not exist, or the path is a directory.
- The file is binary.
- The file is data or generated output: JSON, YAML, CSV, a lockfile, or a file whose header says
  that a tool generated it.
- The exact words of the file are fixed: a license, legal text, or the released entries of a
  changelog.
- The prose is not in English.

## 2. Read the file

Read the complete file. If one read does not return all of it, read the remaining parts before you
change anything. Then work on one section at a time.

Find the reader that the file addresses, and keep that reader. A prompt or a skill file stays
written for its model. A tutorial stays written for its beginner.

## 3. List the facts

Before you rewrite a section, list what it states:

- numbers and units, commands, paths, and identifiers
- conditions, exceptions, and negations
- qualifiers and words of certainty (`may`, `must`, "usually", "only")
- tenses that carry meaning
- warnings

## 4. Rewrite in place

Change the file with the Edit tool, one section at a time.

- Keep the headings, their order, and their text. Links can point to them.
- Keep the link targets, the tables, and the order of the steps.
- Keep the width at which the file wraps its lines.
- A step does one action. Divide a step that has more than one action into steps, in the same
  order. Put the notes and the warnings of a step with that step.
- Copy the exact text that `SKILL.md` names, character for character.
- In a table, rewrite the prose in the cells. Keep the rows and the columns.
- In a source code file, rewrite the comments and the documentation strings only. Keep the code
  and the other string values.
- Write full forms: "do not", "it is". A contraction stays only in exact text.
- Apply each rule of `SKILL.md` to each sentence. Three forms show that a sentence is not
  complete: the passive voice with a known actor, a step worded as advice, and a noun in the
  place of an action.
- State a fact one time. Remove a sentence that only repeats the sentence before it.
- Text that already follows the rules stays as it is.

## 5. Check the facts

Compare the list from step 3 with the new text of the section. Each item must be there, attached
to the same subject, with the same certainty. Where an item is missing or changed, correct only
that sentence.

## 6. Report what is unclear

Where the source is ambiguous, or seems wrong, keep its text and report the place as a question.
The rewrite states only the facts, the actors, and the steps that the source gives.

## 7. Report

Give the report in this order:

1. The file, and whether you changed it.
2. The types of change that you made.
3. What you kept unchanged, and why.
4. The questions from step 6.

Change only the named file. Leave the staging and the commit to the user.
