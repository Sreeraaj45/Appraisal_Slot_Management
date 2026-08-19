import { useState } from 'react';
import { Sidebar } from '@/components/Sidebar';
import type { View } from '@/components/Sidebar';
import { LoginPage } from '@/components/LoginPage';
import { ToastProvider } from '@/components/Toast';
import { AvailabilityView } from '@/components/AvailabilityView';
import { PublicView } from '@/components/PublicView';
import { BookingsView } from '@/components/BookingsView';
import { EmployeesView } from '@/components/EmployeesView';
import { useSlots, useBookings } from '@/lib/store';
import type { AuthUser } from '@/lib/auth';
import { clearToken } from '@/lib/api';
import { CalendarCheck, CalendarClock, CheckCircle2, TrendingUp } from 'lucide-react';

const SESSION_KEY = 'appraisal:session';

function readSession(): AuthUser | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function App() {
  const [user, setUser] = useState<AuthUser | null>(readSession);
  const [view, setView] = useState<View>('availability');

  const { slots } = useSlots();
  const { bookings } = useBookings();

  const openCount      = slots.filter((s) => s.status === 'open').length;
  const bookedCount    = slots.filter((s) => s.status === 'booked').length;
  const completedCount = bookings.filter((b) => b.completed).length;
  const totalSlots     = slots.length;

  function handleLogin(u: AuthUser) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(u));
    setUser(u);
    setView(u.role === 'admin' ? 'availability' : 'book');
  }

  function handleLogout() {
    sessionStorage.removeItem(SESSION_KEY);
    clearToken();
    setUser(null);
  }

  if (!user) {
    return <ToastProvider><LoginPage onLogin={handleLogin} /></ToastProvider>;
  }

  const pageTitle: Record<View, { title: string; subtitle: string }> = {
    availability: { title: 'Availability',  subtitle: 'Create and manage open time slots for appraisals' },
    bookings:     { title: 'Bookings',       subtitle: 'Track and manage all employee appraisal bookings'  },
    employees:    { title: 'Employees',      subtitle: 'Control who can access and book appraisal slots'   },
    book:         { title: 'Book a Slot',    subtitle: 'Choose an available slot for your appraisal'       },
  };

  const { title, subtitle } = pageTitle[view];

  return (
    <ToastProvider>
      <div className="flex min-h-screen bg-page">
        <Sidebar user={user} view={view} onViewChange={setView} onLogout={handleLogout} />

        {/* Main content */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Page header */}
          <div className="lg:pt-0 pt-14">
            <div className="px-6 lg:px-10 py-8 border-b border-ink-100 bg-white">
              <h1 className="text-2xl font-bold text-ink-900 tracking-tight">{title}</h1>
              <p className="text-sm text-ink-500 mt-1">{subtitle}</p>
            </div>
          </div>

          <main className="flex-1 px-6 lg:px-10 py-8">
            {/* Admin stat cards */}
            {user.role === 'admin' && (
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-10">
                <StatCard
                  label="Total Slots"
                  value={totalSlots}
                  icon={<CalendarClock className="w-5 h-5" />}
                  color="blue"
                  hint="All created slots"
                />
                <StatCard
                  label="Open"
                  value={openCount}
                  icon={<TrendingUp className="w-5 h-5" />}
                  color="green"
                  hint="Available to book"
                />
                <StatCard
                  label="Booked"
                  value={bookedCount}
                  icon={<CalendarCheck className="w-5 h-5" />}
                  color="amber"
                  hint="Confirmed bookings"
                />
                <StatCard
                  label="Completed"
                  value={completedCount}
                  icon={<CheckCircle2 className="w-5 h-5" />}
                  color="purple"
                  hint="Appraisals done"
                />
              </div>
            )}

            {user.role === 'admin' && view === 'availability' && <AvailabilityView />}
            {user.role === 'admin' && view === 'bookings'     && <BookingsView />}
            {user.role === 'admin' && view === 'employees'    && <EmployeesView />}
            {user.role === 'employee' && view === 'book'      && <PublicView />}
          </main>

          <footer className="px-6 lg:px-10 py-5 border-t border-ink-100">
            <p className="text-xs text-ink-400">
              Appraisal Booking System — data securely stored in the database.
            </p>
          </footer>
        </div>
      </div>
    </ToastProvider>
  );
}

const colorMap = {
  blue:   { bg: 'bg-blue-50',   icon: 'bg-blue-100 text-blue-600',   value: 'text-blue-700',   hint: 'text-blue-500'   },
  green:  { bg: 'bg-green-50',  icon: 'bg-green-100 text-green-600',  value: 'text-green-700',  hint: 'text-green-500'  },
  amber:  { bg: 'bg-amber-50',  icon: 'bg-amber-100 text-amber-600',  value: 'text-amber-700',  hint: 'text-amber-500'  },
  purple: { bg: 'bg-purple-50', icon: 'bg-purple-100 text-purple-600', value: 'text-purple-700', hint: 'text-purple-500' },
};

function StatCard({
  label, value, icon, color, hint,
}: {
  label: string; value: number; icon: React.ReactNode; color: keyof typeof colorMap; hint: string;
}) {
  const c = colorMap[color];
  return (
    <div className={`rounded-2xl border border-ink-100 p-5 ${c.bg} shadow-card`}>
      <div className="flex items-start justify-between mb-4">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${c.icon}`}>
          {icon}
        </div>
      </div>
      <p className={`text-3xl font-bold tracking-tight ${c.value}`}>{value}</p>
      <p className="text-sm font-semibold text-ink-700 mt-1">{label}</p>
      <p className={`text-xs mt-0.5 ${c.hint}`}>{hint}</p>
    </div>
  );
}

export default App;
