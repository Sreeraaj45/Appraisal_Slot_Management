export type Role = 'admin' | 'employee';

export type Session = {
  name: string;
  nameKey: string;
  role: Role;
  employeeId?: string;
  exp: number;
};

export type UserDoc = {
  name: string;
  nameKey: string;
  role: Role;
  employeeId?: string;
  employeeIdKey?: string;
  createdAt: number;
};

export type SlotDoc = {
  date: string;
  startTime: string;
  endTime: string;
  status: 'open' | 'booked' | 'cancelled';
  createdAt: number;
};

export type BookingDoc = {
  slotId: string;
  name: string;
  nameKey: string;
  employeeId?: string;
  note: string;
  createdAt: number;
  completed: boolean;
  cancelled: boolean;
  cancelReason: string;
  cancelledAt: number | null;
};

export type ApiRequest = {
  method: string;
  resource: string;
  query: Record<string, string>;
  body: Record<string, unknown>;
  token: string | null;
};

export type ApiResponse = {
  status: number;
  body?: unknown;
};
