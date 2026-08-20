import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Role, Session } from './types.js';

function secret() {
  return process.env.SESSION_SECRET ?? process.env.MONGODB_URI ?? 'dev-only-secret';
}

function sign(value: string) {
  return createHmac('sha256', secret()).update(value).digest('base64url');
}

export function createSession(name: string, nameKey: string, role: Role, employeeId = '') {
  const payload = Buffer.from(JSON.stringify({
    name,
    nameKey,
    role,
    ...(employeeId ? { employeeId } : {}),
    exp: Date.now() + 7 * 86400000,
  })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function readSession(token: string | null): Session | null {
  if (!token) return null;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;
  const expected = sign(payload);
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Session;
    return session.exp > Date.now() ? session : null;
  } catch {
    return null;
  }
}
