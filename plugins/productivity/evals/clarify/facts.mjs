// Deterministic fact checks for the `clarify` skill evals. They compare a source text with its
// rewrite: the exact text must be the same, the numbers must be the same, and the planted facts
// must be there. `commentsOnly` checks a rewrite of a JavaScript file.

import { sentences, strip } from './lint.mjs';

const FRONT = /^---\n(?:[\s\S]*?\n)?---[ \t]*(?:\n|$)/;
const FENCE = /^\s*(`{3,}|~{3,})/;
const INLINE = /(?<!`)(`+)(?!`)((?:(?!\n\s*\n)[\s\S])+?)(?<!`)\1(?!`)/g;
const TARGET = /\]\(\s*<?([^)\s>]+)[^)]*\)/g;
const DEFINITION = /^\s*\[[^\]]+\]:\s*<?([^\s>]+).*$/gm;
const BARE_URL = /https?:\/\/[^\s<>)\]]*[^\s<>)\].,;:!?]/g;
const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

const unix = (text) => text.replace(/\r\n?/g, '\n');
const tally = (list) => list.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map());
const hit = (re, text) => {
  re.lastIndex = 0;
  return re.test(text);
};

export function spans(markdown) {
  const text = unix(markdown);
  const front = text.match(FRONT)?.[0] ?? '';
  const out = { frontmatter: front.trimEnd(), fences: [], inline: [], urls: [], headings: [], quotes: [] };
  const rest = [];
  let fence = null;
  let quoting = false;
  for (const line of text.slice(front.length).split('\n')) {
    const mark = line.match(FENCE)?.[1];
    const quote = !fence && !mark && /^\s*>/.test(line);
    if (fence) {
      fence.lines.push(line);
      if (mark?.[0] === fence.mark[0] && mark.length >= fence.mark.length && !line.replace(FENCE, '').trim()) {
        out.fences.push(fence.lines.join('\n'));
        fence = null;
      }
    } else if (mark) fence = { mark, lines: [line] };
    else {
      rest.push(line);
      if (quote && quoting) out.quotes[out.quotes.length - 1] += `\n${line}`;
      else if (quote) out.quotes.push(line);
      else if (/^\s{0,3}#{1,6}\s/.test(line)) out.headings.push(line.trim());
    }
    quoting = quote;
  }
  if (fence) out.fences.push(fence.lines.join('\n'));

  let prose = rest.join('\n').replace(INLINE, (_, ticks, code) => {
    out.inline.push(code);
    return ' ';
  });
  for (const re of [TARGET, DEFINITION]) {
    prose = prose.replace(re, (_, url) => {
      out.urls.push(url);
      return ' ';
    });
  }
  out.urls.push(...(prose.match(BARE_URL) ?? []));
  return out;
}

const head = (text) => text.slice(0, 60).replace(/\n/g, '\\n');

export function compareExact(before, after) {
  const a = spans(before);
  const b = spans(after);
  const failures = [];
  if (a.frontmatter !== b.frontmatter) failures.push('the frontmatter changed');

  for (const [key, label] of [['fences', 'code block'], ['headings', 'heading']]) {
    const i = a[key].findIndex((x, n) => x !== b[key][n]);
    if (i >= 0 && i < b[key].length) failures.push(`${label} ${i + 1} changed: ${head(a[key][i])}`);
    if (a[key].length !== b[key].length) failures.push(`the source has ${a[key].length} ${label}(s) and the result has ${b[key].length}`);
  }

  const quotes = tally(b.quotes);
  for (const q of a.quotes) {
    if (!quotes.get(q)) failures.push(`a block quote is missing or changed: ${head(q)}`);
    else quotes.set(q, quotes.get(q) - 1);
  }
  for (const url of new Set(a.urls)) if (!b.urls.includes(url)) failures.push(`the URL ${url} is missing`);

  const kept = tally(b.inline);
  for (const [code] of tally(a.inline)) {
    const m = kept.get(code) ?? 0;
    // A rewrite can replace a repeated name with "it", so only a name that is gone fails.
    if (m === 0) failures.push(`the inline code \`${code}\` of the source is not in the result`);
  }
  return failures;
}

// The numbers in a text, as strings. `6,200` is 6200. A number that is part of an identifier
// (`sha256`, `x86`) is not a number, but a version behind `v` is.
function digits(text, strict = true) {
  const re = strict ? /(?:(?<![A-Za-z_\d.])|(?<=\b[vV]))\d+(?:\.\d+)*/g : /\d+(?:\.\d+)*/g;
  return text.replace(/\d{1,3}(?:,\d{3})+(?!\d)/g, (m) => m.replaceAll(',', '')).match(re) ?? [];
}

// The numbers in the prose. The word "one" is often not a number ("one of these", "one time"), so
// it is `soft`: it can stand for a `1`, but its own absence or addition is not a failure.
function numbers(markdown) {
  const prose = strip(markdown, { code: 'drop' });
  const words = [...prose.matchAll(new RegExp(`\\b(?:${NUMBER_WORDS.join('|')})\\b`, 'gi'))].map((m) => String(NUMBER_WORDS.indexOf(m[0].toLowerCase())));
  return { hard: [...digits(prose), ...words.filter((w) => w !== '1')], soft: words.filter((w) => w === '1') };
}

export function compareNumbers(before, after) {
  const a = numbers(before);
  const b = numbers(after);
  const result = tally([...b.hard, ...b.soft]);
  const source = new Set([...a.hard, ...a.soft, ...digits(unix(before), false)]);
  const failures = [];
  for (const [value] of tally(a.hard)) {
    const m = result.get(value) ?? 0;
    // A rewrite can state a repeated number one time, so only a number that is gone fails.
    if (m === 0) failures.push(`the number ${value} of the source is not in the result`);
  }
  for (const value of new Set(b.hard)) if (!source.has(value)) failures.push(`the result adds the number ${value}`);
  return failures;
}

// A fact is { name, any: [RegExp], with?: RegExp, same?: true }. One sentence must match a pattern
// of `any`. That sentence, or the sentence before or after it, must match `with`. With `same`,
// only that sentence can match `with`.
export function planted(text, { facts = [], forbidden = [] } = {}) {
  const all = sentences(text, { code: 'keep' }).map((s) => s.text);
  const prose = strip(text, { code: 'keep' });
  const failures = [];
  for (const fact of facts) {
    const kept = all.some((s, i) => {
      if (!fact.any.some((re) => hit(re, s))) return false;
      const near = fact.same ? [s] : [s, all[i - 1], all[i + 1]];
      return !fact.with || near.some((x) => x !== undefined && hit(fact.with, x));
    });
    if (!kept) failures.push(`lost: ${fact.name}`);
  }
  for (const { name, re } of forbidden) {
    re.lastIndex = 0;
    const m = re.exec(prose);
    if (m) failures.push(`forbidden: ${name}: ${m[0]}`);
  }
  return failures;
}

const nonBlank = (text) => unix(text).split('\n').map((l) => l.trimEnd()).filter(Boolean);

export function changedShare(before, after) {
  const source = nonBlank(before);
  const result = new Set(nonBlank(after));
  return source.length ? source.filter((l) => !result.has(l)).length / source.length : 0;
}

// JavaScript source without its comments. String and template literals are copied as they are, so
// a `//` inside one is not a comment.
function uncomment(source) {
  let code = '';
  let comments = 0;
  let quote = null;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    const two = source.slice(i, i + 2);
    if (quote) {
      code += c;
      if (c === '\\') code += source[++i] ?? '';
      else if (c === quote || (c === '\n' && quote !== '`')) quote = null;
    } else if (two === '//' && source[i - 1] !== '\\') {
      comments++;
      while (i + 1 < source.length && source[i + 1] !== '\n') i++;
    } else if (two === '/*') {
      comments++;
      const end = source.indexOf('*/', i + 2);
      i = end < 0 ? source.length : end + 1;
    } else {
      code += c;
      if (c === "'" || c === '"' || c === '`') quote = c;
    }
  }
  return { lines: nonBlank(code), comments };
}

export function commentsOnly(before, after) {
  const a = uncomment(unix(before));
  const b = uncomment(unix(after));
  const failures = [];
  const length = Math.max(a.lines.length, b.lines.length);
  for (let i = 0; i < length; i++) {
    if (a.lines[i] === b.lines[i]) continue;
    failures.push(`code changed outside comments near: ${(a.lines[i] ?? b.lines[i]).trim()}`);
    break;
  }
  if (a.comments && !b.comments) failures.push('the result has no comments, and the source had some');
  return failures;
}
