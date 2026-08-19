import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search, Settings } from 'lucide-react';

export type ColumnOption<K extends string> = { key: K; label: string };

export function useVisibleColumns<K extends string>(all: ColumnOption<K>[]) {
  const [visible, setVisible] = useState<Set<K>>(() => new Set(all.map((column) => column.key)));

  function toggle(key: K) {
    setVisible((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  }

  return {
    visible,
    col: (key: K) => visible.has(key),
    toggle,
    showAll: () => setVisible(new Set(all.map((column) => column.key))),
    hideAll: () => setVisible(new Set()),
  };
}

export function ColumnToggle<K extends string>({
  columns,
  visible,
  onToggle,
  onShowAll,
  onHideAll,
}: {
  columns: ColumnOption<K>[];
  visible: Set<K>;
  onToggle: (key: K) => void;
  onShowAll: () => void;
  onHideAll: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<'bottom' | 'top'>('bottom');
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (open && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setPosition(spaceBelow < 320 && rect.top > 320 ? 'top' : 'bottom');
    }
  }, [open]);

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      const target = event.target as Element;
      if (!open) return;
      if (buttonRef.current?.contains(target) || target.closest('[data-column-dropdown]')) return;
      setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  const style = (() => {
    if (!open || !buttonRef.current) return {};
    const rect = buttonRef.current.getBoundingClientRect();
    if (position === 'top') {
      return {
        position: 'fixed' as const,
        bottom: window.innerHeight - rect.top + 4,
        right: window.innerWidth - rect.right,
        width: 220,
        zIndex: 99999,
      };
    }
    return {
      position: 'fixed' as const,
      top: rect.bottom + 4,
      right: window.innerWidth - rect.right,
      width: 220,
      zIndex: 99999,
    };
  })();

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-ink-200 text-brand-700 rounded-lg hover:bg-brand-50 transition-colors shadow-sm"
      >
        <Settings size={18} />
        <span className="font-medium text-sm">Columns</span>
        <ChevronDown size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && createPortal(
        <div
          data-column-dropdown
          className="bg-white border border-ink-200 rounded-lg shadow-xl"
          style={style}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="p-3 border-b border-ink-100 flex items-center justify-between">
            <span className="text-sm font-semibold text-ink-900">Toggle Columns</span>
            <div className="flex gap-2">
              <button type="button" onClick={(event) => { event.stopPropagation(); onShowAll(); }} className="text-xs text-brand-600 hover:text-brand-800 font-medium">
                Show All
              </button>
              <span className="text-ink-200">|</span>
              <button type="button" onClick={(event) => { event.stopPropagation(); onHideAll(); }} className="text-xs text-ink-500 hover:text-brand-700 font-medium">
                Hide All
              </button>
            </div>
          </div>
          <div className="max-h-80 overflow-y-auto p-2">
            {columns.map(({ key, label }) => (
              <label
                key={key}
                className="flex items-center gap-3 px-3 py-2 hover:bg-brand-50 rounded-lg cursor-pointer transition-colors"
                onClick={(event) => event.stopPropagation()}
              >
                <input
                  type="checkbox"
                  checked={visible.has(key)}
                  onChange={(event) => { event.stopPropagation(); onToggle(key); }}
                  className="checkbox-brand"
                />
                <span className="text-sm text-ink-800 font-medium">{label}</span>
              </label>
            ))}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

export function TableSearch({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
      <input
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="pl-9 pr-4 py-2 border border-ink-200 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500 bg-white text-ink-900 w-56"
      />
    </div>
  );
}

export function TableShell({
  empty,
  emptyIcon,
  emptyTitle,
  emptySubtitle,
  children,
}: {
  empty: boolean;
  emptyIcon: ReactNode;
  emptyTitle: string;
  emptySubtitle: string;
  children: ReactNode;
}) {
  if (empty) {
    return (
      <div className="text-center py-20 border-2 border-dashed border-ink-200 rounded-xl bg-white">
        <div className="mx-auto mb-3 text-ink-300 flex justify-center">{emptyIcon}</div>
        <p className="text-ink-500 font-medium">{emptyTitle}</p>
        <p className="text-ink-400 text-sm mt-1">{emptySubtitle}</p>
      </div>
    );
  }

  return (
    <div className="border border-ink-200 rounded-xl overflow-auto max-h-[60vh] bg-white">
      <table className="w-full text-sm">
        {children}
      </table>
    </div>
  );
}

export function Th({ children, className = '', align = 'left' }: { children: ReactNode; className?: string; align?: 'left' | 'right' }) {
  return (
    <th className={`${align === 'right' ? 'text-right' : 'text-left'} px-5 py-3 font-semibold text-brand-700 uppercase tracking-wider text-xs ${className}`}>
      {children}
    </th>
  );
}

export function Td({ children, className = '', muted = false }: { children?: ReactNode; className?: string; muted?: boolean }) {
  return (
    <td className={`px-5 py-4 ${muted ? 'text-ink-400 text-xs' : 'text-ink-600'} ${className}`}>
      {children}
    </td>
  );
}

export function TableHead({ children }: { children: ReactNode }) {
  return (
    <thead className="sticky top-0 z-10">
      <tr className="bg-brand-50 border-b border-brand-100">
        {children}
      </tr>
    </thead>
  );
}

export function TableRow({ children, dimmed = false }: { children: ReactNode; dimmed?: boolean }) {
  return (
    <tr className={`transition-colors hover:bg-ink-50 ${dimmed ? 'opacity-60' : ''}`}>
      {children}
    </tr>
  );
}
