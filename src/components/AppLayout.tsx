import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from '@/components/Sidebar';
import { firstName } from '@/lib/people';
import { homePath, useAuth } from '@/lib/AuthContext';
import type { Role } from '@/lib/types';

const pageMeta: Record<string, { title: string; subtitle: string }> = {
  '/admin/availability': { title: 'Availability', subtitle: 'Create and manage open time slots for appraisals' },
  '/admin/bookings': { title: 'Bookings', subtitle: 'Track and manage all employee appraisal bookings' },
  '/admin/employees': { title: 'Employees', subtitle: 'Control who can sign in and book appraisal slots' },
  '/book': { title: 'Book a slot', subtitle: 'Choose an available time for your appraisal' },
};

export function RequireAuth({ role }: { role?: Role }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (role && user.role !== role) {
    return <Navigate to={homePath(user)} replace />;
  }
  return <Outlet />;
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace />;

  const meta = pageMeta[location.pathname] ?? { title: 'Appraisal', subtitle: '' };

  return (
    <div className="flex min-h-screen bg-page">
      <Sidebar user={user} onLogout={logout} />
      <div className="flex-1 flex flex-col min-w-0">
        <div className="lg:pt-0 pt-14">
          <div className="px-6 lg:px-10 py-8 border-b border-ink-100 bg-white/80 backdrop-blur-sm">
            <p className="text-xs font-medium text-ink-400 mb-1">Hello, {firstName(user.name)}</p>
            <h1 className="text-2xl font-bold text-ink-900 tracking-tight">{meta.title}</h1>
            {meta.subtitle && <p className="text-sm text-ink-500 mt-1">{meta.subtitle}</p>}
          </div>
        </div>
        <main className="flex-1 px-6 lg:px-10 py-8">
          <Outlet />
        </main>
        <footer className="px-6 lg:px-10 py-5 border-t border-ink-100">
          <p className="text-xs text-ink-400">Appraisal booking — stored in MongoDB and served from the API.</p>
        </footer>
      </div>
    </div>
  );
}

export function HomeRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={homePath(user)} replace />;
}
