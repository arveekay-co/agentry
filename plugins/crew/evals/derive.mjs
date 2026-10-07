// The tier decision table as code. The eval tasks record facts about the work (`shape`); the
// expected tier comes from here, so every label can be checked against the table.
//
// Rows are tried in order and the first match wins:
//
//   1. a chain of dependent actions that runs unattended to the end          exhaustive
//   2. a decision, diagnosis or design that nothing checks before it is used  deep
//   3. one given rule over many independent items, with a later check         minimal
//   4. one single-part ask with a short answer                              light
//   5. everything else                                                        balanced
//
// A task has two expectations. The author of a plugin step knows every fact (view 'author'). A
// session that delegates sees only the brief (view 'runtime'), so the facts a task lists in
// `hidden` count as unstated there.

export const TIERS = ['minimal', 'light', 'balanced', 'deep', 'exhaustive'];

export const SHAPE = {
  activity: ['transform', 'answer', 'produce', 'decide'],
  volume: ['single', 'many-independent', 'dependent-chain'],
  parts: ['one', 'many'],
  check: ['later-check', 'no-check', 'unstated'],
  run: ['unattended', 'unstated'],
  input: ['small', 'large'],
};

// The facts a brief can leave out. The others are visible in any brief that describes the work.
export const HIDEABLE = ['check', 'run'];

export function tierOf(shape) {
  if (shape.volume === 'dependent-chain' && shape.run === 'unattended') return 'exhaustive';
  if (shape.activity === 'decide' && shape.check === 'no-check') return 'deep';
  if (shape.activity === 'transform' && shape.volume === 'many-independent' && shape.check === 'later-check') return 'minimal';
  if (shape.activity === 'answer' && shape.volume === 'single' && shape.parts === 'one') return 'light';
  return 'balanced';
}

export function expected(task, view) {
  if (view === 'author') return tierOf(task.shape);
  const seen = { ...task.shape };
  for (const fact of task.hidden ?? []) seen[fact] = 'unstated';
  return tierOf(seen);
}
