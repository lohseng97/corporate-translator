import { AlertTriangle, ChevronLeft, ChevronRight, Loader2, RefreshCw, X, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { ApiError } from '../lib/api';
import { AVATAR_STYLE, CATEGORY_ICON, CATEGORY_STYLE, LOADING_LINES } from '../lib/constants';
import { cn, initials } from '../lib/utils';

/* Button ------------------------------------------------------------ */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent';
const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-accent-600 text-white shadow-sm shadow-accent-900/15 hover:bg-accent-700 focus-visible:ring-accent-200',
  accent: 'bg-accent-400 text-ink-950 shadow-sm hover:bg-accent-300 focus-visible:ring-accent-200',
  secondary: 'border border-ink-200 bg-white text-ink-700 hover:bg-ink-50 hover:border-ink-300 focus-visible:ring-ink-200',
  ghost: 'text-ink-600 hover:bg-ink-100 hover:text-ink-900 focus-visible:ring-ink-200',
  danger: 'bg-rose-600 text-white hover:bg-rose-500 focus-visible:ring-rose-200',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading,
  icon,
  className,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg'; loading?: boolean; icon?: ReactNode }) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition outline-none focus-visible:ring-4 active:scale-[0.98] disabled:pointer-events-none disabled:bg-ink-200 disabled:text-ink-500 disabled:shadow-none',
        size === 'sm' && 'px-3 py-1.5 text-xs',
        size === 'md' && 'px-4 py-2.5 text-sm',
        size === 'lg' && 'px-5 py-3 text-base',
        VARIANTS[variant],
        className,
      )}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {children}
    </button>
  );
}

/* Small pieces -------------------------------------------------------- */

export function Avatar({ name, color, size = 'md' }: { name: string; color?: string; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold',
        AVATAR_STYLE[color ?? 'violet'] ?? AVATAR_STYLE.violet,
        size === 'sm' && 'size-7 text-xs',
        size === 'md' && 'size-9 text-xs',
        size === 'lg' && 'size-12 text-sm',
        size === 'xl' && 'size-20 text-2xl',
      )}
      aria-hidden
    >
      {initials(name) || '?'}
    </span>
  );
}

export function CategoryBadge({ category, className }: { category: string; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset', CATEGORY_STYLE[category] ?? 'bg-ink-50 text-ink-600 ring-ink-200', className)}>
      {(() => { const I = CATEGORY_ICON[category]; return I ? <I className="size-3" aria-hidden /> : null; })()}
      {category}
    </span>
  );
}

export function HumourMeter({ rating, compact }: { rating: number; compact?: boolean }) {
  const label = rating >= 9 ? 'Peak absurdity' : rating >= 7 ? 'Hilarious' : rating >= 5 ? 'Chuckle-worthy' : rating >= 3 ? 'Mildly amusing' : 'Dry';
  return (
    <div className="flex items-center gap-2" title={`Humour rating ${rating}/10`}>
      <div className="flex gap-0.5" aria-hidden>
        {Array.from({ length: 10 }, (_, i) => (
          <span
            key={i}
            className={cn('h-2 rounded-full transition-all', compact ? 'w-1.5' : 'w-2.5', i < rating ? 'bg-ink-700' : 'bg-ink-200')}
          />
        ))}
      </div>
      <span className="text-xs font-medium text-ink-500">
        {rating}/10{!compact && <span className="text-ink-400"> · {label}</span>}
      </span>
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('size-5 animate-spin text-ink-500', className)} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} />;
}

/** Rotating, on-brand loading message for AI calls. */
export function AILoading({ label }: { label?: string }) {
  const [i, setI] = useState(() => Math.floor(Math.random() * LOADING_LINES.length));
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % LOADING_LINES.length), 1400);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-10 text-center" role="status">
      <div className="size-12 rounded-full border-4 border-accent-100 border-t-accent-600 motion-safe:animate-spin motion-reduce:border-t-accent-400" aria-hidden />
      <p className="text-sm font-medium text-ink-600">{label ?? LOADING_LINES[i]}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-ink-200 bg-white/60 px-6 py-12 text-center">
      <div className="mb-3 flex size-14 items-center justify-center rounded-full bg-ink-100 text-ink-600"><Icon className="size-7" aria-hidden /></div>
      <h3 className="text-base font-semibold">{title}</h3>
      {children && <p className="mt-1 max-w-sm text-sm text-ink-500">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorNotice({ error, onRetry, className }: { error: unknown; onRetry?: () => void; className?: string }) {
  if (!error) return null;
  const e = error instanceof ApiError ? error : null;
  const message = e?.message ?? (error instanceof Error ? error.message : 'Something went wrong.');
  const title =
    e?.data.code === 'not_configured'
      ? 'AI not configured'
      : e?.data.code === 'rate_limited' || e?.status === 429
        ? 'Slow down a little'
        : e?.isAI
          ? 'The AI could not finish that'
          : 'Something went wrong';
  const retryable = onRetry && (e ? e.data.retryable !== false && e.data.code !== 'not_configured' : true);
  return (
    <div className={cn('flex animate-fade-up items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm', className)} role="alert">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-500" />
      <div className="flex-1">
        <p className="font-semibold text-rose-800">{title}</p>
        <p className="text-rose-700">{message}</p>
      </div>
      {retryable && (
        <Button variant="secondary" size="sm" onClick={onRetry} icon={<RefreshCw className="size-3.5" />}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="mt-6 flex items-center justify-center gap-2">
      <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)} icon={<ChevronLeft className="size-4" />}>
        Prev
      </Button>
      <span className="px-2 text-sm text-ink-500">
        Page {page} of {pages}
      </span>
      <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next <ChevronRight className="size-4" />
      </Button>
    </div>
  );
}

/* Modal ----------------------------------------------------------------- */

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal aria-label={title}>
      <div className="absolute inset-0 bg-ink-900/40" onClick={onClose} />
      <div className={cn('relative max-h-[92vh] w-full animate-pop overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl', wide ? 'sm:max-w-2xl' : 'sm:max-w-md')}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-ink-100 bg-white px-5 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1 text-ink-400 hover:bg-ink-100 hover:text-ink-600" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  onConfirm,
  onClose,
  loading,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
  loading?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-sm text-ink-600">{message}</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; className?: string }) {
  return (
    <div className={cn('inline-flex rounded-full bg-ink-100 p-1', className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition',
            value === o.value ? 'bg-ink-900 text-white' : 'text-ink-500 hover:text-ink-800',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
