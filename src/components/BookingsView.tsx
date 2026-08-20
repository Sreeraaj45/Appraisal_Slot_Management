import { useMemo, useState } from 'react';
import { CheckCircle2, XCircle, LayoutDashboard, CalendarDays } from 'lucide-react';
import { useSlots, useBookings } from '@/lib/store';
import { useToast } from '@/components/Toast';
import { today, prettyDate, prettyTime } from '@/lib/date';
import { initials } from '@/lib/people';
import type { Booking } from '@/lib/types';
import {
  ColumnToggle,
  TableHead,
  TableRow,
  TableSearch,
  TableShell,
  Td,
  Th,
  useVisibleColumns,
} from '@/components/DataTable';

type FilterState = 'all' | 'upcoming' | 'past' | 'cancelled';
type ColumnKey = 'employee' | 'employeeId' | 'date' | 'time' | 'note' | 'status' | 'cancelReason';

const ALL_COLUMNS: { key: ColumnKey; label: string }[] = [
  { key: 'employee', label: 'Employee' },
  { key: 'employeeId', label: 'Employee ID' },
  { key: 'date', label: 'Date' },
  { key: 'time', label: 'Time' },
  { key: 'note', label: 'Note' },
  { key: 'status', label: 'Status' },
  { key: 'cancelReason', label: 'Cancel reason' },
];

export function BookingsView() {
  const { slots } = useSlots();
  const { bookings, cancelBooking, toggleCompleted } = useBookings();
  const { notify } = useToast();
  const [statusFilter, setStatusFilter] = useState<FilterState>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const columns = useVisibleColumns(ALL_COLUMNS);

  const counts = useMemo(() => {
    const cancelled = bookings.filter((booking) => booking.cancelled).length;
    const upcoming = bookings.filter((booking) => {
      if (booking.cancelled) return false;
      const slot = slots.find((item) => item.id === booking.slotId);
      return slot && slot.date >= today();
    }).length;
    const active = bookings.filter((booking) => !booking.cancelled);
    return { all: bookings.length, upcoming, past: active.length - upcoming, cancelled };
  }, [bookings, slots]);

  const rows = useMemo(() => {
    return bookings
      .map((booking) => ({ booking, slot: slots.find((item) => item.id === booking.slotId) }))
      .filter(({ booking, slot }) => {
        const date = slot?.date ?? '';
        if (statusFilter === 'cancelled') return booking.cancelled;
        if (statusFilter === 'upcoming' && (booking.cancelled || date < today())) return false;
        if (statusFilter === 'past' && (booking.cancelled || date >= today())) return false;
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return booking.name.toLowerCase().includes(q) ||
          (booking.employeeId ?? '').toLowerCase().includes(q) ||
          booking.note.toLowerCase().includes(q) ||
          booking.cancelReason.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const ad = a.slot?.date ?? '';
        const bd = b.slot?.date ?? '';
        return ad !== bd ? ad.localeCompare(bd) : (a.slot?.startTime ?? '').localeCompare(b.slot?.startTime ?? '');
      });
  }, [bookings, slots, statusFilter, searchQuery]);

  async function handleCancel(booking: Booking) {
    try {
      await cancelBooking(booking.id, 'Cancelled by admin');
      notify(`Cancelled booking for ${booking.name}. Slot reopened.`, 'info');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to cancel that booking.', 'error');
    }
  }

  async function handleToggle(booking: Booking) {
    try {
      await toggleCompleted(booking.id);
      notify(booking.completed ? 'Marked as pending.' : 'Marked as completed.', 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to update that booking.', 'error');
    }
  }

  const statCards = [
    { key: 'all' as FilterState, label: 'Total Bookings', value: counts.all, icon: LayoutDashboard, color: 'text-brand-600', bg: 'bg-brand-50', border: 'border-brand-200', activeBorder: 'border-brand-600' },
    { key: 'upcoming' as FilterState, label: 'Upcoming', value: counts.upcoming, icon: CalendarDays, color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200', activeBorder: 'border-emerald-500' },
    { key: 'cancelled' as FilterState, label: 'Cancelled', value: counts.cancelled, icon: XCircle, color: 'text-red-500', bg: 'bg-red-50', border: 'border-red-200', activeBorder: 'border-red-500' },
  ];

  return (
    <div className="animate-fade-in space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {statCards.map(({ key, label, value, icon: Icon, color, bg, border, activeBorder }) => (
          <button
            key={key}
            onClick={() => setStatusFilter((prev) => prev === key ? 'all' : key)}
            className={`text-left rounded-xl border-2 p-5 transition-all ${bg} ${statusFilter === key ? `${activeBorder} shadow-md` : `${border} hover:shadow-sm`}`}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-ink-500">{label}</p>
                <p className={`text-3xl font-bold mt-1 ${color}`}>{value}</p>
              </div>
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color} bg-white/60`}>
                <Icon size={24} />
              </div>
            </div>
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h2 className="text-xl font-bold text-ink-900 flex items-center gap-2">
          Bookings
          <span className="text-sm font-medium text-ink-500">
            ({rows.length} {rows.length === 1 ? 'booking' : 'bookings'}
            {statusFilter !== 'all' && ` · filtered by ${statusFilter}`})
          </span>
        </h2>
        <div className="flex items-center gap-3">
          <TableSearch value={searchQuery} onChange={setSearchQuery} placeholder="Search bookings..." />
          <ColumnToggle
            columns={ALL_COLUMNS}
            visible={columns.visible}
            onToggle={columns.toggle}
            onShowAll={columns.showAll}
            onHideAll={columns.hideAll}
          />
        </div>
      </div>

      <TableShell
        empty={rows.length === 0}
        emptyIcon={<LayoutDashboard size={44} />}
        emptyTitle={searchQuery || statusFilter !== 'all' ? 'No bookings match your filters' : 'No bookings yet'}
        emptySubtitle={searchQuery || statusFilter !== 'all' ? 'Try adjusting your search or filter' : 'Bookings will appear here once employees reserve slots'}
      >
        <TableHead>
          <Th className="w-12">#</Th>
          {columns.col('employee') && <Th>Employee</Th>}
          {columns.col('employeeId') && <Th>Employee ID</Th>}
          {columns.col('date') && <Th>Date</Th>}
          {columns.col('time') && <Th>Time</Th>}
          {columns.col('note') && <Th>Note</Th>}
          {columns.col('status') && <Th>Status</Th>}
          {columns.col('cancelReason') && <Th>Cancel reason</Th>}
          <Th align="right">Actions</Th>
        </TableHead>
        <tbody className="divide-y divide-ink-100">
          {rows.map(({ booking, slot }, index) => (
            <TableRow key={booking.id} dimmed={booking.completed || booking.cancelled}>
              <Td muted className="font-medium w-12">{index + 1}</Td>
              {columns.col('employee') && (
                <Td>
                  <span className="inline-flex items-center gap-2 font-semibold text-ink-900 min-w-0">
                    <span className="w-7 h-7 rounded-full bg-brand-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                      {initials(booking.name)}
                    </span>
                    <span className="truncate">{booking.name}</span>
                  </span>
                </Td>
              )}
              {columns.col('employeeId') && (
                <Td>
                  <span className="font-mono text-sm font-semibold text-ink-700">
                    {booking.employeeId || '—'}
                  </span>
                </Td>
              )}
              {columns.col('date') && <Td className="whitespace-nowrap">{slot ? prettyDate(slot.date) : 'Slot removed'}</Td>}
              {columns.col('time') && (
                <Td className="whitespace-nowrap">{slot ? `${prettyTime(slot.startTime)} — ${prettyTime(slot.endTime)}` : '—'}</Td>
              )}
              {columns.col('note') && (
                <Td className="max-w-xs">
                  {booking.note || <span className="text-ink-300 italic">—</span>}
                </Td>
              )}
              {columns.col('status') && (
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
              )}
              {columns.col('cancelReason') && (
                <Td className="max-w-xs">
                  {booking.cancelled ? booking.cancelReason : <span className="text-ink-300 italic">—</span>}
                </Td>
              )}
              <Td>
                <div className="flex items-center justify-end gap-2">
                  {!booking.cancelled && (
                    <>
                      <button
                        onClick={() => handleToggle(booking)}
                        className="p-2 rounded-lg text-ink-500 hover:text-brand-700 hover:bg-brand-50 transition-colors"
                        title={booking.completed ? 'Mark pending' : 'Mark done'}
                      >
                        <CheckCircle2 size={15} />
                      </button>
                      {!booking.completed && (
                        <button
                          onClick={() => handleCancel(booking)}
                          className="p-2 rounded-lg text-ink-500 hover:text-err-600 hover:bg-err-50 transition-colors"
                          title="Cancel"
                        >
                          <XCircle size={15} />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </Td>
            </TableRow>
          ))}
        </tbody>
      </TableShell>
    </div>
  );
}
