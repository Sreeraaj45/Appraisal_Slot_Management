import { useState } from 'react';
import { Mail, ArrowRight, ShieldCheck } from 'lucide-react';
import { resolveUser } from '@/lib/auth';
import type { AuthUser } from '@/lib/auth';
import logo from '@/assets/logo.png';

interface LoginPageProps {
  onLogin: (user: AuthUser) => void;
}

export function LoginPage({ onLogin }: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    setLoading(true);
    // Simulate a brief async check for UX
    setTimeout(() => {
      const user = resolveUser(email);
      if (!user) {
        setError('This email is not authorised to access the system.');
        setLoading(false);
        return;
      }
      onLogin(user);
    }, 600);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-50 via-white to-ink-50 flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        {/* Logo / Brand */}
        <div className="flex flex-col items-center mb-8">
          <img src={logo} alt="Company logo" className="h-16 w-auto object-contain mb-4" />
          <h1 className="text-2xl font-semibold text-ink-900 tracking-tight">Appraisal Booking</h1>
          <p className="text-ink-500 text-sm mt-1">Sign in to manage or book your appraisal slot</p>
        </div>

        {/* Card */}
        <div className="card p-8 shadow-pop">
          <div className="flex items-center gap-2 mb-6">
            <ShieldCheck className="w-5 h-5 text-brand-600" />
            <h2 className="text-base font-semibold text-ink-900">Secure access</h2>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-5">
              <label className="label" htmlFor="email">
                Work email address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-ink-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  autoFocus
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="you@company.com"
                  className={`input pl-10 ${error ? 'border-err-400 focus:border-err-400 focus:ring-err-100' : ''}`}
                />
              </div>
              {error && (
                <p className="mt-2 text-xs text-err-600 flex items-center gap-1.5 animate-slide-up">
                  <span className="w-1.5 h-1.5 rounded-full bg-err-500 shrink-0" />
                  {error}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full justify-center py-3 text-base"
            >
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

          <p className="text-center text-xs text-ink-400 mt-6">
            Only authorised employees can access this system.
            <br />
            Contact your admin if you need access.
          </p>
        </div>
      </div>
    </div>
  );
}
