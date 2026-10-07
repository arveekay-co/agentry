#!/usr/bin/env node
// PreToolUse hook for the routing runs of run.mjs. It appends the hook input (one JSON line, with
// the tool name and tool input of the dispatch) to the file named by CREW_EVAL_DISPATCH_LOG, then
// stops the session, so the subagent never starts and the router cannot retry.

import fs from 'node:fs';

const input = fs.readFileSync(0, 'utf8');
if (process.env.CREW_EVAL_DISPATCH_LOG) fs.appendFileSync(process.env.CREW_EVAL_DISPATCH_LOG, `${input.trim()}\n`);
process.stdout.write(JSON.stringify({
  continue: false,
  stopReason: 'crew eval: dispatch recorded',
  hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: 'crew eval: dispatch recorded' },
}));
