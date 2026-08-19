import { ADMIN_NAME, ensureAdminUser } from './admin.js';
import { getClient, getDb } from './db.js';
import { loadEnv } from './env.js';
import { displayName, nameKey } from './names.js';
import type { UserDoc } from './types.js';

const SAMPLE_EMPLOYEES = [
  'Ananya Rao',
  'Vikram Sharma',
  'Meera Iyer',
];

export async function seedDatabase(options: { sampleEmployees?: boolean } = {}) {
  const db = await getDb();
  await ensureAdminUser(db);

  if (options.sampleEmployees) {
    const users = db.collection<UserDoc>('users');
    for (const employee of SAMPLE_EMPLOYEES) {
      const name = displayName(employee);
      await users.updateOne(
        { nameKey: nameKey(name) },
        {
          $setOnInsert: {
            name,
            nameKey: nameKey(name),
            role: 'employee',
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
