import { ObjectId } from 'mongodb';
import { getDb } from './db.js';
import { displayName, isValidPersonName, nameKey } from './names.js';
import { createSession, readSession } from './session.js';
import type { ApiRequest, ApiResponse, BookingDoc, Role, SlotDoc, UserDoc } from './types.js';

function json(status: number, body: unknown = null): ApiResponse {
  return { status, body };
}

function id(value: string) {
  return ObjectId.isValid(value) ? new ObjectId(value) : null;
}

function withId<T extends { _id: ObjectId }>(document: T) {
  const { _id, ...rest } = document;
  return { ...rest, id: _id.toString() };
}

function queryString(query: Record<string, string>, key: string) {
  return String(query[key] ?? '').trim();
}

export async function handleApi(req: ApiRequest): Promise<ApiResponse> {
  try {
    const resource = req.resource;
    const method = req.method.toUpperCase();

    if (resource === 'health' && method === 'GET') {
      return json(200, { ok: true });
    }

    if (resource === 'auth' && method === 'POST') {
      const name = displayName(String(req.body.name ?? ''));
      if (!isValidPersonName(name)) {
        return json(400, { error: 'Enter your full name to sign in.' });
      }
      const db = await getDb();
      const user = await db.collection<UserDoc>('users').findOne({ nameKey: nameKey(name) });
      if (!user) {
        return json(403, { error: 'This name is not authorised. Ask an admin to add you.' });
      }
      return json(200, {
        user: { name: user.name, role: user.role },
        token: createSession(user.name, user.nameKey, user.role),
      });
    }

    const session = readSession(req.token);
    if (!session) return json(401, { error: 'Please sign in again.' });

    if (resource === 'me' && method === 'GET') {
      return json(200, { user: { name: session.name, role: session.role } });
    }

    if (resource === 'employees') {
      if (session.role !== 'admin') return json(403, { error: 'Admin access required.' });
      const db = await getDb();
      const users = db.collection<UserDoc>('users');

      if (method === 'GET') {
        const employees = await users.find({ role: 'employee' }).sort({ name: 1 }).toArray();
        return json(200, employees.map((employee) => ({ id: employee.nameKey, name: employee.name })));
      }

      if (method === 'POST') {
        const name = displayName(String(req.body.name ?? ''));
        if (!isValidPersonName(name)) return json(400, { error: 'Enter a valid employee name.' });
        const key = nameKey(name);
        const existing = await users.findOne({ nameKey: key });
        if (existing?.role === 'admin') return json(409, { error: 'That name belongs to an administrator.' });
        await users.updateOne(
          { nameKey: key },
          { $set: { name, nameKey: key, role: 'employee' as Role }, $setOnInsert: { createdAt: Date.now() } },
          { upsert: true },
        );
        return json(201, { id: key, name });
      }

      if (method === 'DELETE') {
        const key = nameKey(queryString(req.query, 'name') || String(req.body.name ?? ''));
        if (!key) return json(400, { error: 'Employee name is required.' });
        await users.deleteOne({ nameKey: key, role: 'employee' });
        return json(204);
      }

      return json(405, { error: 'Method not allowed.' });
    }

    const db = await getDb();

    if (resource === 'slots') {
      const slots = db.collection<SlotDoc>('slots');

      if (method === 'GET') {
        const documents = await slots.find({}).sort({ date: 1, startTime: 1 }).toArray();
        return json(200, documents.map(withId));
      }

      if (session.role !== 'admin') return json(403, { error: 'Admin access required.' });

      if (method === 'POST') {
        const date = String(req.body.date ?? '');
        const startTime = String(req.body.startTime ?? '');
        const endTime = String(req.body.endTime ?? '');
        if (!date || !startTime || !endTime) return json(400, { error: 'Date and times are required.' });
        if (startTime >= endTime) return json(400, { error: 'End time must be after start time.' });
        const overlap = await slots.findOne({
          date,
          status: { $ne: 'cancelled' },
          startTime: { $lt: endTime },
          endTime: { $gt: startTime },
        });
        if (overlap) return json(409, { error: 'That time overlaps an existing slot.' });
        const slot: SlotDoc = { date, startTime, endTime, status: 'open', createdAt: Date.now() };
        const result = await slots.insertOne(slot);
        return json(201, { ...slot, id: result.insertedId.toString() });
      }

      const slotId = id(queryString(req.query, 'id'));
      if (!slotId) return json(400, { error: 'Invalid slot id.' });

      if (method === 'DELETE') {
        await slots.deleteOne({ _id: slotId });
        await db.collection('bookings').deleteMany({ slotId: slotId.toString() });
        return json(204);
      }

      if (method === 'PATCH') {
        const status = req.body.status;
        if (status !== 'open' && status !== 'booked' && status !== 'cancelled') {
          return json(400, { error: 'Invalid slot status.' });
        }
        await slots.updateOne({ _id: slotId }, { $set: { status } });
        return json(200, { ok: true });
      }

      return json(405, { error: 'Method not allowed.' });
    }

    if (resource === 'bookings') {
      const bookings = db.collection<BookingDoc>('bookings');
      const slots = db.collection<SlotDoc>('slots');

      if (method === 'GET') {
        const filter = session.role === 'admin' ? {} : { nameKey: session.nameKey };
        const documents = await bookings.find(filter).sort({ createdAt: 1 }).toArray();
        return json(200, documents.map(withId));
      }

      if (method === 'POST') {
        const slotId = id(String(req.body.slotId ?? ''));
        if (!slotId) return json(400, { error: 'Invalid slot id.' });
        const slot = await slots.findOneAndUpdate(
          { _id: slotId, status: 'open' },
          { $set: { status: 'booked' } },
          { returnDocument: 'after' },
        );
        if (!slot) return json(409, { error: 'That slot was just taken.' });
        const booking: BookingDoc = {
          slotId: slotId.toString(),
          name: session.name,
          nameKey: session.nameKey,
          note: String(req.body.note ?? '').trim(),
          createdAt: Date.now(),
          completed: false,
          cancelled: false,
          cancelReason: '',
          cancelledAt: null,
        };
        const result = await bookings.insertOne(booking);
        return json(201, { ...booking, id: result.insertedId.toString() });
      }

      const bookingId = id(queryString(req.query, 'id'));
      if (!bookingId) return json(400, { error: 'Invalid booking id.' });
      const booking = await bookings.findOne({ _id: bookingId });
      if (!booking) return json(404, { error: 'Booking not found.' });
      const ownsBooking = booking.nameKey === session.nameKey;
      if (session.role !== 'admin' && !ownsBooking) return json(403, { error: 'You can only manage your own bookings.' });

      if (method === 'DELETE') {
        if (session.role !== 'admin') return json(403, { error: 'Admin access required.' });
        await bookings.deleteOne({ _id: bookingId });
        if (!booking.cancelled) {
          const reopened = id(booking.slotId);
          if (reopened) await slots.updateOne({ _id: reopened }, { $set: { status: 'open' } });
        }
        return json(204);
      }

      if (method === 'PATCH') {
        const cancelReason = typeof req.body.cancelReason === 'string' ? req.body.cancelReason.trim() : '';
        const wantsCancel = Boolean(req.body.cancel) || cancelReason.length > 0;

        if (wantsCancel) {
          if (booking.cancelled) return json(409, { error: 'This booking is already cancelled.' });
          if (booking.completed) return json(409, { error: 'A completed booking cannot be cancelled.' });
          if (session.role === 'employee' && cancelReason.length < 3) {
            return json(400, { error: 'Please enter a reason for cancelling this slot.' });
          }
          const reason = cancelReason || 'Cancelled by admin';
          await bookings.updateOne(
            { _id: bookingId },
            { $set: { cancelled: true, cancelReason: reason, cancelledAt: Date.now(), completed: false } },
          );
          const reopened = id(booking.slotId);
          if (reopened) await slots.updateOne({ _id: reopened }, { $set: { status: 'open' } });
          return json(200, {
            ...booking,
            id: bookingId.toString(),
            cancelled: true,
            cancelReason: reason,
            cancelledAt: Date.now(),
            completed: false,
          });
        }

        if (session.role !== 'admin') return json(403, { error: 'Admin access required.' });
        if (booking.cancelled) return json(409, { error: 'A cancelled booking cannot be marked complete.' });
        await bookings.updateOne({ _id: bookingId }, { $set: { completed: !booking.completed } });
        return json(200, { ok: true });
      }

      return json(405, { error: 'Method not allowed.' });
    }

    return json(404, { error: 'Not found.' });
  } catch (error) {
    console.error(error);
    return json(500, { error: 'Server error.' });
  }
}
