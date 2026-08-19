import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Users, UserCheck, Layers } from 'lucide-react';
import { useToast } from '@/components/Toast';
import { api } from '@/lib/api';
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

type ColumnKey = 'employee' | 'access';

const ALL_COLUMNS: { key: ColumnKey; label: string }[] = [
  { key: 'employee', label: 'Employee' },
  { key: 'access', label: 'Access' },
];

export function EmployeesView() {
  const { notify } = useToast();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const columns = useVisibleColumns(ALL_COLUMNS);

  useEffect(() => {
    api.getEmployees().then(setEmployees).catch((error) => notify(error.message, 'error'));
  }, [notify]);

  const filtered = useMemo(
    () => employees.filter((employee) => employee.name.toLowerCase().includes(searchQuery.toLowerCase())),
    [employees, searchQuery],
  );

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const name = input.trim();
    if (!name) {
      setError('Enter an employee name.');
      return;
    }
    if (employees.some((employee) => employee.name.toLowerCase() === name.toLowerCase())) {
      setError('This person is already in the list.');
      return;
    }
    setSaving(true);
    api.addEmployee(name).then((employee) => {
      setEmployees((current) => [...current, employee].sort((a, b) => a.name.localeCompare(b.name)));
      setInput('');
      notify(`${employee.name} can now sign in.`, 'success');
    }).catch((error) => setError(error.message)).finally(() => setSaving(false));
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
        <div className="flex items-center gap-3">
          <TableSearch value={searchQuery} onChange={setSearchQuery} placeholder="Search employees..." />
          <ColumnToggle
            columns={ALL_COLUMNS}
            visible={columns.visible}
            onToggle={columns.toggle}
            onShowAll={columns.showAll}
            onHideAll={columns.hideAll}
          />
          <form onSubmit={handleAdd} className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => { setInput(e.target.value); setError(''); }}
              placeholder="Employee full name"
              className={`pl-3 pr-3 py-2 border rounded-lg text-sm w-52 ${error ? 'border-err-400' : 'border-ink-200'}`}
            />
            <button type="submit" disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700 text-sm font-medium whitespace-nowrap">
              <Plus size={16} /> Add Employee
            </button>
          </form>
        </div>
      </div>
      {error && <p className="text-xs text-err-600 -mt-3">{error}</p>}

      <TableShell
        empty={filtered.length === 0}
        emptyIcon={<Users size={44} />}
        emptyTitle={searchQuery ? 'No employees match your filters' : 'No employees yet'}
        emptySubtitle={searchQuery ? 'Try adjusting your search' : 'Add an employee name so they can sign in'}
      >
        <TableHead>
          <Th className="w-12">#</Th>
          {columns.col('employee') && <Th>Employee</Th>}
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
    </div>
  );
}
