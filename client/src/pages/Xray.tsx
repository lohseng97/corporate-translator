import { BookPlus, Check, CheckCircle2, Copy, Eraser, Info, ScanSearch, Sparkles } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PhraseFormModal } from '../components/PhraseForm';
import { JargonMeter } from '../components/TranslationResult';
import { AILoading, Button, CategoryBadge, EmptyState, ErrorNotice, PageHeader } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import type { XraySpan, XrayResult } from '../lib/types';
import { cn, copyText } from '../lib/utils';

const MAX = 5000;

const SAMPLE = `Hi team,

Per my last email, I wanted to touch base on the Q3 deliverables. I know everyone is at capacity, but we need to move the needle before the board meeting, so let's grab the low-hanging fruit first.

Let's circle back on the budget after we've aligned with the key stakeholders. If you don't have the bandwidth, let's take this offline.

Thanks in advance,
Marcus`;

const VERDICT = (score: number) =>
  score >= 80
    ? 'Someone should check on the author.'
    : score >= 55
      ? 'Fluent in Corporate, rusty in English.'
      : score >= 30
        ? 'Survivable with coffee.'
        : score > 0
          ? 'A few corporate relapses, nothing fatal.'
          : 'Suspiciously readable.';

/** The plain-English rewrite: every decoded phrase swapped for its meaning. */
function plainVersion(text: string, spans: XraySpan[]) {
  let out = '';
  let at = 0;
  for (const s of spans) {
    out += text.slice(at, s.start);
    let meaning = s.plain_english.trim();
    const next = text.slice(s.end).trimStart()[0];
    if (/[.!]$/.test(meaning) && (!next || /[.,;:!?)]/.test(next))) meaning = meaning.slice(0, -1);
    out += meaning;
    at = s.end;
  }
  return out + text.slice(at);
}

const keyOf = (s: XraySpan) => s.term.toLowerCase().replace(/\s+/g, ' ');

function Highlight({
  span,
  index,
  active,
  added,
  onActivate,
  setRef,
}: {
  span: XraySpan;
  index: number;
  active: boolean;
  added: boolean;
  onActivate: (i: number | null, pin?: boolean) => void;
  setRef: (i: number, el: HTMLButtonElement | null) => void;
}) {
  const ai = span.source === 'ai' && !added;
  return (
    <button
      type="button"
      ref={(el) => setRef(index, el)}
      aria-describedby={active ? 'xray-tip' : undefined}
      aria-label={`${span.term}: ${span.plain_english}`}
      data-xray
      onMouseEnter={() => onActivate(index)}
      onMouseLeave={() => onActivate(null)}
      onFocus={() => onActivate(index)}
      onBlur={() => onActivate(null)}
      onClick={() => onActivate(index, true)}
      className={cn(
        'inline cursor-pointer rounded-md px-0.5 font-semibold underline decoration-2 underline-offset-4 transition-colors',
        ai ? 'decoration-dashed' : 'decoration-solid',
        active ? 'bg-accent-100 text-accent-800 decoration-accent-600' : 'bg-ink-100 text-ink-900 decoration-ink-700 hover:bg-ink-200',
      )}
    >
      {span.term}
    </button>
  );
}

function Tip({ span, anchor, added }: { span: XraySpan; anchor: HTMLElement | null; added: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    window.addEventListener('scroll', bump, true);
    window.addEventListener('resize', bump);
    return () => {
      window.removeEventListener('scroll', bump, true);
      window.removeEventListener('resize', bump);
    };
  }, []);
  useLayoutEffect(() => {
    if (!anchor || !ref.current) return;
    const r = anchor.getBoundingClientRect();
    const h = ref.current.offsetHeight;
    const w = ref.current.offsetWidth;
    const below = r.bottom + 8 + h <= window.innerHeight - 8;
    setPos({
      top: below ? r.bottom + 8 : Math.max(8, r.top - 8 - h),
      left: Math.min(Math.max(12, r.left), Math.max(12, window.innerWidth - w - 12)),
    });
  }, [anchor, span, tick]);
  const ai = span.source === 'ai' && !added;
  return createPortal(
    <div
      ref={ref}
      id="xray-tip"
      role="tooltip"
      style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, visibility: pos ? 'visible' : 'hidden' }}
      className="pointer-events-none fixed z-50 w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl border border-ink-200 bg-white p-4 shadow-[0_1px_2px_rgba(80,50,20,0.05),0_10px_28px_-10px_rgba(80,50,20,0.3)]"
    >
      <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-500">
        {ai ? <Sparkles className="size-3" aria-hidden /> : <ScanSearch className="size-3" aria-hidden />}
        {ai ? 'Spotted by AI' : 'From the dictionary'}
      </p>
      <p className="mt-1 text-sm font-semibold text-ink-900">{span.term}</p>
      <p className="mt-1 text-sm text-ink-700">{span.plain_english}</p>
    </div>,
    document.body,
  );
}

interface Group {
  key: string;
  first: number;
  count: number;
  span: XraySpan;
}

export function XrayPage() {
  const toast = useToast();
  const [text, setText] = useState('');
  const [result, setResult] = useState<XrayResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const [added, setAdded] = useState<Set<string>>(new Set());
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const over = text.length - MAX;
  const canScan = text.trim().length >= 2 && over <= 0;
  const active = hover ?? pinned;

  async function scan() {
    if (!canScan) return;
    setError(null);
    setLoading(true);
    setHover(null);
    setPinned(null);
    try {
      const r = await api.post<XrayResult>('/xray', { text });
      setResult(r);
      setAdded(new Set());
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }

  // Tap/click elsewhere unpins; Escape unpins too.
  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (!(e.target as Element).closest?.('[data-xray]')) setPinned(null);
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && (setPinned(null), setHover(null));
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('keydown', key);
    };
  }, []);

  const groups = useMemo<Group[]>(() => {
    const m = new Map<string, Group>();
    result?.spans.forEach((s, i) => {
      const k = keyOf(s);
      const g = m.get(k);
      if (g) g.count++;
      else m.set(k, { key: k, first: i, count: 1, span: s });
    });
    return [...m.values()];
  }, [result]);

  const segments = useMemo(() => {
    if (!result) return [];
    const out: ({ text: string } | { span: XraySpan; index: number })[] = [];
    let at = 0;
    result.spans.forEach((s, index) => {
      if (s.start > at) out.push({ text: result.text.slice(at, s.start) });
      out.push({ span: s, index });
      at = s.end;
    });
    if (at < result.text.length) out.push({ text: result.text.slice(at) });
    return out;
  }, [result]);

  function activate(i: number | null, pin?: boolean) {
    if (pin) setPinned((p) => (p === i ? null : i));
    else setHover(i);
  }

  async function copyPlain() {
    if (!result) return;
    const ok = await copyText(plainVersion(result.text, result.spans));
    if (ok) {
      setCopied(true);
      toast('Plain version copied. Send it before anyone notices.');
      setTimeout(() => setCopied(false), 2000);
    } else toast('Could not copy. Select the text and copy it by hand.');
  }

  const activeSpan = active !== null ? result?.spans[active] : undefined;
  const isAdded = (s: XraySpan) => added.has(keyOf(s));
  const aiMissing = result?.ai.status === 'unavailable' ? result.ai : null;

  return (
    <div className="space-y-6">
      <PageHeader title="Jargon X-ray" subtitle="Paste the email that made your eye twitch. We will circle every phrase and say what it really means." />

      <section className="card p-5 sm:p-6" aria-label="Message to scan">
        <label className="label" htmlFor="xray-text">Paste an email or Slack message</label>
        <textarea
          id="xray-text"
          rows={8}
          className="input resize-y leading-relaxed"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Hi team, per my last email, I wanted to touch base on the deliverables…"
          aria-describedby="xray-count"
        />
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p id="xray-count" className={cn('text-xs', over > 0 ? 'font-semibold text-rose-700' : 'text-ink-500')}>
            {over > 0 ? `${over.toLocaleString()} characters over the limit. Trim it, this is a scan, not a novel.` : `${text.length.toLocaleString()} / ${MAX.toLocaleString()} characters`}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" onClick={() => setText(SAMPLE)} icon={<Sparkles className="size-3.5" />}>
              Try a sample email
            </Button>
            {text && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setText('');
                  setResult(null);
                  setError(null);
                }}
                icon={<Eraser className="size-3.5" />}
              >
                Clear
              </Button>
            )}
            <Button onClick={scan} loading={loading} disabled={!canScan} icon={<ScanSearch className="size-4" />}>
              Scan for jargon
            </Button>
          </div>
        </div>
      </section>

      <ErrorNotice error={error} onRetry={scan} />

      {loading ? (
        <div className="card">
          <AILoading />
        </div>
      ) : result && !error ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <section className="card animate-fade-up p-5 sm:p-6" aria-label="Annotated message">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg">Your message, annotated</h2>
              {result.spans.length > 0 && (
                <Button variant="secondary" size="sm" onClick={copyPlain} icon={copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}>
                  {copied ? 'Copied' : 'Copy plain version'}
                </Button>
              )}
            </div>
            {result.spans.length === 0 && (
              <div className="mb-4 flex items-start gap-3 rounded-2xl bg-ink-100 p-4">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-ink-600" aria-hidden />
                <div>
                  <p className="text-sm font-semibold text-ink-900">No jargon found. Suspiciously readable.</p>
                  <p className="text-sm text-ink-600">Either this person writes like a human, or the buzzwords are too new for us. Try a longer message.</p>
                </div>
              </div>
            )}
            <p className="text-base leading-8 whitespace-pre-wrap text-ink-800 [overflow-wrap:anywhere]">
              {segments.map((seg, i) =>
                 'span' in seg ? (
                  <Highlight
                    key={i}
                    span={seg.span}
                    index={seg.index}
                    active={active === seg.index}
                    added={isAdded(seg.span)}
                    onActivate={activate}
                    setRef={(n, el) => (refs.current[n] = el)}
                  />
                ) : (
                  <span key={i}>{seg.text}</span>
                ),
              )}
            </p>
            {result.spans.length > 0 && (
              <p className="mt-4 text-xs text-ink-500">
                Hover, focus or tap a highlight for its plain-English meaning. Solid underline: from the dictionary. Dashed underline: spotted by AI.
              </p>
            )}
          </section>

          <aside className="animate-fade-up space-y-4" aria-label="Decoded phrases">
            <div className="card p-5">
              <h2 className="text-lg">Jargon score</h2>
              <p className="mt-2 text-4xl font-extrabold tracking-tight text-ink-900">
                {result.jargon_score}
                <span className="text-lg font-semibold text-ink-500"> / 100</span>
              </p>
              <div className="mt-2">
                <JargonMeter score={result.jargon_score} />
              </div>
              <p className="mt-3 text-sm text-ink-600">{VERDICT(result.jargon_score)}</p>
              <p className="mt-1 text-xs text-ink-500">
                {result.spans.length} {result.spans.length === 1 ? 'phrase' : 'phrases'} decoded in {result.word_count} words.
              </p>
            </div>

            {aiMissing && (
              <div className="flex items-start gap-3 rounded-xl border border-ink-200 bg-ink-100 px-4 py-3 text-sm" role="status">
                <Info className="mt-0.5 size-4 shrink-0 text-ink-600" aria-hidden />
                <div className="flex-1">
                  <p className="font-semibold text-ink-900">AI-found phrases are unavailable</p>
                  <p className="text-ink-600">
                    {aiMissing.code === 'not_configured'
                      ? 'The AI is not configured on this server, so this scan only used the community dictionary.'
                      : `${aiMissing.message} This scan only used the community dictionary.`}
                  </p>
                  {aiMissing.retryable && (
                    <Button variant="secondary" size="sm" className="mt-2" onClick={scan}>
                      Scan again
                    </Button>
                  )}
                </div>
              </div>
            )}

            {groups.length > 0 && (
              <div className="card p-3">
                <h2 className="px-2 pt-2 pb-1 text-lg">Decoded phrases</h2>
                <ul className="divide-y divide-ink-100">
                  {groups.map((g) => {
                    const ai = g.span.source === 'ai' && !isAdded(g.span);
                    const selected = active !== null && result.spans[active] && keyOf(result.spans[active]) === g.key;
                    return (
                      <li key={g.key} className={cn('rounded-2xl p-3', selected && 'bg-accent-100')}>
                        <button
                          type="button"
                          onClick={() => {
                            setPinned(g.first);
                            refs.current[g.first]?.scrollIntoView({ block: 'center', behavior: 'smooth' });
                          }}
                          className="w-full rounded-lg text-left"
                        >
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-ink-900">{g.span.term}</span>
                            {g.count > 1 && <span className="rounded-full bg-ink-900 px-2 py-0.5 text-xs font-semibold text-white">{g.count} times</span>}
                            {g.span.category && <CategoryBadge category={g.span.category} />}
                            {ai && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-ink-100 px-2 py-0.5 text-xs font-medium text-ink-700 ring-1 ring-ink-200 ring-inset">
                                <Sparkles className="size-3" aria-hidden /> AI-found
                              </span>
                            )}
                          </span>
                          <span className="mt-1 block text-sm text-ink-600">{g.span.plain_english}</span>
                        </button>
                        {ai && (
                          <Button variant="secondary" size="sm" className="mt-2" onClick={() => setAdding(g.span.term)} icon={<BookPlus className="size-3.5" />}>
                            Add to dictionary
                          </Button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </aside>
        </div>
      ) : !error ? (
        <EmptyState icon={ScanSearch} title="Nothing under the scanner yet">
          Paste a message above and every buzzword gets underlined, decoded and scored. No stakeholders were consulted.
        </EmptyState>
      ) : null}

      {activeSpan && <Tip span={activeSpan} anchor={active !== null ? refs.current[active] : null} added={isAdded(activeSpan)} />}

      {adding && (
        <PhraseFormModal
          open
          initialPhrase={adding}
          onClose={() => setAdding(null)}
          onSaved={() => setAdded((a) => new Set(a).add(adding.toLowerCase().replace(/\s+/g, ' ')))}
        />
      )}
    </div>
  );
}
