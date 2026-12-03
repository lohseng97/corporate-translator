import { Router } from 'express';
import { z } from 'zod';
import { AIError } from '../ai/client.js';
import { findUnknownJargon } from '../ai/features.js';
import { all } from '../db.js';
import { requireAuth } from '../lib/auth.js';
import { aiLimiter } from './translate.js';

export const xrayRouter = Router();
xrayRouter.use(requireAuth);

export const XRAY_MAX_CHARS = 5000;

const bodySchema = z.object({
  // Not trimmed on purpose: span offsets must index into the exact string the client sent.
  text: z.string().max(XRAY_MAX_CHARS, 'Keep it under 5,000 characters').refine((s) => s.trim().length >= 2, 'Paste some text to scan'),
});

interface DictRow {
  id: number;
  phrase: string;
  phrase_normalized: string;
  plain_english: string;
  explanation: string;
  category: string;
  humour_rating: number;
}

export interface XraySpan {
  start: number;
  end: number;
  source: 'dictionary' | 'ai';
  term: string;
  plain_english: string;
  explanation: string | null;
  category: string | null;
  phrase_id: number | null;
}

/**
 * Lower-cases the text and collapses everything except letters, digits and apostrophes into single spaces,
 * remembering where each normalised character came from so matches map back onto the original string.
 */
function normaliseWithMap(text: string): { norm: string; map: number[] } {
  let norm = '';
  const map: number[] = [];
  let i = 0;
  for (const ch of text) {
    const at = i;
    i += ch.length;
    for (const c of ch.normalize('NFKD').toLowerCase()) {
      if (/[̀-ͯ]/.test(c)) continue;
      const k = c === '‘' || c === '’' ? "'" : c;
      if (/[a-z0-9']/.test(k)) {
        norm += k;
        map.push(at);
      } else if (norm.length && !norm.endsWith(' ')) {
        norm += ' ';
        map.push(at);
      }
    }
  }
  return { norm, map };
}

/** "Let's circle back on this" is also found as "circle back" when people drop the filler around it. */
function variants(n: string): string[] {
  const out = new Set([n]);
  const lead = n.replace(/^(let's |lets |let us |we need to |we should |please )/, '');
  for (const a of [lead, n.replace(/ (on|with|about|for) (this|that|it|now)$/, ''), lead.replace(/ (on|with|about|for) (this|that|it|now)$/, '')]) {
    if (a.length >= 8 && a.includes(' ')) out.add(a);
  }
  return [...out].filter(Boolean);
}

/** All word-bounded occurrences of every dictionary phrase; longest match wins, no overlaps. */
export function matchDictionary(text: string, rows: DictRow[]): XraySpan[] {
  const { norm, map } = normaliseWithMap(text);
  const hay = ` ${norm} `;
  const found: { row: DictRow; ns: number; ne: number }[] = [];
  for (const row of rows) for (const needle of variants(row.phrase_normalized)) {
    const padded = ` ${needle} `;
    let from = 0;
    for (;;) {
      const at = hay.indexOf(padded, from);
      if (at === -1) break;
      found.push({ row, ns: at, ne: at + needle.length }); // hay is offset by one leading space
      from = at + 1;
    }
  }
  found.sort((a, b) => b.ne - b.ns - (a.ne - a.ns) || a.ns - b.ns);
  const taken: { ns: number; ne: number }[] = [];
  const spans: XraySpan[] = [];
  for (const f of found) {
    if (taken.some((t) => f.ns < t.ne && t.ns < f.ne)) continue;
    taken.push(f);
    const start = map[f.ns];
    const end = map[f.ne - 1] + 1;
    // Extend to the end of the original code point.
    spans.push({
      start,
      end: end < text.length && /[̀-ͯ]/.test(text[end]) ? end + 1 : end,
      source: 'dictionary',
      term: text.slice(start, end),
      plain_english: f.row.plain_english,
      explanation: f.row.explanation,
      category: f.row.category,
      phrase_id: f.row.id,
    });
  }
  return spans.sort((a, b) => a.start - b.start);
}

/** Case-insensitive, whitespace-tolerant search for a term the AI claims is in the text. */
function locate(text: string, term: string, taken: XraySpan[]): [number, number][] {
  const pattern = term
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('\\s+');
  if (!pattern) return [];
  const re = new RegExp(`(?<![\\p{L}\\p{N}])${pattern}(?![\\p{L}\\p{N}])`, 'giu');
  const out: [number, number][] = [];
  for (const m of text.matchAll(re)) {
    const s = m.index!;
    const e = s + m[0].length;
    if (!taken.some((t) => s < t.end && t.start < e)) out.push([s, e]);
  }
  return out;
}

function jargonScore(text: string, spans: XraySpan[]): number {
  const words = text.match(/[\p{L}\p{N}']+/gu)?.length ?? 0;
  if (!words || !spans.length) return 0;
  const covered = spans.reduce((n, s) => n + (text.slice(s.start, s.end).match(/[\p{L}\p{N}']+/gu)?.length ?? 0), 0);
  // 40% of the words being jargon already reads as buzzword soup.
  return Math.min(100, Math.round((covered / words) * 250));
}

type AiStatus =
  | { status: 'used' }
  | { status: 'skipped' }
  | { status: 'unavailable'; code: string; message: string; retryable: boolean };

/** Scan a pasted message for jargon: dictionary first, AI only for what the dictionary does not know. */
xrayRouter.post('/', aiLimiter, async (req, res) => {
  const { text } = bodySchema.parse(req.body);
  const rows = all<DictRow>(
    `SELECT id, phrase, phrase_normalized, plain_english, explanation, category, humour_rating FROM corporate_phrases`,
  );
  const spans = matchDictionary(text, rows);
  let ai: AiStatus = { status: 'skipped' };

  // Only ask the AI when enough text is left uncovered to plausibly hide more jargon.
  let leftover = text;
  for (const s of [...spans].reverse()) leftover = leftover.slice(0, s.start) + ' ' + leftover.slice(s.end);
  if (leftover.replace(/\s+/g, ' ').trim().length >= 20) {
    try {
      const found = await findUnknownJargon(text, spans.map((s) => s.term));
      const known = new Set(rows.map((r) => r.phrase_normalized));
      for (const t of found.terms) {
        // Validation: the term must really occur in the text and must not already be a dictionary phrase.
        if (known.has(t.term.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim())) continue;
        for (const [start, end] of locate(text, t.term, spans)) {
          spans.push({ start, end, source: 'ai', term: text.slice(start, end), plain_english: t.meaning, explanation: null, category: null, phrase_id: null });
        }
      }
      spans.sort((a, b) => a.start - b.start);
      ai = { status: 'used' };
    } catch (err) {
      if (!(err instanceof AIError)) throw err;
      ai = { status: 'unavailable', code: err.code, message: err.message, retryable: err.retryable };
    }
  }

  res.json({
    text,
    spans,
    jargon_score: jargonScore(text, spans),
    word_count: text.match(/[\p{L}\p{N}']+/gu)?.length ?? 0,
    ai,
  });
});
