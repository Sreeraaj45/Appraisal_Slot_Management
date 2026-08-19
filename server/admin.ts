import type { Db } from 'mongodb';
import { displayName, nameKey } from './names';
import type { UserDoc } from './types';

export const ADMIN_NAME = 'Gopalakrishna Adusumilli';

export async function ensureAdminUser(db: Db) {
  const name = displayName(ADMIN_NAME);
  await db.collection<UserDoc>('users').updateOne(
    { nameKey: nameKey(name) },
    {
      $set: { name, nameKey: nameKey(name), role: 'admin' },
      $setOnInsert: { createdAt: Date.now() },
    },
    { upsert: true },
  );
}
