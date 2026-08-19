import { useMemo, useState } from 'react';
import { CalendarPlus, Plus, Trash2, Layers, CheckCircle2, CalendarCheck, Copy } from 'lucide-react';
import { useSlots } from '@/lib/store';
import { useToast } from '@/components/Toast';
import { today, tomorrow, yesterday, prettyDate, prettyDateLong, prettyTime, isPast } from '@/lib/date';
import type { Slot } from '@/lib/types';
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

type FilterState = 'all' | 'open' | 'booked';
type ColumnKey = 'date' | 'time' | 'status' | 'created';

const ALL_COLUMNS: { key: ColumnKey; label: string }[] = [
  { key: 'date', label: 'Date' },
  { key: 'time', label: 'Time' },
  { key: 'status', label: 'Status' },
  { key: 'created', label: 'Created' },
];

const statusPill: Record<Slot['status'], string> = {
  open: 'bg-emerald-100 text-emerald-700',
  booked: 'bg-blue-50 text-blue-600',
  cancelled: 'bg-red-100 text-red-600',
};

export function AvailabilityView() {
  const { slots, addSlot, removeSlot } = useSlots();
  const { notify } = useToast();
  const [date, setDate] = useState(today());
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('10:30');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterState>('all');
  const [importing, setImporting] = useState(false);
  const columns = useVisibleColumns(ALL_COLUMNS);

  const totalCount = slots.length;
  const openCount = slots.filter((slot) => slot.status === 'open').length;
  const bookedCount = slots.filter((slot) => slot.status === 'booked').length;

  const filtered = useMemo(() => {
    return slots
      .filter((slot) => {
        const matchesStatus =
          statusFilter === 'all' ||
          (statusFilter === 'open' && slot.status === 'open') ||
          (statusFilter === 'booked' && slot.status === 'booked');
        const haystack = `${prettyDateLong(slot.date)} ${prettyTime(slot.startTime)} ${slot.status}`.toLowerCase();
        const matchesSearch = haystack.includes(searchQuery.toLowerCase());
        return matchesStatus && matchesSearch;
      })
      .sort((a, b) => a.date === b.date ? a.startTime.localeCompare(b.startTime) : a.date.localeCompare(b.date));
  }, [slots, statusFilter, searchQuery]);

  async function handleAdd() {
    if (!date) { notify('Please pick a date.', 'error'); return; }
    if (startTime >= endTime) { notify('End time must be after start time.', 'error'); return; }
    const overlap = slots.some(
      (s) => s.date === date && s.status !== 'cancelled' && startTime < s.endTime && endTime > s.startTime
    );
    if (overlap) { notify('That time overlaps an existing slot.', 'error'); return; }
    try {
      await addSlot(date, startTime, endTime);
      notify(`Slot added for ${prettyDate(date)} at ${prettyTime(startTime)}.`, 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to add that slot.', 'error');
    }
  }

  async function handleRemove(slot: Slot) {
    try {
      await removeSlot(slot.id);
      notify(`Removed ${prettyDate(slot.date)} ${prettyTime(slot.startTime)} slot.`, 'info');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to remove that slot.', 'error');
    }
  }

  async function importFromYesterday() {
    const sourceDate = yesterday();
    const targetDate = today();
    const seen = new Set<string>();
    const yesterdaySlots = slots
      .filter((slot) => slot.date === sourceDate && slot.status !== 'cancelled')
      .filter((slot) => {
        const key = `${slot.startTime}-${slot.endTime}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    if (yesterdaySlots.length === 0) {
      notify('No slots from yesterday to import.', 'error');
      return;
    }

    const toCopy = yesterdaySlots.filter((slot) =>
      !slots.some((existing) =>
        existing.date === targetDate &&
        existing.status !== 'cancelled' &&
        existing.startTime === slot.startTime &&
        existing.endTime === slot.endTime
      )
    );

    if (toCopy.length === 0) {
      notify('Today already has the same slots as yesterday.', 'info');
      return;
    }

    setImporting(true);
    try {
      for (const slot of toCopy) {
        await addSlot(targetDate, slot.startTime, slot.endTime);
      }
      notify(`Imported ${toCopy.length} slot${toCopy.length === 1 ? '' : 's'} from yesterday onto today.`, 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to import yesterday’s slots.', 'error');
    } finally {
      setImporting(false);
    }
  }

  const statCards = [
    { key: 'all' as FilterState, label: 'Total Slots', value: totalCount, icon: Layers, color: 'text-brand-600', bg: 'bg-brand-50', border: 'border-brand-200', activeBorder: 'border-brand-600' },
    { key: 'open' as FilterState, label: 'Open', value: openCount, icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200', activeBorder: 'border-emerald-500' },
    { key: 'booked' as FilterState, label: 'Booked', value: bookedCount, icon: CalendarCheck, color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-200', activeBorder: 'border-blue-500' },
  ];

  return (
    <div className="animate-fade-in space-y-6">
      <div className="bg-white rounded-xl border border-ink-200 p-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div>
            <label className="label">Date</label>
            <input type="date" value={date} min={today()} onChange={(e) => setDate(e.target.value)} className="input" />
            <div className="flex gap-2 mt-2.5">
              {[{ label: 'Today', val: today() }, { label: 'Tomorrow', val: tomorrow() }].map((q) => (
                <button
                  key={q.label}
                  onClick={() => setDate(q.val)}
                  className={`text-xs px-3 py-1.5 rounded-lg font-medium ${date === q.val ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-600 hover:bg-ink-200'}`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label">Start Time</label>
            <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="input" />
          </div>
          <div>
            <label className="label">End Time</label>
            <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="input" />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 mt-5">
          <button
            type="button"
            onClick={importFromYesterday}
            disabled={importing}
            className="flex items-center gap-2 px-4 py-2 bg-white text-ink-700 border border-ink-200 rounded-lg hover:bg-ink-50 text-sm font-medium disabled:opacity-50"
            title="Copy yesterday’s time slots onto today"
          >
            <Copy size={16} />
            {importing ? 'Importing…' : 'Import slots from yesterday'}
          </button>
          <button onClick={handleAdd} className="flex items-center gap-2 px-4 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700 text-sm font-medium">
            <Plus size={16} /> Add Slot
          </button>
        </div>
      </div>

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
          Availability
          <span className="text-sm font-medium text-ink-500">
            ({filtered.length} {filtered.length === 1 ? 'slot' : 'slots'}
            {statusFilter !== 'all' && ` · filtered by ${statusFilter}`})
          </span>
        </h2>
        <div className="flex items-center gap-3">
          <TableSearch value={searchQuery} onChange={setSearchQuery} placeholder="Search slots..." />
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
        empty={filtered.length === 0}
        emptyIcon={<CalendarPlus size={44} />}
        emptyTitle={searchQuery || statusFilter !== 'all' ? 'No slots match your filters' : 'No slots yet'}
        emptySubtitle={searchQuery || statusFilter !== 'all' ? 'Try adjusting your search or filter' : 'Create your first availability slot to get started'}
      >
        <TableHead>
          <Th className="w-12">#</Th>
          {columns.col('date') && <Th>Date</Th>}
          {columns.col('time') && <Th>Time</Th>}
          {columns.col('status') && <Th>Status</Th>}
          {columns.col('created') && <Th>Created</Th>}
          <Th align="right">Actions</Th>
        </TableHead>
        <tbody className="divide-y divide-ink-100">
          {filtered.map((slot, index) => (
            <TableRow key={slot.id} dimmed={isPast(slot.date)}>
              <Td muted className="font-medium w-12">{index + 1}</Td>
              {columns.col('date') && (
                <Td>
                  <span className="font-semibold text-ink-900">{prettyDateLong(slot.date)}</span>
                  {isPast(slot.date) && <span className="text-ink-400 text-xs ml-2">Past</span>}
                </Td>
              )}
              {columns.col('time') && (
                <Td className="whitespace-nowrap">{prettyTime(slot.startTime)} — {prettyTime(slot.endTime)}</Td>
              )}
              {columns.col('status') && (
                <Td>
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${statusPill[slot.status]}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${slot.status === 'open' ? 'bg-emerald-500' : slot.status === 'booked' ? 'bg-blue-500' : 'bg-red-400'}`} />
                    {slot.status[0].toUpperCase() + slot.status.slice(1)}
                  </span>
                </Td>
              )}
              {columns.col('created') && (
                <Td muted className="whitespace-nowrap">
                  {new Date(slot.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                </Td>
              )}
              <Td>
                <div className="flex items-center justify-end">
                  <button
                    onClick={() => handleRemove(slot)}
                    className="p-2 rounded-lg text-ink-500 hover:text-err-600 hover:bg-err-50 transition-colors"
                    title="Remove"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </Td>
            </TableRow>
          ))}
        </tbody>
      </TableShell>
    </div>
  );
}
