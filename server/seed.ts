import { ADMIN_NAME, ensureAdminUser } from './admin.js';
import { getClient, getDb } from './db.js';
import { loadEnv } from './env.js';
import { displayEmployeeId, displayName, employeeIdKey, nameKey } from './names.js';
import type { UserDoc } from './types.js';

const SAMPLE_EMPLOYEES = [
  { name: 'Ananya Rao', employeeId: 'EMP001' },
  { name: 'Vikram Sharma', employeeId: 'EMP002' },
  { name: 'Meera Iyer', employeeId: 'EMP003' },
];

export async function seedDatabase(options: { sampleEmployees?: boolean } = {}) {
  const db = await getDb();
  await ensureAdminUser(db);

  if (options.sampleEmployees) {
    const users = db.collection<UserDoc>('users');
    for (const employee of SAMPLE_EMPLOYEES) {
      const name = displayName(employee.name);
      const employeeId = displayEmployeeId(employee.employeeId);
      await users.updateOne(
        { nameKey: nameKey(name) },
        {
          $set: {
            name,
            nameKey: nameKey(name),
            employeeId,
            employeeIdKey: employeeIdKey(employeeId),
            role: 'employee',
          },
          $setOnInsert: {
            createdAt: Date.now(),
          },
        },
        { upsert: true },
      );
    }
  }

  const admin = await db.collection<UserDoc>('users').findOne({ nameKey: nameKey(ADMIN_NAME) });
  const employees = await db.collection<UserDoc>('users').countDocuments({ role: 'employee' });
  return { database: db.databaseName, admin: admin?.name ?? ADMIN_NAME, employees };
}

loadEnv();
const result = await seedDatabase({ sampleEmployees: true });
console.log(`Database: ${result.database}`);
console.log(`Seeded admin: ${result.admin}`);
console.log(`Employee accounts: ${result.employees}`);
await (await getClient()).close();
