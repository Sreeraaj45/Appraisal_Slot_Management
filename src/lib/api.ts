import type { AuthUser } from './auth';
import type { Booking, Employee, Slot } from './types';

const TOKEN_KEY = 'appraisal:token';

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = sessionStorage.getItem(TOKEN_KEY);
  const response = await fetch(`/api/${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'x-appraisal-token': token } : {}),
      ...options.headers,
    },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error ?? 'Request failed.');
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

export async function login(identifier: string) {
  const result = await request<{ user: AuthUser; token: string }>('auth', {
    method: 'POST',
    body: JSON.stringify({ name: identifier }),
  });
  sessionStorage.setItem(TOKEN_KEY, result.token);
  return result.user;
}

export function clearToken() {
  sessionStorage.removeItem(TOKEN_KEY);
}

export const api = {
  getSlots: () => request<Slot[]>('slots'),
  addSlot: (date: string, startTime: string, endTime: string) =>
    request<Slot>('slots', { method: 'POST', body: JSON.stringify({ date, startTime, endTime }) }),
  removeSlot: (id: string) => request<void>(`slots?id=${encodeURIComponent(id)}`, { method: 'DELETE' }),
  setSlotStatus: (id: string, status: Slot['status']) =>
    request<void>(`slots?id=${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  getBookings: () => request<Booking[]>('bookings'),
  addBooking: (slotId: string, note: string) =>
    request<Booking>('bookings', { method: 'POST', body: JSON.stringify({ slotId, note }) }),
  cancelBooking: (id: string, cancelReason = '') =>
    request<Booking>(`bookings?id=${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ cancel: true, cancelReason }),
    }),
  toggleCompleted: (id: string) => request<void>(`bookings?id=${encodeURIComponent(id)}`, { method: 'PATCH' }),
  getEmployees: () => request<Employee[]>('employees'),
  addEmployee: (name: string, employeeId: string) =>
    request<Employee>('employees', { method: 'POST', body: JSON.stringify({ name, employeeId }) }),
  addEmployees: (employees: { name: string; employeeId: string }[]) =>
    request<{
      created: Employee[];
      failures: { index: number; name: string; employeeId: string; error: string }[];
    }>('employees', { method: 'POST', body: JSON.stringify({ employees }) }),
  removeEmployee: (name: string) => request<void>(`employees?name=${encodeURIComponent(name)}`, { method: 'DELETE' }),
};
