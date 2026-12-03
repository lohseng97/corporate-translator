import { BookOpen, History, Languages, LayoutDashboard, LogOut, Menu, ScanSearch, Trophy, UserRound, UsersRound, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/utils';
import { Avatar } from './ui';

const BOTTOM = [
  { to: '/', label: 'Home', icon: LayoutDashboard, end: true },
  { to: '/translate', label: 'Translate', icon: Languages },
  { to: '/dictionary', label: 'Dictionary', icon: BookOpen },
  { to: '/community', label: 'Community', icon: UsersRound },
];

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/translate', label: 'Translator', icon: Languages },
  { to: '/xray', label: 'Jargon X-ray', icon: ScanSearch },
  { to: '/dictionary', label: 'Corporate Dictionary', icon: BookOpen },
  { to: '/community', label: 'Community', icon: UsersRound },
  { to: '/history', label: 'Translation History', icon: History },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/profile', label: 'Profile', icon: UserRound },
];

export function Logo({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <img src="/favicon.svg" alt="" className="size-9" />
      <div className="leading-tight">
        <p className="font-display text-base font-extrabold text-ink-900">Corporate Translator</p>
        <p className="text-xs text-ink-500">Jargon in. Truth out.</p>
      </div>
    </div>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-6 pb-8">
        <Logo />
      </div>
      <nav className="flex-1 space-y-1 px-3" aria-label="Main">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'group flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold transition',
                isActive ? 'bg-accent-100 text-accent-800' : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900',
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon className={cn('size-[18px]', isActive ? 'text-accent-700' : 'text-ink-500 group-hover:text-ink-700')} />
                {label}
              </>
            )}
          </NavLink>
        ))}
        <button
          onClick={async () => {
            await logout();
            onNavigate?.();
            navigate('/login');
          }}
          className="flex w-full items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold text-ink-600 transition hover:bg-rose-50 hover:text-rose-700"
        >
          <LogOut className="size-[18px] text-ink-400" />
          Logout
        </button>
      </nav>
      {user && (
        <div className="m-3 flex items-center gap-3 rounded-2xl border border-ink-200 bg-ink-50/70 p-3">
          <Avatar name={user.display_name} color={user.avatar_color} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink-800">{user.display_name}</p>
            <p className="truncate text-xs text-ink-500">{user.job_title || 'Synergy Enthusiast'}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export function Layout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);
  // Lets toasts clear the mobile bottom bar; unset on pages without Layout (login/register).
  useEffect(() => {
    document.documentElement.style.setProperty('--bottom-nav-h', '3.5rem');
    return () => {
      document.documentElement.style.removeProperty('--bottom-nav-h');
    };
  }, []);

  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-ink-200 bg-white lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 border-b border-ink-200 bg-white px-4 py-3 lg:hidden">
        <Logo />
      </header>

      {/* Mobile bottom bar: thumb-reachable primary navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-ink-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Primary">
        {BOTTOM.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => cn('flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold', isActive ? 'text-accent-700' : 'text-ink-500')}
          >
            {({ isActive }) => (
              <>
                <span className={cn('flex h-7 w-12 items-center justify-center rounded-full', isActive && 'bg-accent-100')}>
                  <Icon className="size-5" />
                </span>
                {label}
              </>
            )}
          </NavLink>
        ))}
        <button onClick={() => setOpen(true)} className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-ink-500" aria-label="More">
          <span className="flex h-7 w-12 items-center justify-center rounded-full">
            <Menu className="size-5" />
          </span>
          More
        </button>
      </nav>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink-900/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 animate-fade-up bg-white shadow-xl">
            <button onClick={() => setOpen(false)} className="absolute top-5 right-3 rounded-lg p-2 text-ink-500 hover:bg-ink-100" aria-label="Close menu">
              <X className="size-5" />
            </button>
            <SidebarContent onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <main className="lg:pl-64">
        <div key={location.pathname} className="mx-auto max-w-6xl animate-fade-up px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:py-10">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
