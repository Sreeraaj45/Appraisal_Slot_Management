import { useState } from 'react';
import {
  CalendarPlus, LayoutDashboard,
  LogOut, Users, ChevronRight, Menu, X, CalendarDays,
} from 'lucide-react';
import logo from '@/assets/logo.png';
import type { AuthUser } from '@/lib/auth';

export type View = 'availability' | 'bookings' | 'employees' | 'book';

interface SidebarProps {
  user: AuthUser;
  view: View;
  onViewChange: (view: View) => void;
  onLogout: () => void;
}

const adminNav: { id: View; label: string; icon: typeof CalendarPlus; desc: string }[] = [
  { id: 'availability', label: 'Availability',  icon: CalendarPlus,    desc: 'Manage time slots'   },
  { id: 'bookings',     label: 'Bookings',       icon: LayoutDashboard, desc: 'View all bookings'   },
  { id: 'employees',    label: 'Employees',      icon: Users,           desc: 'Manage team access'  },
];

const employeeNav: { id: View; label: string; icon: typeof CalendarPlus; desc: string }[] = [
  { id: 'book', label: 'Book a Slot', icon: CalendarDays, desc: 'Schedule your appraisal' },
];

function Avatar({ email }: { email: string }) {
  const initials = email.slice(0, 2).toUpperCase();
  return (
    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center text-white text-sm font-bold shadow-sm shrink-0">
      {initials}
    </div>
  );
}

export function Sidebar({ user, view, onViewChange, onLogout }: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const nav = user.role === 'admin' ? adminNav : employeeNav;

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <img src={logo} alt="Company logo" className="h-10 w-auto object-contain shrink-0" />
        </div>
        <p className="text-[10px] text-sidebar-muted mt-2 leading-tight">Appraisal Booking System</p>
      </div>

      {/* Role badge */}
      <div className="px-4 pt-5 pb-2">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-sidebar-muted px-2 mb-2">
          {user.role === 'admin' ? 'Admin Panel' : 'Employee Portal'}
        </p>
      </div>

      {/* Nav items */}
      <nav className="flex-1 px-3 space-y-1">
        {nav.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              onClick={() => { onViewChange(item.id); setMobileOpen(false); }}
              className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left transition-all duration-150 group ${
                active
                  ? 'bg-brand-600 shadow-md'
                  : 'hover:bg-sidebar-hover'
              }`}
            >
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                active ? 'bg-white/20' : 'bg-sidebar-icon group-hover:bg-sidebar-icon-hover'
              }`}>
                <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-sidebar-muted group-hover:text-white'}`} />
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium leading-tight ${active ? 'text-white' : 'text-sidebar-text group-hover:text-white'}`}>
                  {item.label}
                </p>
                <p className={`text-xs leading-tight mt-0.5 ${active ? 'text-white/70' : 'text-sidebar-muted'}`}>
                  {item.desc}
                </p>
              </div>
              {active && <ChevronRight className="w-4 h-4 text-white/60 shrink-0" />}
            </button>
          );
        })}
      </nav>

      {/* User profile + logout */}
      <div className="px-3 pb-5 pt-3 border-t border-sidebar-border mt-3">
        <div className="flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-sidebar-hover transition-colors group">
          <Avatar email={user.email} />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-white truncate">{user.email}</p>
            <p className={`text-[11px] font-medium mt-0.5 ${user.role === 'admin' ? 'text-brand-300' : 'text-sidebar-muted'}`}>
              {user.role === 'admin' ? '⚡ Administrator' : 'Employee'}
            </p>
          </div>
          <button
            onClick={onLogout}
            title="Sign out"
            className="p-1.5 rounded-lg text-sidebar-muted hover:text-err-400 hover:bg-err-900/20 transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 bg-sidebar h-screen sticky top-0">
        <SidebarContent />
      </aside>

      {/* Mobile top bar */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-sidebar border-b border-sidebar-border h-14 flex items-center justify-between px-4">
        <div className="flex items-center gap-2.5">
          <img src={logo} alt="Company logo" className="h-8 w-auto object-contain" />
        </div>
        <button
          onClick={() => setMobileOpen(true)}
          className="p-2 rounded-lg text-sidebar-muted hover:text-white hover:bg-sidebar-hover transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 bg-sidebar h-full shadow-2xl">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-sidebar-muted hover:text-white hover:bg-sidebar-hover transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}
    </>
  );
}
