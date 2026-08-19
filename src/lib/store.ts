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
    bookings = nextBookings;
    loaded = true;
    notify();
  }).finally(() => { loading = null; });
  return loading;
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
    async (slotId: string, name: string, email: string, note: string) => {
      const booking = await api.addBooking(slotId, name, email, note);
      bookings = [...bookings, booking];
      slots = slots.map((slot) => (slot.id === slotId ? { ...slot, status: 'booked' } : slot));
      notify();
      return booking;
    },
    []
  );

  const cancelBooking = useCallback(async (id: string) => {
    const booking = bookings.find((item) => item.id === id);
    await api.cancelBooking(id);
    bookings = bookings.filter((item) => item.id !== id);
    if (booking) slots = slots.map((slot) => slot.id === booking.slotId ? { ...slot, status: 'open' } : slot);
    notify();
  }, []);

  const toggleCompleted = useCallback(async (id: string) => {
    await api.toggleCompleted(id);
    bookings = bookings.map((booking) => booking.id === id ? { ...booking, completed: !booking.completed } : booking);
    notify();
  }, []);

  return { bookings: currentBookings, addBooking, cancelBooking, toggleCompleted };
}
