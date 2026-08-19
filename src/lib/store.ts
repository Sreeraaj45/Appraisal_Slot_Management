import { useCallback, useEffect, useSyncExternalStore } from 'react';
import type { Slot, Booking } from './types';

import { api } from './api';

let slots: Slot[] = [];
let bookings: Booking[] = [];
let loaded = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function notify() { listeners.forEach((listener) => listener()); }

function load() {
  if (loading) return loading;
  loading = Promise.all([api.getSlots(), api.getBookings()]).then(([nextSlots, nextBookings]) => {
    slots = nextSlots;
    bookings = nextBookings.map((booking) => ({
      ...booking,
      cancelled: Boolean(booking.cancelled),
      cancelReason: booking.cancelReason ?? '',
      cancelledAt: booking.cancelledAt ?? null,
    }));
    loaded = true;
    notify();
  }).catch((error) => {
    loaded = false;
    throw error;
  }).finally(() => { loading = null; });
  return loading;
}

export function resetStore() {
  slots = [];
  bookings = [];
  loaded = false;
  loading = null;
  notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSlots() {
  const currentSlots = useSyncExternalStore(subscribe, () => slots, () => []);
  useEffect(() => { if (!loaded) void load(); }, []);

  const addSlot = useCallback(async (date: string, startTime: string, endTime: string) => {
    const slot = await api.addSlot(date, startTime, endTime);
    slots = [...slots, slot];
    notify();
    return slot;
  }, []);

  const removeSlot = useCallback(async (id: string) => {
    await api.removeSlot(id);
    slots = slots.filter((slot) => slot.id !== id);
    notify();
  }, []);

  const setSlotStatus = useCallback(async (id: string, status: Slot['status']) => {
    await api.setSlotStatus(id, status);
    slots = slots.map((slot) => (slot.id === id ? { ...slot, status } : slot));
    notify();
  }, []);

  return { slots: currentSlots, addSlot, removeSlot, setSlotStatus };
}

export function useBookings() {
  const currentBookings = useSyncExternalStore(subscribe, () => bookings, () => []);
  useEffect(() => { if (!loaded) void load(); }, []);

  const addBooking = useCallback(
    async (slotId: string, note: string) => {
      const booking = await api.addBooking(slotId, note);
      bookings = [...bookings, { ...booking, cancelled: booking.cancelled ?? false, cancelReason: booking.cancelReason ?? '', cancelledAt: booking.cancelledAt ?? null }];
      slots = slots.map((slot) => (slot.id === slotId ? { ...slot, status: 'booked' } : slot));
      notify();
      return booking;
    },
    []
  );

  const cancelBooking = useCallback(async (id: string, reason = '') => {
    const current = bookings.find((item) => item.id === id);
    const updated = await api.cancelBooking(id, reason);
    bookings = bookings.map((item) => (item.id === id ? { ...item, ...updated, cancelled: true } : item));
    if (current) slots = slots.map((slot) => slot.id === current.slotId ? { ...slot, status: 'open' } : slot);
    notify();
  }, []);

  const toggleCompleted = useCallback(async (id: string) => {
    await api.toggleCompleted(id);
    bookings = bookings.map((booking) => booking.id === id ? { ...booking, completed: !booking.completed } : booking);
    notify();
  }, []);

  return { bookings: currentBookings, addBooking, cancelBooking, toggleCompleted };
}
