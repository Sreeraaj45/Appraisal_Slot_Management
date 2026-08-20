import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Trash2, Users, UserCheck, Layers, X, Minus, Upload } from 'lucide-react';
import { useToast } from '@/components/Toast';
import { api } from '@/lib/api';
import { parseEmployeeWorkbook } from '@/lib/parseEmployeesFile';
import { initials } from '@/lib/people';
import type { Employee } from '@/lib/types';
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

type ColumnKey = 'employee' | 'employeeId' | 'access';

const ALL_COLUMNS: { key: ColumnKey; label: string }[] = [
  { key: 'employee', label: 'Employee' },
  { key: 'employeeId', label: 'Employee ID' },
  { key: 'access', label: 'Access' },
];

type DraftRow = { key: string; name: string; employeeId: string };

function emptyRows(count = 5): DraftRow[] {
  return Array.from({ length: count }, () => ({
    key: crypto.randomUUID(),
    name: '',
    employeeId: '',
  }));
}

function toDraftRows(entries: { name: string; employeeId: string }[]): DraftRow[] {
  return entries.map((entry) => ({
    key: crypto.randomUUID(),
    name: entry.name,
    employeeId: entry.employeeId,
  }));
}

export function EmployeesView() {
  const { notify } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [rows, setRows] = useState<DraftRow[]>(() => emptyRows());
  const [error, setError] = useState('');
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const columns = useVisibleColumns(ALL_COLUMNS);

  useEffect(() => {
    api.getEmployees().then(setEmployees).catch((error) => notify(error.message, 'error'));
  }, [notify]);

  const filtered = useMemo(
    () =>
      employees.filter((employee) => {
        const q = searchQuery.toLowerCase();
        return (
          employee.name.toLowerCase().includes(q) ||
          employee.employeeId.toLowerCase().includes(q)
        );
      }),
    [employees, searchQuery],
  );

  const filledCount = rows.filter((row) => row.name.trim() || row.employeeId.trim()).length;

  function openModal() {
    setRows(emptyRows());
    setError('');
    setRowErrors({});
    setModalOpen(true);
  }

  function closeModal() {
    if (saving || parsing) return;
    setModalOpen(false);
    setError('');
    setRowErrors({});
  }

  function updateRow(key: string, field: 'name' | 'employeeId', value: string) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, [field]: value } : row)));
    setRowErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
    if (error) setError('');
  }

  function addRow() {
    setRows((current) => [...current, { key: crypto.randomUUID(), name: '', employeeId: '' }]);
  }

  function removeRow(key: string) {
    setRows((current) => (current.length <= 1 ? current : current.filter((row) => row.key !== key)));
    setRowErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  async function handleFileSelected(file: File | undefined) {
    if (!file) return;
    setParsing(true);
    setError('');
    setRowErrors({});
    try {
      const parsed = await parseEmployeeWorkbook(file);
      setRows(toDraftRows(parsed));
      notify(`Loaded ${parsed.length} employees from ${file.name}. Review and add.`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read that file.');
    } finally {
      setParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleMassAdd(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setRowErrors({});

    const payload = rows
      .map((row) => ({ key: row.key, name: row.name.trim(), employeeId: row.employeeId.trim() }))
      .filter((row) => row.name || row.employeeId);

    if (!payload.length) {
      setError('Add at least one employee with a full name and employee ID.');
      return;
    }

    const localErrors: Record<string, string> = {};
    for (const row of payload) {
      if (!row.name || !row.employeeId) {
        localErrors[row.key] = 'Both full name and employee ID are required.';
      }
    }
    if (Object.keys(localErrors).length) {
      setRowErrors(localErrors);
      setError('Fix the highlighted rows before adding.');
      return;
    }

    setSaving(true);
    try {
      const result = await api.addEmployees(
        payload.map(({ name, employeeId }) => ({ name, employeeId })),
      );

      if (result.created.length) {
        setEmployees((current) =>
          [...current, ...result.created].sort((a, b) => a.name.localeCompare(b.name)),
        );
      }

      if (result.failures.length) {
        const nextErrors: Record<string, string> = {};
        const failedKeys = new Set<string>();
        for (const failure of result.failures) {
          const match = payload[failure.index];
          if (!match) continue;
          nextErrors[match.key] = failure.error;
          failedKeys.add(match.key);
        }
        setRowErrors(nextErrors);
        setRows((current) => {
          const failed = current.filter((row) => failedKeys.has(row.key));
          return failed.length ? failed : emptyRows();
        });
        setError(
          result.created.length
            ? `Added ${result.created.length}. ${result.failures.length} row(s) need attention.`
            : 'Could not add these employees. Check the row errors.',
        );
        if (result.created.length) {
          notify(`Added ${result.created.length} employee${result.created.length === 1 ? '' : 's'}.`, 'success');
        }
        return;
      }

      notify(`Added ${result.created.length} employee${result.created.length === 1 ? '' : 's'}.`, 'success');
      setModalOpen(false);
      setRows(emptyRows());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add employees.');
    } finally {
      setSaving(false);
    }
  }

  function handleRemove(employee: Employee) {
    api.removeEmployee(employee.name).then(() => {
      setEmployees((current) => current.filter((item) => item.id !== employee.id));
      notify(`${employee.name} removed.`, 'info');
    }).catch((error) => notify(error.message, 'error'));
  }

  return (
    <div className="animate-fade-in space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="text-left rounded-xl border-2 p-5 bg-brand-50 border-brand-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-ink-500">Total Employees</p>
              <p className="text-3xl font-bold mt-1 text-brand-600">{employees.length}</p>
            </div>
            <div className="w-12 h-12 rounded-xl flex items-center justify-center text-brand-600 bg-white/60">
              <Layers size={24} />
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h2 className="text-xl font-bold text-ink-900 flex items-center gap-2">
          Employees
          <span className="text-sm font-medium text-ink-500">
            ({filtered.length} {filtered.length === 1 ? 'employee' : 'employees'})
          </span>
        </h2>
        <div className="flex items-center gap-3 flex-wrap justify-end">
          <TableSearch value={searchQuery} onChange={setSearchQuery} placeholder="Search name or ID..." />
          <ColumnToggle
            columns={ALL_COLUMNS}
            visible={columns.visible}
            onToggle={columns.toggle}
            onShowAll={columns.showAll}
            onHideAll={columns.hideAll}
          />
          <button
            type="button"
            onClick={openModal}
            className="flex items-center gap-2 px-4 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700 text-sm font-medium whitespace-nowrap"
          >
            <Plus size={16} /> Add employees
          </button>
        </div>
      </div>

      <TableShell
        empty={filtered.length === 0}
        emptyIcon={<Users size={44} />}
        emptyTitle={searchQuery ? 'No employees match your filters' : 'No employees yet'}
        emptySubtitle={searchQuery ? 'Try adjusting your search' : 'Upload an Excel list or add employees in bulk'}
      >
        <TableHead>
          <Th className="w-12">#</Th>
          {columns.col('employee') && <Th>Employee</Th>}
          {columns.col('employeeId') && <Th>Employee ID</Th>}
          {columns.col('access') && <Th>Access</Th>}
          <Th align="right">Actions</Th>
        </TableHead>
        <tbody className="divide-y divide-ink-100">
          {filtered.map((employee, index) => (
            <TableRow key={employee.id}>
              <Td muted className="font-medium w-12">{index + 1}</Td>
              {columns.col('employee') && (
                <Td>
                  <span className="inline-flex items-center gap-2 font-semibold text-ink-900">
                    <span className="w-7 h-7 rounded-full bg-brand-600 text-white text-[11px] font-bold flex items-center justify-center">
                      {initials(employee.name)}
                    </span>
                    {employee.name}
                  </span>
                </Td>
              )}
              {columns.col('employeeId') && (
                <Td>
                  <span className="font-mono text-sm font-semibold text-ink-700">
                    {employee.employeeId || '—'}
                  </span>
                </Td>
              )}
              {columns.col('access') && (
                <Td>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">
                    <UserCheck size={12} />
                    Can sign in
                  </span>
                </Td>
              )}
              <Td>
                <div className="flex items-center justify-end">
                  <button
                    onClick={() => handleRemove(employee)}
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form
            onSubmit={handleMassAdd}
            className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col"
          >
            <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b border-ink-100">
              <div>
                <h3 className="text-lg font-bold text-ink-900">Add employees</h3>
                <p className="text-sm text-ink-500 mt-1">
                  Upload an Excel file (col 1 = Employee ID, col 2 = Employee Name) or enter rows manually.
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-2 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-ink-50 transition-colors"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="px-6 py-4 overflow-y-auto flex-1 space-y-4">
              <div className="rounded-xl border border-dashed border-ink-200 bg-ink-50/70 px-4 py-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                <div>
                  <p className="text-sm font-semibold text-ink-800">Mass upload from Excel</p>
                  <p className="text-xs text-ink-500 mt-0.5">
                    Accepts .xlsx / .xls / .csv — uses the first two columns.
                  </p>
                </div>
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                    className="hidden"
                    onChange={(e) => handleFileSelected(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    disabled={parsing || saving}
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-secondary inline-flex items-center gap-2"
                  >
                    <Upload size={15} />
                    {parsing ? 'Reading file…' : 'Upload Excel'}
                  </button>
                </div>
              </div>

              <div>
                <div className="grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)_2.5rem] gap-2 mb-2 px-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Employee ID</p>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Full name</p>
                  <span />
                </div>
                <div className="space-y-2">
                  {rows.map((row, index) => (
                    <div key={row.key}>
                      <div className="grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)_2.5rem] gap-2 items-center">
                        <input
                          type="text"
                          value={row.employeeId}
                          onChange={(e) => updateRow(row.key, 'employeeId', e.target.value)}
                          placeholder="e.g. IET1519"
                          className={`input font-mono ${rowErrors[row.key] ? 'border-err-400 focus:border-err-400 focus:ring-err-100' : ''}`}
                          autoFocus={index === 0}
                        />
                        <input
                          type="text"
                          value={row.name}
                          onChange={(e) => updateRow(row.key, 'name', e.target.value)}
                          placeholder={`Employee name ${index + 1}`}
                          className={`input ${rowErrors[row.key] ? 'border-err-400 focus:border-err-400 focus:ring-err-100' : ''}`}
                        />
                        <button
                          type="button"
                          onClick={() => removeRow(row.key)}
                          disabled={rows.length <= 1}
                          className="p-2 rounded-lg text-ink-400 hover:text-err-600 hover:bg-err-50 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-ink-400 transition-colors"
                          title="Remove row"
                        >
                          <Minus size={16} />
                        </button>
                      </div>
                      {rowErrors[row.key] && (
                        <p className="text-xs text-err-600 mt-1 px-1">{rowErrors[row.key]}</p>
                      )}
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={addRow}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700"
                >
                  <Plus size={15} /> Add another row
                </button>
              </div>

              {error && (
                <p className="text-xs text-err-600 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-err-500 shrink-0" />
                  {error}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-ink-100 bg-ink-50/60 rounded-b-2xl">
              <p className="text-xs text-ink-500">
                {filledCount} {filledCount === 1 ? 'row' : 'rows'} ready
              </p>
              <div className="flex items-center gap-2">
                <button type="button" onClick={closeModal} className="btn-secondary" disabled={saving || parsing}>
                  Cancel
                </button>
                <button type="submit" disabled={saving || parsing} className="btn-primary">
                  {saving
                    ? 'Adding…'
                    : filledCount
                      ? `Add ${filledCount} employee${filledCount === 1 ? '' : 's'}`
                      : 'Add employees'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
