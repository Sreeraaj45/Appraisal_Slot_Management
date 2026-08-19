import { useMemo, useState } from 'react';
import { CalendarPlus, Clock, Plus, Trash2, CalendarDays, Layers } from 'lucide-react';
import { useSlots } from '@/lib/store';
import { useToast } from '@/components/Toast';
import { today, tomorrow, prettyDate, prettyDateLong, prettyTime, isPast } from '@/lib/date';
import type { Slot } from '@/lib/types';

const statusConfig: Record<Slot['status'], { label: string; pill: string; bar: string }> = {
  open:      { label: 'Open',      pill: 'bg-brand-100 text-brand-700',  bar: 'bg-brand-500'  },
  booked:    { label: 'Booked',    pill: 'bg-accent-100 text-accent-700', bar: 'bg-accent-500' },
  cancelled: { label: 'Cancelled', pill: 'bg-ink-100 text-ink-500',       bar: 'bg-ink-300'    },
};

export function AvailabilityView() {
  const { slots, addSlot, removeSlot } = useSlots();
  const { notify } = useToast();

  const [date, setDate]           = useState(today());
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime]     = useState('10:30');

  const grouped = useMemo(() => {
    const map = new Map<string, Slot[]>();
    for (const slot of slots) {
      if (!map.has(slot.date)) map.set(slot.date, []);
      map.get(slot.date)!.push(slot);
    }
    for (const list of map.values()) list.sort((a, b) => a.startTime.localeCompare(b.startTime));
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [slots]);

  function handleAdd() {
    if (!date)                { notify('Please pick a date.', 'error'); return; }
    if (startTime >= endTime) { notify('End time must be after start time.', 'error'); return; }
    const overlap = slots.some(
      (s) => s.date === date && s.status !== 'cancelled' && startTime < s.endTime && endTime > s.startTime
    );
    if (overlap) { notify('That time overlaps an existing slot.', 'error'); return; }
    addSlot(date, startTime, endTime);
    notify(`Slot added for ${prettyDate(date)} at ${prettyTime(startTime)}.`, 'success');
  }

  function handleRemove(id: string, slot: Slot) {
    removeSlot(id);
    notify(`Removed ${prettyDate(slot.date)} ${prettyTime(slot.startTime)} slot.`, 'info');
  }

  return (
    <div className="animate-fade-in space-y-8">
      {/* Add slot form */}
      <div className="bg-white rounded-2xl border border-ink-100 shadow-card overflow-hidden">
        <div className="px-6 py-4 border-b border-ink-100 bg-ink-50/50 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-brand-600 flex items-center justify-center">
            <Plus className="w-4 h-4 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink-900">Add New Slot</h3>
            <p className="text-xs text-ink-500">Set a date and time window for an appraisal</p>
          </div>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div>
              <label className="label">Date</label>
              <input
                type="date" value={date} min={today()}
                onChange={(e) => setDate(e.target.value)}
                className="input"
              />
              <div className="flex gap-2 mt-2.5">
                {[{ label: 'Today', val: today() }, { label: 'Tomorrow', val: tomorrow() }].map((q) => (
                  <button
                    key={q.label}
                    onClick={() => setDate(q.val)}
                    className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all ${
                      date === q.val
                        ? 'bg-brand-600 text-white shadow-sm'
                        : 'bg-ink-100 text-ink-600 hover:bg-ink-200'
                    }`}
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

          <div className="flex justify-end mt-6 pt-5 border-t border-ink-100">
            <button onClick={handleAdd} className="btn-primary px-6">
              <Plus className="w-4 h-4" />
              Add Slot
            </button>
          </div>
        </div>
      </div>

      {/* Slot list */}
      {grouped.length > 0 ? (
        <div className="space-y-6">
          {grouped.map(([d, daySlots]) => {
            const past = isPast(d);
            const openCount = daySlots.filter((s) => s.status === 'open').length;
            return (
              <div key={d}>
                {/* Day header */}
                <div className="flex items-center gap-3 mb-3">
                  <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg ${past ? 'bg-ink-100' : 'bg-brand-50'}`}>
                    <CalendarDays className={`w-3.5 h-3.5 ${past ? 'text-ink-400' : 'text-brand-600'}`} />
                    <span className={`text-xs font-semibold ${past ? 'text-ink-500' : 'text-brand-700'}`}>
                      {prettyDateLong(d)}
                    </span>
                    {past && <span className="text-xs text-ink-400">(past)</span>}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-ink-400">
                    <Layers className="w-3.5 h-3.5" />
                    {daySlots.length} slot{daySlots.length !== 1 ? 's' : ''}
                    {openCount > 0 && !past && (
                      <span className="ml-1 px-1.5 py-0.5 rounded-md bg-brand-100 text-brand-700 font-medium">
                        {openCount} open
                      </span>
                    )}
                  </div>
                  <div className="flex-1 h-px bg-ink-100" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {daySlots.map((slot) => {
                    const cfg = statusConfig[slot.status];
                    return (
                      <div
                        key={slot.id}
                        className="bg-white rounded-xl border border-ink-100 shadow-card overflow-hidden flex group hover:shadow-card-hover transition-all duration-200"
                      >
                        {/* Color bar */}
                        <div className={`w-1 shrink-0 ${cfg.bar}`} />
                        <div className="flex-1 flex items-center justify-between p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-ink-50 flex items-center justify-center">
                              <Clock className="w-4 h-4 text-ink-500" />
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-ink-900">
                                {prettyTime(slot.startTime)} — {prettyTime(slot.endTime)}
                              </p>
                              <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full mt-1 ${cfg.pill}`}>
                                {cfg.label}
                              </span>
                            </div>
                          </div>
                          <button
                            onClick={() => handleRemove(slot.id, slot)}
                            className="p-2 rounded-lg text-ink-300 hover:text-err-600 hover:bg-err-50 transition-colors opacity-0 group-hover:opacity-100"
                            title="Remove slot"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-dashed border-ink-200 p-16 flex flex-col items-center text-center">
          <div className="w-16 h-16 rounded-2xl bg-brand-50 flex items-center justify-center mb-5">
            <CalendarPlus className="w-8 h-8 text-brand-400" />
          </div>
          <h3 className="text-base font-semibold text-ink-900">No slots created yet</h3>
          <p className="text-ink-500 text-sm mt-2 max-w-xs">
            Use the form above to add your first availability slot. Employees will be able to book them instantly.
          </p>
        </div>
      )}
    </div>
  );
}
