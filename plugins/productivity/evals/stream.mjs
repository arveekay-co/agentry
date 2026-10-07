// Shared by the eval runners: read what one headless Claude Code run printed.

// Parse Claude Code's stream-json output into tool calls, tool results, the final text, and denials.
export function parse(stdout) {
  const run = { uses: [], results: new Map(), text: '', denials: [], finished: false };
  for (const line of stdout.split('\n')) {
    let e;
    try {
      e = JSON.parse(line);
    } catch {
      continue;
    }
    const content = Array.isArray(e.message?.content) ? e.message.content : [];
    for (const c of content) {
      if (c.type === 'tool_use') run.uses.push({ id: c.id, name: c.name, input: c.input ?? {}, parent: e.parent_tool_use_id ?? null });
      if (c.type === 'tool_result') {
        const text = typeof c.content === 'string' ? c.content : (c.content ?? []).map((x) => x.text ?? '').join('\n');
        run.results.set(c.tool_use_id, text);
      }
    }
    if (e.type === 'result') {
      run.finished = !e.is_error;
      run.text = e.result ?? '';
      run.denials = (e.permission_denials ?? []).map((d) => d.tool_input?.command ?? d.tool_name);
    }
  }
  return run;
}
