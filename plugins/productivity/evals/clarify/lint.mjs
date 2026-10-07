// Deterministic lint for the `clarify` skill evals. It measures the rules of the skill that a
// script can count: the word limits, the paragraph length, semicolons, contractions, the banned
// words, and text that drops its articles and verbs. The input is Markdown.
//
// `strip` and `sentences` take an optional second argument, { code }. It says what an inline code
// span becomes: 'token' (the word CODE, the default), 'keep' (its content), or 'drop' (nothing).
// facts.mjs uses the other two.

const FRONT = /^---\n(?:[\s\S]*?\n)?---[ \t]*(?:\n|$)/;
const FENCE = /^\s*(`{3,}|~{3,})/;
const ITEM = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?(.*)$/;
const RULE = /^\s*(?:=+|--|([-*_])(?:\s*\1){2,})\s*$/;
const SETEXT = /^\s*(?:=+|-+)\s*$/;
const SEPARATOR = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;
const isSeparator = (line) => line !== undefined && line.includes('|') && SEPARATOR.test(line);

// One private-use character stands for one code span, and another for one parenthetical. A
// placeholder has no space and no period, so it is one word and it never splits a sentence.
const CODE_AT = 0xe000;
const PAREN_AT = 0xf000;
const DOT = '';
const HELD = '-';
const hold = (list, at, value) => String.fromCharCode(at + Math.min(list.push(value) - 1, 0x7ff));

const IMPERATIVES = new Set(`run open set add remove delete install check make use click type enter select start stop
  restart copy paste save edit change update create replace find go press wait call pass put move rename read write
  close verify confirm do keep leave send push pull commit merge revert stage export import build deploy test log see
  note apply attach connect disable enable give include name print record report restore upload download ask try turn
  choose clear compare define divide ensure fetch follow ignore list load mark reload repeat reset review skip switch
  cite describe state say resolve rewrite quote`.split(/\s+/));
const LEAD = /^(?:(?:step\s+)?\d+[.):]\s+|(?:first|second|third|then|next|finally|lastly|now|also|please)\b,?\s+)*/i;
const AUX = new Set('is are was were be been has have had do does did can could may might must should will would'.split(' '));
// More words that show a verb: other forms of the verbs above, subject pronouns, common irregular
// past forms, and common verbs that follow a plural subject in the base form.
const VERBS = new Set(`am being shall cannot i we you they he she it ran went made took got saw found gave sent kept left
  wrote built broke fell came became began knew held told cut lost meant led chose agree fail work need exist differ
  match happen occur depend return contain require show mean take come become get hold know appear remain support
  allow cause share break grow stay live point`.split(/\s+/));
// Words that end like a verb form and are not one.
const NOUNS = new Set(`this its as less always status class process access address alias analysis basis bus across plus
  minus perhaps thus us yes series previous various sometimes during thing nothing something anything everything
  string speed hundred indeed red`.split(/\s+/));
const PARTICIPLES = `been done made sent set run built kept left lost found given taken written read shown known seen
  put cut held told sold paid said got gotten gone begun broken chosen dropped driven eaten fallen forgotten hidden
  thrown torn won worn stuck shut split spent hit bound brought bought caught fed felt heard laid led met meant reset
  overwritten rewritten withdrawn`.split(/\s+/).join('|');
const BE = '(?:am|is|are|was|were|be|been|being)';
const ADVERB = '(?:(?:not|\\w+ly)\\s+)?';
const PASSIVE = new RegExp(`\\b${BE}\\s+${ADVERB}(?:\\w+ed|${PARTICIPLES})\\b`, 'gi');
const PERFECT = new RegExp(`\\b(?:has|have|had)\\s+${ADVERB}(?:\\w+ed|${PARTICIPLES})\\b`, 'gi');
const PROGRESSIVE = new RegExp(`\\b${BE}\\s+${ADVERB}\\w+ing\\b`, 'gi');
const CONTRACTION = /\b(?:[a-z]+n't|[a-z]+'(?:re|ve|ll|d|m)|(?:it|that|there|here|what|let)'s)\b/gi;
const BANNED = /\b(?:utili[sz](?:e|es|ed|ing)|(?:initiat|commenc|facilitat)(?:e|es|ed|ing)|due to the fact that|prior to|in order to|in the event that|leverag(?:e|es|ing))\b/gi;
// A number and the abbreviation of its unit are one word: `30 s`, `200 ms`, `5 GB`, `50 %`.
const UNIT = /(\d[\d.,]*) ?(?:%|(?:[nµmk]?s|min|hr?|[kKMGT]i?B|B|[kMG]?Hz|px|pt|r?em|[cmk]?m|k?g|[kMG]?bps|rpm|fps)(?![\w-]))/g;
const WORD = new RegExp(`[\\p{L}\\p{N}${HELD}]`, 'u');

// The Markdown without the frontmatter, the fenced blocks, and the HTML comments.
function body(markdown) {
  const out = [];
  let fence = null;
  for (const line of markdown.replace(/\r\n?/g, '\n').replace(FRONT, '').split('\n')) {
    const mark = line.match(FENCE)?.[1];
    if (fence) {
      if (mark?.[0] === fence[0] && mark.length >= fence.length && !line.replace(FENCE, '').trim()) fence = null;
    } else if (mark) {
      fence = mark;
      out.push('');
    } else out.push(line);
  }
  return out.join('\n').replace(/<!--[\s\S]*?-->/g, '');
}

// Inline Markdown to plain words. A code span becomes a placeholder, a link keeps its text, and a
// URL becomes nothing.
function inline(text, codes) {
  return text
    .replace(/[’‘]/g, "'")
    .replace(/(`+)(.+?)\1(?!`)/g, (_, ticks, code) => hold(codes, CODE_AT, code.trim()))
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/!?\[([^\]]*)\]\[[^\]]*\]/g, '$1')
    .replace(/<?\bhttps?:\/\/[^\s<>)\]]*[^\s<>)\].,;:!?]>?/g, '')
    .replace(/&(?:[a-z]+|#\d+);/gi, ' ')
    .replace(/\*\*|__|~~/g, '')
    .replace(/(?<![\w*])[*_](?=\S)|(?<=\S)[*_](?![\w*])/g, '')
    .replace(/\\([\\`*_{}[\]()#+\-.!|>])/g, '$1');
}

const cells = (row) => (row.match(/(?:`[^`]*`|\\\||[^|])+/g) ?? []).map((c) => c.trim()).filter(Boolean);

// The prose blocks in order: paragraphs, list items, and table cells. Headings, block quotes,
// separator rows, rules, and link definitions are left out.
function parse(markdown) {
  const lines = body(markdown).split('\n');
  const codes = [];
  const blocks = [];
  let open = null; // the paragraph or the list item that a plain line continues
  let table = false;
  const start = (kind, text) => blocks.push((open = { kind, text }));
  for (const [i, line] of lines.entries()) {
    const item = line.match(ITEM);
    table = line.includes('|') && (table || /^\s*\|/.test(line) || isSeparator(lines[i + 1]));
    if (!line.trim() || /^\s*>/.test(line) || /^\s{0,3}#{1,6}(?:\s|$)/.test(line) || /^\s*\[[^\]]+\]:\s*\S/.test(line)) open = null;
    else if (table) {
      open = null;
      if (!isSeparator(line)) for (const cell of cells(line)) blocks.push({ kind: 'cell', text: cell });
    } else if (RULE.test(line) || (open?.kind === 'para' && SETEXT.test(line))) {
      if (open?.kind === 'para' && SETEXT.test(line)) blocks.pop(); // a setext heading
      open = null;
    } else if (item) start('item', item[1]);
    else if (open) open.text += ` ${line.trim()}`;
    else start('para', line.trim());
  }
  for (const b of blocks) b.text = inline(b.text, codes).replace(/\s+/g, ' ').trim();
  return { blocks: blocks.filter((b) => b.text), codes };
}

const render = (text, codes, code = 'token') =>
  text.replace(/[-]/g, (c) => (code === 'keep' ? codes[c.charCodeAt(0) - CODE_AT] : code === 'drop' ? '' : 'CODE'));

function countWords(text) {
  return text.replace(UNIT, (m) => m.replace(' ', '')).replace(/[—–]/g, ' ').split(/\s+/).filter((w) => WORD.test(w)).length;
}

// Split one block into sentences. Parentheticals are held first, so a period inside one does not
// end the sentence and the parenthetical counts as one word.
function split(text) {
  const held = [];
  let t = text;
  for (let last; last !== t; ) {
    last = t;
    t = t.replace(/\([^()]*\)/g, (p) => hold(held, PAREN_AT, p));
  }
  t = t.replace(/\b(?:e\.g|i\.e|etc|vs)\./gi, (m) => m.replaceAll('.', DOT)).replace(/\.{2,}/g, (m) => DOT.repeat(m.length));
  const parts = t.split(new RegExp(`(?<=[.?!]["'”)\\]]?)\\s+(?=["'“(\\[]?[A-Z0-9${HELD}])`));
  const restore = (s) => {
    let out = s.replaceAll(DOT, '.');
    while (/[-]/.test(out)) out = out.replace(/[-]/g, (c) => held[c.charCodeAt(0) - PAREN_AT]);
    return out;
  };
  return parts.map((p) => ({ text: restore(p).trim(), words: countWords(p) })).filter((s) => s.words);
}

const firstWord = (s) => s.match(/^[^\p{L}\p{N}]*([a-z]+)\b(?!')/iu)?.[1].toLowerCase();
const bare = (w) => w.toLowerCase().replace(/[^a-z']/g, '');

function imperative(clause) {
  const s = clause.replace(/^[^\p{L}\p{N}]+/u, '').replace(LEAD, '');
  if (/^(?:do not|don't|never)\b/i.test(s)) return true;
  const next = s.split(/\s+/).slice(1, 3).map(bare);
  return IMPERATIVES.has(firstWord(s)) && !next.some((w) => AUX.has(w) || w === 'of');
}

// An instruction starts with an imperative verb, after an optional ordinal marker or an optional
// condition clause that ends in a comma.
function isInstruction(text) {
  if (/\?["')]*$/.test(text)) return false;
  if (imperative(text)) return true;
  const s = text.replace(/^[^\p{L}\p{N}]+/u, '').replace(LEAD, '');
  if (!/^(?:if|when|before|after|once|unless|while)\b/i.test(s)) return false;
  return s.split(/,\s+/).slice(1).some(imperative);
}

// Every sentence with the block that it comes from.
function analyze(markdown, code) {
  const { blocks, codes } = parse(markdown);
  for (const b of blocks) {
    const all = split(b.text).map((s) => {
      const text = render(s.text, codes, code);
      const kind = isInstruction(render(s.text, codes)) ? 'instruction' : 'other';
      return { text, words: s.words, limit: kind === 'instruction' ? 20 : 25, kind };
    });
    const total = all.reduce((n, s) => n + s.words, 0);
    b.sentences = b.kind === 'cell' && total < 2 ? [] : all;
    b.exempt = b.kind === 'cell' || (b.kind === 'item' && total < 4);
    b.text = render(b.text, codes, code);
  }
  return blocks;
}

export function strip(markdown, { code = 'token' } = {}) {
  return analyze(markdown, code).map((b) => b.text).join('\n');
}

export function sentences(markdown, { code = 'token' } = {}) {
  return analyze(markdown, code).flatMap((b) => b.sentences);
}

const proseWords = (text) => text.split(/[^A-Za-z'-]+/).filter((w) => /[a-z]/i.test(w) && w !== 'CODE');

function verbless(s) {
  if (s.words < 3 || s.kind === 'instruction') return false;
  const words = proseWords(s.text).map(bare);
  if (words.length < 3) return false;
  return !words.some((w) => AUX.has(w) || VERBS.has(w) || IMPERATIVES.has(w) || w.includes("'") || (/(?:s|ed|ing)$/.test(w) && !NOUNS.has(w)));
}

const excerpt = (text) => `${text.split(/\s+/).slice(0, 12).join(' ')}…`;
const hits = (re, text) => [...text.matchAll(re)].map((m) => m[0]);

export function lint(markdown, { mode } = {}) {
  const blocks = analyze(markdown);
  const all = blocks.flatMap((b) => b.sentences);
  const prose = blocks.map((b) => b.text).join('\n');
  const checked = blocks.filter((b) => !b.exempt);
  const words = checked.flatMap((b) => proseWords(b.text));
  const articles = words.filter((w) => /^(?:a|an|the)$/i.test(w)).length;

  const over = all.filter((s) => s.words > s.limit).map(({ text, words, limit }) => ({ text, words, limit }));
  const overRate = all.length ? over.length / all.length : 0;
  const paragraphs = blocks.filter((b) => b.kind === 'para' && b.sentences.length > 6).map((b) => ({ sentences: b.sentences.length, text: b.text }));
  const semicolons = all.filter((s) => s.text.includes(';')).map((s) => s.text);
  const contractions = hits(CONTRACTION, prose);
  const banned = hits(BANNED, prose).map((p) => p.toLowerCase());
  const telegraphic = {
    articleDensity: words.length ? articles / words.length : 0,
    verbless: checked.flatMap((b) => b.sentences).filter(verbless).map((s) => s.text),
  };

  const failures = [];
  if (overRate > 0.05 && over.length > 1) failures.push(`${over.length} of ${all.length} sentences are over the word limit, such as: ${excerpt(over[0].text)}`);
  for (const s of all.filter((x) => x.words > 35)) failures.push(`a sentence has ${s.words} words: ${excerpt(s.text)}`);
  for (const p of paragraphs) failures.push(`a paragraph has ${p.sentences} sentences, and the limit is 6: ${excerpt(p.text)}`);
  if (semicolons.length) failures.push(`${semicolons.length} sentence(s) contain a semicolon, such as: ${excerpt(semicolons[0])}`);
  if (banned.length) failures.push(`the text uses banned words: ${[...new Set(banned)].join(', ')}`);
  if (mode === 'write' && contractions.length) failures.push(`the text uses contractions: ${[...new Set(contractions)].join(', ')}`);
  if (words.length >= 40 && telegraphic.articleDensity < 0.04) {
    failures.push(`the text reads telegraphic: ${articles} article(s) in ${words.length} words`);
  }
  if (telegraphic.verbless.length >= 3 && telegraphic.verbless.length / all.length > 0.2) {
    failures.push(`the text reads telegraphic: ${telegraphic.verbless.length} of ${all.length} sentences have no verb, such as: ${excerpt(telegraphic.verbless[0])}`);
  }

  return {
    sentences: all.length,
    over,
    overRate,
    longest: Math.max(0, ...all.map((s) => s.words)),
    paragraphs,
    semicolons,
    contractions,
    banned,
    telegraphic,
    soft: { passive: hits(PASSIVE, prose).length, perfect: hits(PERFECT, prose).length, progressive: hits(PROGRESSIVE, prose).length },
    violations: over.length + paragraphs.length + semicolons.length + banned.length + (mode === 'write' ? contractions.length : 0),
    failures,
  };
}
