import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { MongoClient, ObjectId } from 'mongodb';

const clientPromise = getClient();

type Role = 'admin' | 'employee';
type Session = { email: string; role: Role; exp: number };

function getClient() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not configured');
  return new MongoClient(uri).connect();
}

function dbName() {
  return process.env.MONGODB_DB ?? 'appraisal_booking';
}

function sessionSecret() {
  return process.env.SESSION_SECRET ?? process.env.MONGODB_URI ?? '';
}

function sign(value: string) {
  return createHmac('sha256', sessionSecret()).update(value).digest('base64url');
}

function createSession(email: string, role: Role) {
  const payload = Buffer.from(JSON.stringify({ email, role, exp: Date.now() + 7 * 86400000 })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function readSession(req: VercelRequest): Session | null {
  const token = req.headers['x-appraisal-token'];
  if (typeof token !== 'string') return null;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;
  const expected = sign(payload);
  if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Session;
    return session.exp > Date.now() ? session : null;
  } catch {
    return null;
  }
}

function send(res: VercelResponse, status: number, body: unknown) {
  return res.status(status).json(body);
}

function id(value: string) {
  return ObjectId.isValid(value) ? new ObjectId(value) : null;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const route = String(req.query.route ?? '').replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
    const resource = route[0] ?? '';

    if (resource === 'auth' && req.method === 'POST') {
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const users = (await clientPromise).db(dbName()).collection<{ email: string; role: Role }>('users');
      const user = await users.findOne({ email });
      if (!user) {
        return send(res, 403, { error: 'This email is not authorised to access the system.' });
      }
      return send(res, 200, { user: { email: user.email, role: user.role }, token: createSession(user.email, user.role) });
    }

    const session = readSession(req);
    if (!session) return send(res, 401, { error: 'Please sign in again.' });
    if (resource === 'employees') {
      if (session.role !== 'admin') return send(res, 403, { error: 'Admin access required.' });
      const collection = (await clientPromise).db(dbName()).collection<{ email: string; role: 'employee' }>('users');
      if (req.method === 'GET') {
        const emails = await collection.find({ role: 'employee' }, { projection: { _id: 0, email: 1 } }).sort({ email: 1 }).toArray();
        return send(res, 200, emails.map((employee) => employee.email));
      }
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      if (req.method === 'POST') {
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return send(res, 400, { error: 'Enter a valid employee email.' });
        await collection.updateOne({ email }, { $set: { email, role: 'employee' } }, { upsert: true });
        return send(res, 201, { email });
      }
      if (req.method === 'DELETE') {
        const email = String(req.query.email ?? req.body?.email ?? '').trim().toLowerCase();
        await collection.deleteOne({ email });
        return send(res, 204, null);
      }
    }

    const collectionName = resource === 'slots' || resource === 'bookings' ? resource : '';
    if (!collectionName) return send(res, 404, { error: 'Not found.' });
    const collection = (await clientPromise).db(dbName()).collection(collectionName);

    if (req.method === 'GET') {
      if (resource === 'bookings' && session.role !== 'admin') return send(res, 200, []);
      const documents = await collection.find({}).sort({ date: 1, startTime: 1, createdAt: 1 }).toArray();
      return send(res, 200, documents.map(({ _id, ...document }) => ({ ...document, id: _id.toString() })));
    }
    if (session.role !== 'admin' && resource !== 'bookings') return send(res, 403, { error: 'Admin access required.' });

    if (resource === 'slots' && req.method === 'POST') {
      const slot = { date: req.body?.date, startTime: req.body?.startTime, endTime: req.body?.endTime, status: 'open', createdAt: Date.now() };
      const result = await collection.insertOne(slot);
      return send(res, 201, { ...slot, id: result.insertedId.toString() });
    }
    if (resource === 'slots' && req.method === 'DELETE') {
      const slotId = id(String(req.query.id ?? ''));
      if (!slotId) return send(res, 400, { error: 'Invalid slot id.' });
      await collection.deleteOne({ _id: slotId });
      return send(res, 204, null);
    }
    if (resource === 'slots' && req.method === 'PATCH') {
      const slotId = id(String(req.query.id ?? ''));
      if (!slotId) return send(res, 400, { error: 'Invalid slot id.' });
      await collection.updateOne({ _id: slotId }, { $set: { status: req.body?.status } });
      return send(res, 200, { ok: true });
    }
    if (resource === 'bookings' && req.method === 'POST') {
      const slotId = id(String(req.body?.slotId ?? ''));
      if (!slotId) return send(res, 400, { error: 'Invalid slot id.' });
      const database = (await clientPromise).db(dbName());
      const slot = await database.collection('slots').findOneAndUpdate({ _id: slotId, status: 'open' }, { $set: { status: 'booked' } }, { returnDocument: 'after' });
      if (!slot) return send(res, 409, { error: 'That slot was just taken.' });
      const booking = { slotId: slotId.toString(), name: String(req.body?.name ?? '').trim(), email: String(req.body?.email ?? '').trim(), note: String(req.body?.note ?? '').trim(), createdAt: Date.now(), completed: false };
      const result = await collection.insertOne(booking);
      return send(res, 201, { ...booking, id: result.insertedId.toString() });
    }
    if (resource === 'bookings' && (req.method === 'DELETE' || req.method === 'PATCH')) {
      const bookingId = id(String(req.query.id ?? ''));
      if (!bookingId) return send(res, 400, { error: 'Invalid booking id.' });
      const booking = await collection.findOne({ _id: bookingId });
      if (!booking) return send(res, 404, { error: 'Booking not found.' });
      if (req.method === 'DELETE') {
        await collection.deleteOne({ _id: bookingId });
        const reopenedSlotId = id(String(booking.slotId));
        if (reopenedSlotId) {
          await (await clientPromise).db(dbName()).collection('slots').updateOne({ _id: reopenedSlotId }, { $set: { status: 'open' } });
        }
        return send(res, 204, null);
      }
      await collection.updateOne({ _id: bookingId }, { $set: { completed: !booking.completed } });
      return send(res, 200, { ok: true });
    }
    return send(res, 405, { error: 'Method not allowed.' });
  } catch (error) {
    console.error(error);
    return send(res, 500, { error: 'Server error.' });
  }
}
