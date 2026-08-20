import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  CalendarPlus, LayoutDashboard,
  LogOut, Users, ChevronRight, Menu, X, CalendarDays,
} from 'lucide-react';
import type { AuthUser } from '@/lib/auth';
import { initials } from '@/lib/people';
import { BrandMark } from '@/components/BrandMark';

const adminNav = [
  { to: '/admin/availability', label: 'Availability', icon: CalendarPlus, desc: 'Manage time slots' },
  { to: '/admin/bookings', label: 'Bookings', icon: LayoutDashboard, desc: 'View all bookings' },
  { to: '/admin/employees', label: 'Employees', icon: Users, desc: 'Manage team access' },
];

const employeeNav = [
  { to: '/book', label: 'Book a Slot', icon: CalendarDays, desc: 'Schedule your appraisal' },
];

function Avatar({ name }: { name: string }) {
  return (
    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-400 to-brand-700 flex items-center justify-center text-white text-xs font-bold shadow-sm shrink-0">
      {initials(name)}
    </div>
  );
}

export function Sidebar({ user, onLogout }: { user: AuthUser; onLogout: () => void }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const nav = user.role === 'admin' ? adminNav : employeeNav;

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-5 py-6 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <BrandMark className="w-10 h-10" />
          <div>
            <p className="text-sm font-semibold text-white leading-tight">Appraisal</p>
            <p className="text-[11px] text-sidebar-muted mt-0.5">Slot management</p>
          </div>
        </div>
      </div>

      <div className="px-4 pt-5 pb-2">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-sidebar-muted px-2 mb-2">
          {user.role === 'admin' ? 'Admin panel' : 'Employee portal'}
        </p>
      </div>

      <nav className="flex-1 px-3 space-y-1">
        {nav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left transition-all duration-150 group ${
                  isActive ? 'bg-brand-600 shadow-md' : 'hover:bg-sidebar-hover'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    isActive ? 'bg-white/20' : 'bg-sidebar-icon group-hover:bg-sidebar-icon-hover'
                  }`}>
                    <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-sidebar-muted group-hover:text-white'}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium leading-tight ${isActive ? 'text-white' : 'text-sidebar-text group-hover:text-white'}`}>
                      {item.label}
                    </p>
                    <p className={`text-xs leading-tight mt-0.5 ${isActive ? 'text-white/70' : 'text-sidebar-muted'}`}>
                      {item.desc}
                    </p>
                  </div>
                  {isActive && <ChevronRight className="w-4 h-4 text-white/60 shrink-0" />}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="px-3 pb-5 pt-3 border-t border-sidebar-border mt-3">
        <div className="flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-sidebar-hover transition-colors">
          <Avatar name={user.name} />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-white truncate">{user.name}</p>
            <p className={`text-[11px] font-medium mt-0.5 ${user.role === 'admin' ? 'text-brand-300' : 'text-sidebar-muted'}`}>
              {user.role === 'admin'
                ? 'Administrator'
                : user.employeeId
                  ? `ID ${user.employeeId}`
                  : 'Employee'}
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
      <aside className="hidden lg:flex flex-col w-72 shrink-0 bg-sidebar h-screen sticky top-0">
        <SidebarContent />
      </aside>

      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-sidebar border-b border-sidebar-border h-14 flex items-center justify-between px-4">
        <div className="flex items-center gap-2.5">
          <BrandMark className="w-8 h-8 rounded-xl" />
          <p className="text-sm font-semibold text-white">Appraisal</p>
        </div>
        <button
          onClick={() => setMobileOpen(true)}
          className="p-2 rounded-lg text-sidebar-muted hover:text-white hover:bg-sidebar-hover transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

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
