import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, UserRound } from 'lucide-react';
import { login } from '@/lib/api';
import type { AuthUser } from '@/lib/auth';
import { BrandMark } from '@/components/BrandMark';
import { homePath } from '@/lib/AuthContext';

interface LoginPageProps {
  onLogin: (user: AuthUser) => void;
}

export function LoginPage({ onLogin }: LoginPageProps) {
  const [identifier, setIdentifier] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!identifier.trim()) {
      setError('Please enter your full name or employee ID.');
      return;
    }
    setLoading(true);
    try {
      const user = await login(identifier);
      onLogin(user);
      const from = typeof location.state === 'object' && location.state && 'from' in location.state
        ? String((location.state as { from?: string }).from ?? '')
        : '';
      const allowed =
        (user.role === 'admin' && from.startsWith('/admin')) ||
        (user.role === 'employee' && from === '/book');
      navigate(allowed ? from : homePath(user), { replace: true });
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to sign in.');
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-page grid lg:grid-cols-2">
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-sidebar p-12 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(52,121,251,0.35),transparent_42%),radial-gradient(circle_at_bottom_right,rgba(15,23,42,0.4),transparent_50%)]" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <BrandMark />
            <div>
              <p className="text-sm font-semibold tracking-wide">Appraisal Booking</p>
              <p className="text-xs text-white/50">People operations</p>
            </div>
          </div>
        </div>
        <div className="relative max-w-md">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-brand-200 mb-4">Admin and employee access</p>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">
            Schedule appraisals without the calendar chase.
          </h1>
          <p className="mt-5 text-sm leading-6 text-white/65">
            Sign in with your name or employee ID. Administrators publish open slots; employees reserve a time that works.
          </p>
        </div>
        <p className="relative text-xs text-white/40">Secure access for authorised team members only.</p>
      </aside>

      <main className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-md">
          <div className="flex items-center gap-3 mb-8 lg:hidden">
            <BrandMark className="w-10 h-10" />
            <div>
              <p className="text-base font-semibold text-ink-900">Appraisal Booking</p>
              <p className="text-xs text-ink-500">Sign in to continue</p>
            </div>
          </div>

          <div className="card p-8 shadow-pop">
            <h2 className="text-2xl font-semibold text-ink-900 tracking-tight">Welcome back</h2>
            <p className="text-sm text-ink-500 mt-2 mb-8">Enter your full name or employee ID.</p>

            <form onSubmit={handleSubmit} noValidate>
              <label className="label" htmlFor="identifier">Full name or employee ID</label>
              <div className="relative mb-2">
                <UserRound className="w-4 h-4 text-ink-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="identifier"
                  type="text"
                  autoComplete="username"
                  autoFocus
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Your name or employee ID"
                  className={`input pl-10 ${error ? 'border-err-400 focus:border-err-400 focus:ring-err-100' : ''}`}
                />
              </div>
              {error && (
                <p className="mb-4 text-xs text-err-600 flex items-center gap-1.5 animate-slide-up">
                  <span className="w-1.5 h-1.5 rounded-full bg-err-500 shrink-0" />
                  {error}
                </p>
              )}
              {!error && <div className="h-4 mb-4" />}

              <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-3 text-base">
                {loading ? (
                  <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    Continue
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <p className="text-center text-xs text-ink-400 mt-6 leading-5">
              Only authorised accounts can access this system.
              <br />
              Contact your admin if you need access.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
