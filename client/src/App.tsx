import { FolderX } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Spinner } from './components/ui';
import { useAuth } from './context/AuthContext';
import { CommunityPage } from './pages/Community';
import { DashboardPage } from './pages/Dashboard';
import { DictionaryPage } from './pages/Dictionary';
import { HistoryPage } from './pages/History';
import { LeaderboardPage } from './pages/Leaderboard';
import { LoginPage, RegisterPage } from './pages/Auth';
import { ProfilePage } from './pages/Profile';
import { TranslatorPage } from './pages/Translator';
import { XrayPage } from './pages/Xray';

function Protected({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading)
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="size-8" />
      </div>
    );
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <>{children}</>;
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function NotFound() {
  return (
    <div className="py-20 text-center">
      <FolderX className="mx-auto size-12 text-ink-500" aria-hidden />
      <h1 className="mt-4 text-2xl font-bold">404: This page has been right-sized</h1>
      <p className="mt-2 text-ink-500">We've decided to go in a different direction.</p>
      <Link to="/" className="mt-6 inline-block font-medium text-accent-600 hover:underline">
        Circle back to the dashboard
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
      <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route index element={<DashboardPage />} />
        <Route path="translate" element={<TranslatorPage />} />
        <Route path="xray" element={<XrayPage />} />
        <Route path="dictionary" element={<DictionaryPage />} />
        <Route path="community" element={<CommunityPage />} />
        <Route path="history" element={<HistoryPage />} />
        <Route path="leaderboard" element={<LeaderboardPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
