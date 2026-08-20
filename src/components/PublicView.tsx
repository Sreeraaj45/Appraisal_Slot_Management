import { useMemo, useState } from 'react';
import {
  CalendarDays,
  ArrowLeft,
  CheckCircle2,
  User,
  MessageSquare,
  Clock,
} from 'lucide-react';
import { useSlots, useBookings } from '@/lib/store';
import { useToast } from '@/components/Toast';
import { prettyDateLong, prettyTime, isPast } from '@/lib/date';
import type { Slot } from '@/lib/types';
import { TableHead, TableRow, TableShell, Td, Th } from '@/components/DataTable';

type Phase = 'browse' | 'form' | 'confirmed';

export function PublicView({
  employeeName,
  employeeId,
}: {
  employeeName: string;
  employeeId?: string;
}) {
  const { slots } = useSlots();
  const { bookings, addBooking, cancelBooking } = useBookings();
  const { notify } = useToast();

  const [phase, setPhase] = useState<Phase>('browse');
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmedSlot, setConfirmedSlot] = useState<Slot | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const myBookings = useMemo(
    () => bookings.filter((booking) => booking.name.toLowerCase() === employeeName.toLowerCase()),
    [bookings, employeeName],
  );

  const openSlots = useMemo(() => {
    const map = new Map<string, Slot[]>();
    for (const slot of slots) {
      if (slot.status !== 'open' || isPast(slot.date)) continue;
      if (!map.has(slot.date)) map.set(slot.date, []);
      map.get(slot.date)!.push(slot);
    }
    for (const list of map.values()) list.sort((a, b) => a.startTime.localeCompare(b.startTime));
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [slots]);

  function startBooking(slot: Slot) {
    const fresh = slots.find((s) => s.id === slot.id);
    if (!fresh || fresh.status !== 'open') {
      notify('That slot was just taken — please pick another.', 'error');
      return;
    }
    setSelectedSlot(slot);
    setNote('');
    setPhase('form');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSlot) return;
    const fresh = slots.find((s) => s.id === selectedSlot.id);
    if (!fresh || fresh.status !== 'open') {
      notify('That slot was just taken — please pick another.', 'error');
      setPhase('browse');
      setSelectedSlot(null);
      return;
    }
    setSaving(true);
    try {
      await addBooking(selectedSlot.id, note.trim());
      setConfirmedSlot(selectedSlot);
      setPhase('confirmed');
      notify('Your slot is booked!', 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to book that slot.', 'error');
      setPhase('browse');
      setSelectedSlot(null);
    } finally {
      setSaving(false);
    }
  }

  async function submitCancel(e: React.FormEvent) {
    e.preventDefault();
    if (!cancelId) return;
    if (cancelReason.trim().length < 3) {
      notify('Please enter a reason for cancelling.', 'error');
      return;
    }
    setCancelling(true);
    try {
      await cancelBooking(cancelId, cancelReason.trim());
      notify('Your booking was cancelled.', 'info');
      setCancelId(null);
      setCancelReason('');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to cancel that booking.', 'error');
    } finally {
      setCancelling(false);
    }
  }

  function resetToBrowse() {
    setPhase('browse');
    setSelectedSlot(null);
    setConfirmedSlot(null);
  }

  if (phase === 'confirmed' && confirmedSlot) {
    return (
      <div className="animate-fade-in max-w-xl mx-auto">
        <div className="card p-8 text-center">
          <div className="w-16 h-16 rounded-2xl bg-accent-50 flex items-center justify-center mx-auto mb-5">
            <CheckCircle2 className="w-9 h-9 text-accent-500" />
          </div>
          <h2 className="text-2xl font-semibold text-ink-900">You're booked</h2>
          <p className="text-ink-500 text-sm mt-2">Your appraisal slot is confirmed.</p>

          <div className="mt-6 rounded-xl bg-ink-50 border border-ink-100 p-5 text-left">
            <div className="flex items-center gap-3 mb-3">
              <CalendarDays className="w-5 h-5 text-brand-500" />
              <div>
                <p className="text-sm font-semibold text-ink-900">{prettyDateLong(confirmedSlot.date)}</p>
                <p className="text-sm text-ink-500">
                  {prettyTime(confirmedSlot.startTime)} — {prettyTime(confirmedSlot.endTime)}
                </p>
              </div>
            </div>
            <div className="border-t border-ink-100 pt-3 flex items-center gap-2 text-sm text-ink-600">
              <User className="w-4 h-4 text-ink-400" />
              <span>
                {employeeName}
                {employeeId ? <span className="text-ink-400"> · {employeeId}</span> : null}
              </span>
            </div>
          </div>

          <button onClick={resetToBrowse} className="btn-secondary mt-6">
            Back to slots
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'form' && selectedSlot) {
    return (
      <div className="animate-fade-in max-w-xl mx-auto">
        <button
          onClick={resetToBrowse}
          className="flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-700 mb-4 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to slots
        </button>

        <div className="card p-6">
          <div className="flex items-center gap-3 mb-6 pb-5 border-b border-ink-100">
            <div className="w-11 h-11 rounded-xl bg-brand-50 flex items-center justify-center">
              <Clock className="w-5 h-5 text-brand-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-ink-900">{prettyDateLong(selectedSlot.date)}</p>
              <p className="text-sm text-ink-500">
                {prettyTime(selectedSlot.startTime)} — {prettyTime(selectedSlot.endTime)}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Booking as</label>
              <div className="relative">
                <User className="w-4 h-4 text-ink-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={employeeId ? `${employeeName} (${employeeId})` : employeeName}
                  readOnly
                  className="input pl-10 bg-ink-50"
                />
              </div>
            </div>

            <div>
              <label className="label">
                Note <span className="text-ink-400 font-normal">(optional)</span>
              </label>
              <div className="relative">
                <MessageSquare className="w-4 h-4 text-ink-400 absolute left-3.5 top-3.5" />
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Anything the manager should know?"
                  rows={3}
                  className="input pl-10 resize-none"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button type="button" onClick={resetToBrowse} className="btn-secondary flex-1">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn-primary flex-1">
                {saving ? 'Booking…' : 'Confirm booking'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-10">
      {myBookings.length > 0 && (
        <section>
          <h2 className="text-xl font-bold text-ink-900 mb-4">
            Your bookings
            <span className="text-sm font-medium text-ink-500 ml-2">({myBookings.length})</span>
          </h2>
          <TableShell empty={false} emptyIcon={null} emptyTitle="" emptySubtitle="">
            <TableHead>
              <Th className="w-12">#</Th>
              <Th>Date</Th>
              <Th>Time</Th>
              <Th>Status</Th>
              <Th>Cancel reason</Th>
              <Th align="right">Actions</Th>
            </TableHead>
            <tbody className="divide-y divide-ink-100">
              {myBookings.map((booking, index) => {
                const slot = slots.find((item) => item.id === booking.slotId);
                return (
                  <TableRow key={booking.id} dimmed={booking.completed || booking.cancelled}>
                    <Td muted className="font-medium w-12">{index + 1}</Td>
                    <Td><span className="font-semibold text-ink-900">{slot ? prettyDateLong(slot.date) : 'Slot unavailable'}</span></Td>
                    <Td className="whitespace-nowrap">{slot ? `${prettyTime(slot.startTime)} — ${prettyTime(slot.endTime)}` : '—'}</Td>
                    <Td>
                      {booking.cancelled ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-600">
                          <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                          Cancelled
                        </span>
                      ) : booking.completed ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          Completed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-600">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                          Upcoming
                        </span>
                      )}
                    </Td>
                    <Td className="max-w-xs">
                      {booking.cancelled ? booking.cancelReason : <span className="text-ink-300 italic">—</span>}
                    </Td>
                    <Td>
                      <div className="flex justify-end">
                        {!booking.cancelled && !booking.completed && (
                          <button
                            onClick={() => { setCancelId(booking.id); setCancelReason(''); }}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-err-700 bg-err-50 hover:bg-err-100"
                          >
                            Cancel slot
                          </button>
                        )}
                      </div>
                    </Td>
                  </TableRow>
                );
              })}
            </tbody>
        </TableShell>
      </section>
      )}

      {cancelId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form onSubmit={submitCancel} className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <h3 className="text-lg font-bold text-ink-900">Cancel this slot</h3>
            <p className="text-sm text-ink-500 mt-1">Tell your admin why you need to cancel. The slot will open for others.</p>
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={4}
              autoFocus
              placeholder="Reason for cancellation"
              className="input mt-4 resize-none"
            />
            <div className="flex gap-3 mt-4">
              <button type="button" onClick={() => { setCancelId(null); setCancelReason(''); }} className="btn-secondary flex-1">
                Keep booking
              </button>
              <button type="submit" disabled={cancelling} className="flex-1 px-4 py-2.5 bg-err-600 text-white rounded-xl text-sm font-medium hover:bg-err-700 disabled:opacity-50">
                {cancelling ? 'Cancelling…' : 'Confirm cancel'}
              </button>
            </div>
          </form>
        </div>
      )}

      <section>
        <div className="mb-4">
          <h2 className="text-xl font-bold text-ink-900">Open slots</h2>
          <p className="text-ink-500 mt-1 text-sm">Pick a time. Your name is already attached to the booking.</p>
        </div>

        <TableShell
          empty={openSlots.length === 0}
          emptyIcon={<CalendarDays size={44} />}
          emptyTitle="No slots available right now"
          emptySubtitle="New times may be published soon. Check back in a little while."
        >
          <TableHead>
            <Th className="w-12">#</Th>
            <Th>Date</Th>
            <Th>Time</Th>
            <Th align="right">Actions</Th>
          </TableHead>
          <tbody className="divide-y divide-ink-100">
            {openSlots.flatMap(([date, daySlots]) =>
              daySlots.map((slot) => ({ date, slot })),
            ).map((item, index) => (
              <TableRow key={item.slot.id}>
                <Td muted className="font-medium w-12">{index + 1}</Td>
                <Td><span className="font-semibold text-ink-900">{prettyDateLong(item.date)}</span></Td>
                <Td className="whitespace-nowrap">{prettyTime(item.slot.startTime)} — {prettyTime(item.slot.endTime)}</Td>
                <Td>
                  <div className="flex justify-end">
                    <button
                      onClick={() => startBooking(item.slot)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100"
                    >
                      Book
                    </button>
                  </div>
                </Td>
              </TableRow>
            ))}
          </tbody>
        </TableShell>
      </section>
    </div>
  );
}
