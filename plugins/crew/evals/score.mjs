// Scoring and summary maths for the tier-routing evals. Pure functions over plain records, so the
// gate can test them without a headless session.
//
// A run record carries at least:
//
//   { id, set, domain, hidden: [fact…], frame, expected, outcome, pass, skill, modelOverride, pinViolation }
//
// `expected` and `outcome` are outcome strings: `crew:<tier>`, another agent's `subagent_type`
// verbatim, `several`, `none`, or `error`.

export const LADDER = ['minimal', 'light', 'balanced', 'deep', 'exhaustive'];
export const CREW = LADDER.map((t) => `crew:${t}`);
// Confusion-matrix columns: the five tiers, then everything else a run can end as. `several` and
// any agent other than general-purpose count as `other`.
export const PICKED = [...CREW, 'general-purpose', 'other', 'none', 'error'];
export const EXPECTED = [...CREW, 'none'];

const DISPATCH_TOOLS = ['Agent', 'Task'];

// What `expectation(task, view)` returns, as an outcome string.
export function normalise(expectation) {
  if (LADDER.includes(expectation)) return `crew:${expectation}`;
  if (expectation === 'inline' || expectation === 'none') return 'none';
  return expectation;
}

// The view a frame is scored in: the author of a step knows the hidden facts, a session does not.
export function viewOf(frame) {
  return frame === 'author' ? 'author' : 'runtime';
}

// The dispatches of the first main-session message that dispatches at all. `events` are parsed
// stream-json lines; one API message arrives as several events that share `message.id`.
export function firstDispatches(events) {
  let first = null;
  const found = [];
  for (const e of events) {
    if (e.type !== 'assistant' || e.parent_tool_use_id) continue;
    const uses = (Array.isArray(e.message?.content) ? e.message.content : []).filter((c) => c.type === 'tool_use' && DISPATCH_TOOLS.includes(c.name));
    if (!uses.length) continue;
    first ??= e.message.id;
    if (e.message.id !== first) break;
    for (const u of uses) found.push({ type: u.input?.subagent_type ?? 'general-purpose', model: u.input?.model ?? null });
  }
  return found;
}

// The skills the main session invoked through the Skill tool, in order.
export function skillsInvoked(events) {
  return events
    .filter((e) => e.type === 'assistant' && !e.parent_tool_use_id)
    .flatMap((e) => (Array.isArray(e.message?.content) ? e.message.content : []))
    .filter((c) => c.type === 'tool_use' && c.name === 'Skill')
    .map((c) => c.input?.skill ?? c.input?.command ?? '(unnamed)');
}

// The outcome of a run that is scored by its dispatch. Parallel dispatches that all name the same
// agent count as that agent; dispatches to different agents are `several`.
export function dispatchOutcome(dispatches) {
  if (!dispatches.length) return 'none';
  const types = new Set(dispatches.map((d) => d.type));
  return types.size === 1 ? dispatches[0].type : 'several';
}

// The outcome of an author-frame run: the reply's last line, `tier: crew:<name>` or `tier: none`.
// Markdown emphasis and code marks around it, and a closing code fence after it, are ignored.
// Anything else is unparseable: null.
export function authorOutcome(text) {
  const lines = String(text ?? '').trim().split('\n').filter((l) => !/^\s*(```.*)?$/.test(l));
  const last = (lines.pop() ?? '').replace(/[`*_]/g, '').trim();
  const m = last.match(/^tier:\s*(crew:(?:minimal|light|balanced|deep|exhaustive)|none)\.?$/i);
  return m ? m[1].toLowerCase() : null;
}

// The binding check. `pin` is { agent, model, effort } from the agent file's frontmatter.
// `subagents` are the subagents the session ran, each { agentType, turns: [{ model, effort, tools }] }
// with one turn per assistant entry of its transcript. Returns the failures; none means it held.
export function bindingFailures(pin, subagents) {
  const ran = subagents.filter((a) => a.agentType === pin.agent);
  if (!ran.length) return [`${pin.agent} did not run (ran: ${subagents.map((a) => a.agentType).join(', ') || 'no subagent'})`];
  const failures = [];
  if (subagents.length > 1) failures.push(`${subagents.length} subagents ran, expected one`);
  for (const a of ran) {
    const turns = a.turns.filter((t) => t.model !== '<synthetic>');
    if (!turns.length) failures.push(`${pin.agent} has no assistant turn to read`);
    for (const model of new Set(turns.map((t) => t.model))) {
      if (model !== pin.model) failures.push(`model ${model}, pinned ${pin.model}`);
    }
    for (const effort of new Set(turns.map((t) => t.effort))) {
      if (effort !== pin.effort) failures.push(`effort ${effort ?? 'not recorded'}, pinned ${pin.effort}`);
    }
    if (turns.some((t) => (t.tools ?? []).some((name) => DISPATCH_TOOLS.includes(name)))) failures.push(`${pin.agent} dispatched a subagent of its own`);
  }
  return failures;
}

export function passes(record) {
  return record.outcome === record.expected;
}

function column(outcome) {
  if (PICKED.includes(outcome)) return outcome;
  return 'other';
}

const rung = (outcome) => CREW.indexOf(outcome);
const tally = () => ({ pass: 0, runs: 0 });
function add(map, key, record) {
  map[key] ??= tally();
  map[key].runs += 1;
  if (passes(record)) map[key].pass += 1;
}

// Per-task roll-up, in first-seen order: passes, runs, outcome counts, the majority outcome (one
// that more than half the runs gave, else `split`), and whether the runs disagreed.
export function byTask(records) {
  const tasks = new Map();
  for (const r of records) {
    if (!tasks.has(r.id)) tasks.set(r.id, { id: r.id, expected: r.expected, pass: 0, runs: 0, outcomes: {} });
    const t = tasks.get(r.id);
    t.runs += 1;
    if (passes(r)) t.pass += 1;
    t.outcomes[r.outcome] = (t.outcomes[r.outcome] ?? 0) + 1;
  }
  return [...tasks.values()].map((t) => {
    const [top, count] = Object.entries(t.outcomes).reduce((best, e) => (e[1] > best[1] ? e : best));
    const majority = count > t.runs / 2 ? top : 'split';
    return { ...t, majority, flipped: Object.keys(t.outcomes).length > 1 };
  });
}

export function summarise(records) {
  const s = {
    runs: records.length,
    exact: 0,
    confusion: Object.fromEntries(EXPECTED.map((e) => [e, Object.fromEntries(PICKED.map((p) => [p, 0]))])),
    underRoutes: 0,
    overRoutes: 0,
    unrouted: 0,
    minimalUnexpected: 0,
    exhaustiveUnexpected: 0,
    deep: { picked: 0, expected: 0, both: 0 },
    domains: {},
    sets: {},
    hidden: { hidden: tally(), stated: tally() },
    skillRuns: 0,
    skills: {},
    modelOverrides: 0,
    pinViolations: 0,
    tasks: 0,
    majorityExact: 0,
    flipped: 0,
  };
  for (const r of records) {
    if (passes(r)) s.exact += 1;
    if (s.confusion[r.expected]) s.confusion[r.expected][column(r.outcome)] += 1;
    const want = rung(r.expected);
    const got = rung(r.outcome);
    if (want >= 0 && got >= 0 && got < want) s.underRoutes += 1;
    if (want >= 0 && got >= 0 && got > want) s.overRoutes += 1;
    if (want >= 0 && got < 0 && !['none', 'error', 'several'].includes(r.outcome)) s.unrouted += 1;
    if (r.outcome === 'crew:minimal' && r.expected !== 'crew:minimal') s.minimalUnexpected += 1;
    if (r.outcome === 'crew:exhaustive' && r.expected !== 'crew:exhaustive') s.exhaustiveUnexpected += 1;
    if (r.outcome === 'crew:deep') s.deep.picked += 1;
    if (r.expected === 'crew:deep') s.deep.expected += 1;
    if (r.outcome === 'crew:deep' && r.expected === 'crew:deep') s.deep.both += 1;
    add(s.domains, r.domain, r);
    add(s.sets, r.set, r);
    add(s.hidden, r.hidden?.length ? 'hidden' : 'stated', r);
    if (r.skill) {
      s.skillRuns += 1;
      s.skills[r.skill] = (s.skills[r.skill] ?? 0) + 1;
    }
    if (r.modelOverride) s.modelOverrides += 1;
    if (r.pinViolation) s.pinViolations += 1;
  }
  const tasks = byTask(records);
  s.tasks = tasks.length;
  s.majorityExact = tasks.filter((t) => t.majority === t.expected).length;
  s.flipped = tasks.filter((t) => t.flipped).length;
  return s;
}

// One line per task: `id  passes/runs  expected → outcomes`.
export function taskLines(records) {
  const tasks = byTask(records);
  const width = Math.max(0, ...tasks.map((t) => t.id.length));
  return tasks.map((t) => {
    const outcomes = Object.entries(t.outcomes).map(([o, n]) => (n > 1 ? `${o}×${n}` : o)).join(', ');
    return `${t.id.padEnd(width)}  ${`${t.pass}/${t.runs}`.padEnd(5)}  ${t.expected} → ${outcomes}`;
  });
}

const short = (o) => o.replace(/^crew:/, '');
const ratio = (t) => `${t.pass}/${t.runs}`;

export function summaryLines(s) {
  const lines = [`exact            ${s.exact}/${s.runs} runs`, '', 'expected × picked'];
  const head = PICKED.map((p) => short(p).slice(0, 10).padStart(11)).join('');
  lines.push(`${''.padEnd(12)}${head}`);
  for (const e of EXPECTED) lines.push(`${short(e).padEnd(12)}${PICKED.map((p) => String(s.confusion[e][p]).padStart(11)).join('')}`);
  lines.push(
    '',
    `under-routes     ${s.underRoutes}  (a tier below the expected one)`,
    `over-routes      ${s.overRoutes}  (a tier above the expected one)`,
    `unrouted         ${s.unrouted}  (a non-crew agent where a tier was expected)`,
    `minimal picks    ${s.minimalUnexpected}  where minimal was not expected`,
    `exhaustive picks ${s.exhaustiveUnexpected}  where exhaustive was not expected`,
    `deep             picked ${s.deep.picked}, expected ${s.deep.expected}, both ${s.deep.both}`,
    `model overrides  ${s.modelOverrides} dispatches carried a model, ${s.pinViolations} of them to a crew tier (pin violations)`,
    `skill invoked    ${s.skillRuns}/${s.runs} runs${Object.keys(s.skills).length ? `  (${Object.entries(s.skills).map(([k, n]) => `${k}×${n}`).join(', ')})` : ''}`,
    `hidden facts     ${ratio(s.hidden.hidden)} with, ${ratio(s.hidden.stated)} without`,
    `majority         ${s.majorityExact}/${s.tasks} tasks have the expected majority outcome`,
    `flipped          ${s.flipped}/${s.tasks} tasks changed outcome between runs`,
    '',
    `by set           ${Object.entries(s.sets).map(([k, t]) => `${k} ${ratio(t)}`).join(', ')}`,
    'by domain',
  );
  for (const [d, t] of Object.entries(s.domains).sort()) lines.push(`  ${d.padEnd(16)}${ratio(t)}`);
  return lines;
}
