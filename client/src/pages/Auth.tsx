import { ArrowRight, Sparkles } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Logo } from '../components/Layout';
import { Button } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';

const EXAMPLES = [
  { c: "Let's circle back on this after aligning with the relevant stakeholders.", h: "I don't want to deal with this right now." },
  { c: 'We need to leverage our synergies to maximise cross-functional collaboration.', h: 'Teams should talk to each other.' },
  { c: 'Per my last email…', h: 'Can you read? I already told you this.' },
  { c: "We're going in a different direction.", h: "You're fired." },
];

function AuthShell({ children }: { children: ReactNode }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % EXAMPLES.length), 3800);
    return () => clearInterval(t);
  }, []);
  const ex = EXAMPLES[i];
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-ink-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="relative flex items-center gap-2.5">
          <img src="/favicon.svg" alt="" className="size-10 rounded-xl ring-2 ring-white/20" />
          <span className="font-display text-lg font-extrabold">Corporate Translator</span>
        </div>
        <div className="relative">
          <h2 className="max-w-md font-display text-4xl leading-tight font-extrabold text-white">
            Because corporate speak shouldn&apos;t require a translator.
          </h2>
          <div key={i} className="mt-10 max-w-md animate-fade-up space-y-3">
            <div className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15">
              <p className="text-sm font-semibold text-ink-200">They said</p>
              <p className="mt-1 text-lg">&ldquo;{ex.c}&rdquo;</p>
            </div>
            <div className="ml-8 rounded-2xl bg-white p-4 text-ink-900 shadow-xl">
              <p className="text-sm font-semibold text-accent-700">They meant</p>
              <p className="mt-1 text-lg font-medium">{ex.h}</p>
            </div>
          </div>
        </div>
        <p className="relative text-sm text-accent-200">Six translation personalities · Human → Corporate · AI semantic search</p>
      </div>
      <div className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-sm">
          <Logo className="mb-10 lg:hidden" />
          {children}
        </div>
      </div>
    </div>
  );
}

function FieldError({ msg }: { msg?: string }) {
  return msg ? <p className="mt-1 text-xs text-rose-600">{msg}</p> : null;
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent, creds?: { email: string; password: string }) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(creds?.email ?? email, creds?.password ?? password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      <h1 className="text-2xl font-bold">Welcome back</h1>
      <p className="mt-1 text-sm text-ink-500">Log in to decode today&apos;s jargon.</p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <div>
          <label className="label" htmlFor="email">Work email</label>
          <input id="email" type="email" autoComplete="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="current-password" required className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{error}</p>}
        <Button type="submit" className="w-full" size="lg" loading={loading} icon={<ArrowRight className="size-4" />}>
          Log in
        </Button>
      </form>
      <div className="mt-4 rounded-xl border border-dashed border-accent-200 bg-accent-50/60 p-3 text-center">
        <p className="text-xs text-accent-700">Just looking around?</p>
        <button
          type="button"
          className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-accent-700 hover:underline"
          onClick={(e) => submit(e, { email: 'demo@corptranslator.app', password: 'synergy123' })}
        >
          <Sparkles className="size-3.5" /> Use the demo account
        </button>
      </div>
      <p className="mt-6 text-center text-sm text-ink-500">
        New here?{' '}
        <Link to="/register" className="font-semibold text-accent-600 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ display_name: '', job_title: '', email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setErrors({});
    setLoading(true);
    try {
      await register({ ...form, job_title: form.job_title || undefined });
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.data.issues) {
        const map: Record<string, string> = {};
        for (const i of err.data.issues) map[i.path] ??= i.message;
        setErrors(map);
      } else setError(err instanceof ApiError ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      <h1 className="text-2xl font-bold">Create your account</h1>
      <p className="mt-1 text-sm text-ink-500">Onboard yourself. No synergy required.</p>
      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        <div>
          <label className="label" htmlFor="name">Name</label>
          <input id="name" required className="input" value={form.display_name} onChange={set('display_name')} placeholder="Alex Rivera" autoComplete="name" />
          <FieldError msg={errors.display_name} />
        </div>
        <div>
          <label className="label" htmlFor="title">
            Job title <span className="font-normal text-ink-400">(optional, encouraged)</span>
          </label>
          <input id="title" className="input" value={form.job_title} onChange={set('job_title')} placeholder="Head of Vibes" />
        </div>
        <div>
          <label className="label" htmlFor="remail">Email</label>
          <input id="remail" type="email" required className="input" value={form.email} onChange={set('email')} placeholder="you@company.com" autoComplete="email" />
          <FieldError msg={errors.email} />
        </div>
        <div>
          <label className="label" htmlFor="rpass">Password</label>
          <input id="rpass" type="password" required className="input" value={form.password} onChange={set('password')} autoComplete="new-password" />
          <FieldError msg={errors.password ?? undefined} />
          {!errors.password && <p className="mt-1 text-xs text-ink-400">At least 8 characters, with letters and numbers.</p>}
        </div>
        {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{error}</p>}
        <Button type="submit" className="w-full" size="lg" loading={loading} icon={<ArrowRight className="size-4" />}>
          Create account
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-500">
        Already onboarded?{' '}
        <Link to="/login" className="font-semibold text-accent-600 hover:underline">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
