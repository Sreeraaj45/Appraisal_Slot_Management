const ADMIN_EMAIL = import.meta.env.VITE_ADMIN_EMAIL?.trim().toLowerCase() ?? '';
const ALLOWED_EMAILS = (import.meta.env.VITE_ALLOWED_EMAILS ?? '')
  .split(',')
  .map((e: string) => e.trim().toLowerCase())
  .filter(Boolean);

export function isAdmin(email: string) {
  return email.trim().toLowerCase() === ADMIN_EMAIL;
}

export function isAllowed(email: string) {
  const e = email.trim().toLowerCase();
  return e === ADMIN_EMAIL || ALLOWED_EMAILS.includes(e);
}

export type AuthUser = { email: string; role: 'admin' | 'employee' };

export function resolveUser(email: string): AuthUser | null {
  const e = email.trim().toLowerCase();
  if (e === ADMIN_EMAIL) return { email: e, role: 'admin' };
  if (ALLOWED_EMAILS.includes(e)) return { email: e, role: 'employee' };
  return null;
}
