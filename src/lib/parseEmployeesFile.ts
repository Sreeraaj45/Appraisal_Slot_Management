import * as XLSX from 'xlsx';

export type ParsedEmployeeRow = {
  name: string;
  employeeId: string;
};

function cellText(value: unknown): string {
  if (value == null) return '';
  return String(value).trim().replace(/\s+/g, ' ');
}

function looksLikeHeader(id: string, name: string): boolean {
  const left = id.toLowerCase();
  const right = name.toLowerCase();
  return (
    (left.includes('employee') && left.includes('id')) ||
    left === 'id' ||
    left === 'emp id' ||
    left === 'empid' ||
    (right.includes('employee') && right.includes('name')) ||
    right === 'name' ||
    right === 'employee name'
  );
}

/** Reads Employee ID (col 1) + Employee Name (col 2) from the first sheet. */
export async function parseEmployeeWorkbook(file: File): Promise<ParsedEmployeeRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error('This workbook has no sheets.');

  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<(string | number | null | undefined)[]>(sheet, {
    header: 1,
    defval: '',
    raw: false,
  });

  const rows: ParsedEmployeeRow[] = [];
  for (let i = 0; i < matrix.length; i += 1) {
    const line = matrix[i] ?? [];
    const employeeId = cellText(line[0]);
    const name = cellText(line[1]);
    if (!employeeId && !name) continue;
    if (i === 0 && looksLikeHeader(employeeId, name)) continue;
    if (!employeeId || !name) continue;
    rows.push({ employeeId, name });
  }

  if (!rows.length) {
    throw new Error('No employees found. Expected column 1 = Employee ID and column 2 = Employee Name.');
  }

  return rows;
}
