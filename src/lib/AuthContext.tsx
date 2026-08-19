import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { AuthUser } from '@/lib/auth';
import { clearToken } from '@/lib/api';
import { resetStore } from '@/lib/store';

const SESSION_KEY = 'appraisal:session';

export function homePath(user: AuthUser) {
  return user.role === 'admin' ? '/admin/availability' : '/book';
}

function readSession(): AuthUser | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    const user = raw ? JSON.parse(raw) as AuthUser : null;
    if (!user?.name || (user.role !== 'admin' && user.role !== 'employee')) return null;
    return user;
  } catch {
    return null;
  }
}

type AuthContextValue = {
  user: AuthUser | null;
  loginUser: (user: AuthUser) => void;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(readSession);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loginUser(next) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
      setUser(next);
    },
    logout() {
      sessionStorage.removeItem(SESSION_KEY);
      clearToken();
      resetStore();
      setUser(null);
    },
  }), [user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
