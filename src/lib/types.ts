export type SlotStatus = 'open' | 'booked' | 'cancelled';

export interface Slot {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  status: SlotStatus;
  createdAt: number;
}

export interface Booking {
  id: string;
  slotId: string;
  name: string;
  employeeId?: string;
  note: string;
  createdAt: number;
  completed: boolean;
  cancelled: boolean;
  cancelReason: string;
  cancelledAt: number | null;
}

export interface Employee {
  id: string;
  name: string;
  employeeId: string;
}

export type Role = 'admin' | 'employee';
