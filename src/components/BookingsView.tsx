import { useMemo, useState } from 'react';
import {
  Search, Clock, CalendarDays, CheckCircle2, XCircle,
  Mail, MessageSquare, LayoutDashboard, RotateCcw, Filter,
} from 'lucide-react';
import { useSlots, useBookings } from '@/lib/store';
import { useToast } from '@/components/Toast';
import { today, prettyDate, prettyTime } from '@/lib/date';
import type { Booking, Slot } from '@/lib/types';

type FilterType = 'all' | 'upcoming' | 'past';

interface Row { booking: Booking; slot: Slot | undefined; }

function Initials({ name }: { name: string }) {
  const parts = name.trim().split(' ');
  const letters = parts.length >= 2
    ? parts[0][0] + parts[parts.length - 1][0]
    : name.slice(0, 2);
  return (
    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center text-white text-sm font-bold shrink-0 shadow-sm">
      {letters.toUpperCase()}
    </div>
  );
}

export function BookingsView() {
  const { slots, setSlotStatus } = useSlots();
  const { bookings, cancelBooking, toggleCompleted } = useBookings();
  const { notify } = useToast();

  const [filter, setFilter] = useState<FilterType>('all');
  const [query, setQuery]   = useState('');

  const counts = useMemo(() => {
    const upcoming = bookings.filter((b) => {
      const s = slots.find((sl) => sl.id === b.slotId);
      return s && s.date >= today();
    }).length;
    return { all: bookings.length, upcoming, past: bookings.length - upcoming };
  }, [bookings, slots]);

  const rows: Row[] = useMemo(() => {
    const result = bookings.map((b) => ({ booking: b, slot: slots.find((s) => s.id === b.slotId) }));
    return result
      .filter((r) => {
        const d = r.slot?.date ?? '';
        if (filter === 'upcoming' && d < today()) return false;
        if (filter === 'past'     && d >= today()) return false;
        if (query.trim()) {
          const q = query.toLowerCase();
          return r.booking.name.toLowerCase().includes(q) ||
                 r.booking.email.toLowerCase().includes(q) ||
                 r.booking.note.toLowerCase().includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        const ad = a.slot?.date ?? '', bd = b.slot?.date ?? '';
        return ad !== bd ? ad.localeCompare(bd) : (a.slot?.startTime ?? '').localeCompare(b.slot?.startTime ?? '');
      });
  }, [bookings, slots, filter, query]);

  function handleCancel(booking: Booking, slot: Slot | undefined) {
    cancelBooking(booking.id);
    if (slot?.status === 'booked') setSlotStatus(slot.id, 'open');
    notify(`Cancelled booking for ${booking.name}. Slot reopened.`, 'info');
  }

  function handleToggle(booking: Booking) {
    toggleCompleted(booking.id);
    notify(booking.completed ? 'Marked as pending.' : 'Marked as completed.', 'success');
  }

  const filterTabs: { id: FilterType; label: string }[] = [
    { id: 'all',      label: 'All'      },
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'past',     label: 'Past'     },
  ];

  return (
    <div className="animate-fade-in space-y-6">
      {/* Controls bar */}
      <div className="bg-white rounded-2xl border border-ink-100 shadow-card p-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex items-center gap-1 bg-ink-50 rounded-xl p-1">
          <Filter className="w-3.5 h-3.5 text-ink-400 ml-2 shrink-0" />
          {filterTabs.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                filter === f.id
                  ? 'bg-white text-ink-900 shadow-sm'
                  : 'text-ink-500 hover:text-ink-700'
              }`}
            >
              {f.label}
              <span className={`text-xs px-1.5 py-0.5 rounded-md font-semibold ${
                filter === f.id ? 'bg-brand-100 text-brand-700' : 'bg-ink-200 text-ink-500'
              }`}>
                {counts[f.id]}
              </span>
            </button>
          ))}
        </div>

        <div className="relative flex-1 sm:max-w-sm sm:ml-auto">
          <Search className="w-4 h-4 text-ink-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text" value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email or note…"
            className="input pl-10"
          />
        </div>
      </div>

      {/* Booking rows */}
      {rows.length > 0 ? (
        <div className="space-y-3">
          {rows.map(({ booking, slot }) => {
            const isUpcoming = slot ? slot.date >= today() : false;
            return (
              <div
                key={booking.id}
                className={`bg-white rounded-2xl border shadow-card overflow-hidden transition-all duration-200 hover:shadow-card-hover ${
                  booking.completed ? 'border-ink-100 opacity-75' : isUpcoming ? 'border-brand-100' : 'border-ink-100'
                }`}
              >
                {/* Top accent line for upcoming */}
                {isUpcoming && !booking.completed && (
                  <div className="h-0.5 bg-gradient-to-r from-brand-400 to-brand-600" />
                )}

                <div className="p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                  {/* Avatar + name */}
                  <div className="flex items-center gap-3 sm:w-52 shrink-0">
                    <Initials name={booking.name} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink-900 truncate">{booking.name}</p>
                      <div className="flex items-center gap-1 text-xs text-ink-500 mt-0.5">
                        <Mail className="w-3 h-3 shrink-0" />
                        <span className="truncate">{booking.email}</span>
                      </div>
                    </div>
                  </div>

                  {/* Date / time */}
                  <div className={`flex items-center gap-2.5 px-3 py-2 rounded-xl sm:w-44 shrink-0 ${
                    booking.completed ? 'bg-ink-50' : isUpcoming ? 'bg-brand-50' : 'bg-ink-50'
                  }`}>
                    <CalendarDays className={`w-4 h-4 shrink-0 ${isUpcoming && !booking.completed ? 'text-brand-600' : 'text-ink-400'}`} />
                    <div>
                      <p className="text-xs font-semibold text-ink-800">
                        {slot ? prettyDate(slot.date) : 'Slot removed'}
                      </p>
                      <p className="text-xs text-ink-500 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3" />
                        {slot ? `${prettyTime(slot.startTime)} — ${prettyTime(slot.endTime)}` : '—'}
                      </p>
                    </div>
                  </div>

                  {/* Note */}
                  <div className="flex-1 min-w-0">
                    {booking.note ? (
                      <div className="flex items-start gap-2 text-xs text-ink-600 bg-ink-50 rounded-lg px-3 py-2">
                        <MessageSquare className="w-3.5 h-3.5 text-ink-400 mt-0.5 shrink-0" />
                        <p className="line-clamp-2">{booking.note}</p>
                      </div>
                    ) : (
                      <p className="text-xs text-ink-300 italic">No note provided</p>
                    )}
                  </div>

                  {/* Status + actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    {booking.completed && (
                      <span className="badge bg-accent-100 text-accent-700 text-xs">
                        <CheckCircle2 className="w-3 h-3" /> Done
                      </span>
                    )}
                    <button
                      onClick={() => handleToggle(booking)}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                        booking.completed
                          ? 'text-ink-500 hover:bg-ink-100'
                          : 'text-accent-700 bg-accent-50 hover:bg-accent-100'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {booking.completed ? 'Undo' : 'Done'}
                    </button>
                    <button
                      onClick={() => handleCancel(booking, slot)}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-err-600 bg-err-50 hover:bg-err-100 transition-colors"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-dashed border-ink-200 p-16 flex flex-col items-center text-center">
          <div className="w-16 h-16 rounded-2xl bg-ink-50 flex items-center justify-center mb-5">
            <LayoutDashboard className="w-8 h-8 text-ink-400" />
          </div>
          <h3 className="text-base font-semibold text-ink-900">
            {query.trim() ? 'No bookings match your search' : 'No bookings yet'}
          </h3>
          <p className="text-ink-500 text-sm mt-2 max-w-sm">
            {query.trim()
              ? 'Try a different search term or clear the filter.'
              : 'Bookings will appear here once employees start reserving slots.'}
          </p>
          {query.trim() && (
            <button onClick={() => setQuery('')} className="btn-secondary mt-5">
              <RotateCcw className="w-4 h-4" /> Clear search
            </button>
          )}
        </div>
      )}
    </div>
  );
}
