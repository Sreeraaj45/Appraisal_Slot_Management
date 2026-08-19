import { useState } from 'react';
import { UserPlus, Trash2, Users, Mail, ShieldCheck, UserCheck } from 'lucide-react';
import { useToast } from '@/components/Toast';

const EMPLOYEES_KEY = 'appraisal:employees';

function readEmployees(): string[] {
  try { return JSON.parse(localStorage.getItem(EMPLOYEES_KEY) ?? '[]'); }
  catch { return []; }
}
function writeEmployees(list: string[]) {
  localStorage.setItem(EMPLOYEES_KEY, JSON.stringify(list));
}

function Avatar({ email }: { email: string }) {
  return (
    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-400 to-brand-700 flex items-center justify-center text-white text-sm font-bold shadow-sm shrink-0">
      {email.slice(0, 2).toUpperCase()}
    </div>
  );
}

export function EmployeesView() {
  const { notify } = useToast();
  const [employees, setEmployees] = useState<string[]>(readEmployees);
  const [input, setInput]         = useState('');
  const [error, setError]         = useState('');

  const adminEmail = import.meta.env.VITE_ADMIN_EMAIL?.trim().toLowerCase() ?? '';
  const envEmails  = (import.meta.env.VITE_ALLOWED_EMAILS ?? '')
    .split(',').map((e: string) => e.trim().toLowerCase()).filter(Boolean);

  const allEmployees = [...new Set([...envEmails, ...employees])];

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const email = input.trim().toLowerCase();
    if (!email)                                          { setError('Enter an email address.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))      { setError('Enter a valid email address.'); return; }
    if (email === adminEmail)                            { setError('That is the admin email.'); return; }
    if (allEmployees.includes(email))                    { setError('This email is already in the list.'); return; }
    const updated = [...employees, email];
    setEmployees(updated);
    writeEmployees(updated);
    setInput('');
    notify(`${email} added successfully.`, 'success');
  }

  function handleRemove(email: string) {
    if (envEmails.includes(email)) {
      notify('This email is defined in .env — remove it there to revoke access.', 'info');
      return;
    }
    const updated = employees.filter((e) => e !== email);
    setEmployees(updated);
    writeEmployees(updated);
    notify(`${email} removed.`, 'info');
  }

  return (
    <div className="animate-fade-in space-y-8">
      {/* Add employee card */}
      <div className="bg-white rounded-2xl border border-ink-100 shadow-card overflow-hidden">
        <div className="px-6 py-4 border-b border-ink-100 bg-ink-50/50 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-brand-600 flex items-center justify-center">
            <UserPlus className="w-4 h-4 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink-900">Add Employee</h3>
            <p className="text-xs text-ink-500">Grant an employee access to book appraisal slots</p>
          </div>
        </div>
        <div className="p-6">
          <form onSubmit={handleAdd} className="flex gap-3 items-start">
            <div className="flex-1">
              <div className="relative">
                <Mail className="w-4 h-4 text-ink-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email" value={input}
                  onChange={(e) => { setInput(e.target.value); setError(''); }}
                  placeholder="employee@company.com"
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
            <button type="submit" className="btn-primary shrink-0">
              <UserPlus className="w-4 h-4" /> Add
            </button>
          </form>
        </div>
      </div>

      {/* Employee list */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-ink-700">
            Team Members
          </h3>
          {allEmployees.length > 0 && (
            <span className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-brand-100 text-brand-700">
              <UserCheck className="w-3.5 h-3.5" />
              {allEmployees.length} employee{allEmployees.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        {allEmployees.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {allEmployees.map((email) => {
              const fromEnv = envEmails.includes(email);
              return (
                <div
                  key={email}
                  className="bg-white rounded-xl border border-ink-100 shadow-card p-4 flex items-center gap-3 group hover:shadow-card-hover transition-all duration-200"
                >
                  <Avatar email={email} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-ink-900 truncate">{email}</p>
                    <div className="flex items-center gap-1.5 mt-1">
                      {fromEnv ? (
                        <span className="inline-flex items-center gap-1 text-xs text-brand-600 bg-brand-50 px-2 py-0.5 rounded-full font-medium">
                          <ShieldCheck className="w-3 h-3" /> .env
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-accent-700 bg-accent-50 px-2 py-0.5 rounded-full font-medium">
                          <UserCheck className="w-3 h-3" /> Added manually
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => handleRemove(email)}
                    className="p-2 rounded-lg text-ink-300 hover:text-err-600 hover:bg-err-50 transition-colors opacity-0 group-hover:opacity-100"
                    title="Remove employee"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-dashed border-ink-200 p-16 flex flex-col items-center text-center">
            <div className="w-16 h-16 rounded-2xl bg-ink-50 flex items-center justify-center mb-5">
              <Users className="w-8 h-8 text-ink-400" />
            </div>
            <h3 className="text-base font-semibold text-ink-900">No employees yet</h3>
            <p className="text-ink-500 text-sm mt-2 max-w-xs">
              Add employee email addresses above so they can log in and book their appraisal slots.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
