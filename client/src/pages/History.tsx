import { ChevronDown, Inbox, Search, Star, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { TranslationResult } from '../components/TranslationResult';
import { Button, ConfirmDialog, EmptyState, ErrorNotice, PageHeader, Pagination, Skeleton } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { PERSONALITIES, personalityById } from '../lib/constants';
import type { Paged, Translation } from '../lib/types';
import { cn, parseDate, timeAgo, useDebouncedValue } from '../lib/utils';

export function HistoryPage() {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [mode, setMode] = useState(''); // '', direction, or personality id
  const [favourites, setFavourites] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<Translation> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [toDelete, setToDelete] = useState<Translation | null>(null);
  const [deleting, setDeleting] = useState(false);
  const debouncedQ = useDebouncedValue(q, 250);

  useEffect(() => {
    setPage(1);
  }, [debouncedQ, mode, favourites]);

  const load = () => {
    setLoading(true);
    const isDirection = mode === 'corporate_to_human' || mode === 'human_to_corporate';
    api
      .get<Paged<Translation>>('/history', {
        q: debouncedQ,
        direction: isDirection ? mode : mode ? 'corporate_to_human' : undefined,
        personality: !isDirection && mode ? mode : undefined,
        favourites: favourites ? 1 : undefined,
        page,
        limit: 15,
      })
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch(setError)
      .finally(() => setLoading(false));
  };
  useEffect(load, [debouncedQ, mode, favourites, page]);

  const update = (t: Translation) => setData((d) => d && { ...d, items: d.items.map((x) => (x.id === t.id ? t : x)) });

  async function toggleFav(t: Translation) {
    try {
      const r = t.is_favourite ? await api.del<{ is_favourite: boolean }>(`/history/${t.id}/favourite`) : await api.put<{ is_favourite: boolean }>(`/history/${t.id}/favourite`);
      if (favourites && !r.is_favourite) setData((d) => d && { ...d, items: d.items.filter((x) => x.id !== t.id), total: d.total - 1 });
      else update({ ...t, is_favourite: r.is_favourite });
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api.del(`/history/${toDelete.id}`);
      setData((d) => d && { ...d, items: d.items.filter((x) => x.id !== toDelete.id), total: d.total - 1 });
      toast('Translation deleted', 'info');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setDeleting(false);
      setToDelete(null);
    }
  }

  const filtersActive = Boolean(q || mode || favourites);

  return (
    <div>
      <PageHeader title="Translation History" subtitle={data ? `${data.total} translation${data.total === 1 ? '' : 's'}${filtersActive ? ' match your filters' : ' on file'}. HR has not seen these.` : 'Everything you have decoded.'} />

      <div className="flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-400" />
          <input className="input pl-10" placeholder="Search your translations…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search history" />
        </div>
        <select className="input md:w-64" value={mode} onChange={(e) => setMode(e.target.value)} aria-label="Filter by translation mode">
          <option value="">All modes</option>
          <option value="corporate_to_human">Corporate → Human (all)</option>
          <option value="human_to_corporate">Human → Corporate</option>
          <optgroup label="Personality">
            {PERSONALITIES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </optgroup>
        </select>
        <button
          onClick={() => setFavourites((f) => !f)}
          aria-pressed={favourites}
          className={cn(
            'inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition',
            favourites ? 'border-amber-300 bg-amber-50 text-amber-700' : 'border-ink-200 bg-white text-ink-600 hover:bg-ink-50',
          )}
        >
          <Star className={cn('size-4', favourites && 'fill-amber-400 text-amber-400')} /> Favourites
        </button>
        {filtersActive && (
          <Button
            variant="ghost"
            onClick={() => {
              setQ('');
              setMode('');
              setFavourites(false);
            }}
            icon={<X className="size-4" />}
          >
            Clear
          </Button>
        )}
      </div>

      <div className="mt-6">
        {error ? (
          <ErrorNotice error={error} onRetry={load} />
        ) : !data && loading ? (
          <div className="space-y-3">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-20" />)}</div>
        ) : data && data.items.length ? (
          <>
            <ul className={cn('space-y-3 transition-opacity', loading && 'opacity-60')}>
              {data.items.map((t) => {
                const p = personalityById(t.personality);
                const open = openId === t.id;
                return (
                  <li key={t.id} className="card overflow-hidden">
                    <div className="flex items-start gap-3 p-4">
                      <button className="min-w-0 flex-1 text-left" onClick={() => setOpenId(open ? null : t.id)} aria-expanded={open}>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-400">
                          <span className={cn('rounded-full px-2 py-0.5 font-semibold', t.direction === 'corporate_to_human' ? 'bg-ink-100 text-ink-700' : 'bg-ink-900 text-white')}>
                            {t.direction === 'corporate_to_human' ? (p?.label ?? 'Human') : `Corporate ${t.intensity}/10`}
                          </span>
                          <time dateTime={parseDate(t.created_at).toISOString()} title={parseDate(t.created_at).toLocaleString()}>
                            {timeAgo(t.created_at)}
                          </time>
                          {t.category && <span>· {t.category}</span>}
                        </div>
                        <p className={cn('mt-1.5 text-sm text-ink-500', !open && 'line-clamp-1')}>{t.input_text}</p>
                        {!open && <p className="line-clamp-2 text-base font-medium text-ink-800">{t.translated_text}</p>}
                      </button>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button onClick={() => toggleFav(t)} className="rounded-lg p-2 text-ink-400 hover:bg-amber-50 hover:text-amber-500" aria-label={t.is_favourite ? 'Remove from favourites' : 'Add to favourites'}>
                          <Star className={cn('size-4', t.is_favourite && 'fill-amber-400 text-amber-400')} />
                        </button>
                        <button onClick={() => setToDelete(t)} className="rounded-lg p-2 text-ink-400 hover:bg-rose-50 hover:text-rose-600" aria-label="Delete translation">
                          <Trash2 className="size-4" />
                        </button>
                        <button onClick={() => setOpenId(open ? null : t.id)} className="rounded-lg p-2 text-ink-400 hover:bg-ink-100" aria-label={open ? 'Collapse' : 'Expand'}>
                          <ChevronDown className={cn('size-4 transition', open && 'rotate-180')} />
                        </button>
                      </div>
                    </div>
                    {open && (
                      <div className="border-t border-ink-100 bg-ink-50/50 p-4">
                        <TranslationResult translation={t} onChange={update} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <Pagination page={data.page} pages={data.pages} onChange={setPage} />
          </>
        ) : filtersActive ? (
          <EmptyState icon={Search} title="No translations match">Try a different search or clear your filters.</EmptyState>
        ) : (
          <EmptyState icon={Inbox} title="No translations yet" action={<Link to="/translate"><Button size="sm">Open the translator</Button></Link>}>
            Every translation you make is saved here automatically.
          </EmptyState>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this translation?"
        message="It will be permanently removed from your history (and your favourites)."
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
        loading={deleting}
      />
    </div>
  );
}
