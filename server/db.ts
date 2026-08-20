import { execFile } from 'node:child_process';
import { setDefaultResultOrder } from 'node:dns';
import { resolveSrv, resolveTxt } from 'node:dns/promises';
import { promisify } from 'node:util';
import { MongoClient, type Db } from 'mongodb';
import { ensureAdminUser } from './admin.js';

setDefaultResultOrder('ipv4first');

const execFileAsync = promisify(execFile);

let clientPromise: Promise<MongoClient> | null = null;
let ready: Promise<Db> | null = null;

function uri() {
  const value = process.env.MONGODB_URI;
  if (!value) throw new Error('MONGODB_URI is not configured');
  return value;
}

export function dbName() {
  return process.env.MONGODB_DB ?? 'appraisal_booking';
}

type SrvRecord = { name: string; port: number };

async function lookupSrv(hostname: string): Promise<SrvRecord[]> {
  const name = `_mongodb._tcp.${hostname}`;
  try {
    return await resolveSrv(name);
  } catch (error) {
    if (process.platform !== 'win32') throw error;
    const { stdout } = await execFileAsync('powershell.exe', [
      '-NoProfile',
      '-Command',
      `Resolve-DnsName -Name '${name}' -Type SRV | ConvertTo-Json -Compress`,
    ]);
    const parsed = JSON.parse(stdout) as Array<{ NameTarget?: string; Port?: number }> | { NameTarget?: string; Port?: number };
    const rows = Array.isArray(parsed) ? parsed : [parsed];
    return rows
      .filter((row) => row.NameTarget && row.Port)
      .map((row) => ({ name: row.NameTarget!.replace(/\.$/, ''), port: row.Port! }));
  }
}

async function lookupTxt(hostname: string): Promise<string> {
  try {
    return (await resolveTxt(hostname)).flat().join('');
  } catch {
    try {
      const { stdout } = await execFileAsync('powershell.exe', [
        '-NoProfile',
        '-Command',
        `Resolve-DnsName -Name '${hostname}' -Type TXT | Select-Object -ExpandProperty Strings`,
      ]);
      return stdout.trim();
    } catch {
      return 'authSource=admin';
    }
  }
}

async function connectionString() {
  const raw = uri();
  if (!raw.startsWith('mongodb+srv://')) return raw;

  const parsed = new URL(raw.replace(/^mongodb\+srv:\/\//, 'https://'));
  const records = await lookupSrv(parsed.hostname);
  if (!records.length) throw new Error('Could not resolve MongoDB hosts.');

  const hosts = records.map((record) => `${record.name}:${record.port}`).join(',');
  const params = new URLSearchParams(parsed.search);
  params.set('tls', 'true');

  const txt = await lookupTxt(parsed.hostname);
  for (const part of txt.split(/[&\s]+/)) {
    const [key, value] = part.split('=');
    if (key && value && !params.has(key)) params.set(key, value);
  }

  const user = encodeURIComponent(decodeURIComponent(parsed.username));
  const password = encodeURIComponent(decodeURIComponent(parsed.password));
  return `mongodb://${user}:${password}@${hosts}/?${params.toString()}`;
}

export function getClient() {
  clientPromise ??= connectionString().then((value) =>
    new MongoClient(value, { serverSelectionTimeoutMS: 20000 }).connect(),
  );
  return clientPromise;
}

export async function getDb(): Promise<Db> {
  ready ??= (async () => {
    const db = (await getClient()).db(dbName());
    await db.collection('users').createIndex({ nameKey: 1 }, { unique: true });
    await db.collection('users').createIndex(
      { employeeIdKey: 1 },
      { unique: true, sparse: true },
    );
    await db.collection('slots').createIndex({ date: 1, startTime: 1 });
    await db.collection('bookings').createIndex({ slotId: 1 });
    await db.collection('bookings').createIndex({ nameKey: 1 });
    await ensureAdminUser(db);
    console.log(`MongoDB connected: ${db.databaseName}`);
    return db;
  })();
  return ready;
}
