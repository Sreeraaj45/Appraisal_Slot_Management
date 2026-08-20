import { ObjectId } from 'mongodb';
import { getDb } from './db.js';
import {
  displayEmployeeId,
  displayName,
  employeeIdKey,
  isValidEmployeeId,
  isValidPersonName,
  nameKey,
} from './names.js';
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

function publicUser(user: Pick<UserDoc, 'name' | 'role' | 'employeeId'>) {
  return {
    name: user.name,
    role: user.role,
    ...(user.employeeId ? { employeeId: user.employeeId } : {}),
  };
}

export async function handleApi(req: ApiRequest): Promise<ApiResponse> {
  try {
    const resource = req.resource;
    const method = req.method.toUpperCase();

    if (resource === 'health' && method === 'GET') {
      return json(200, { ok: true });
    }

    if (resource === 'auth' && method === 'POST') {
      const identifier = displayName(String(req.body.name ?? req.body.employeeId ?? ''));
      if (!identifier) {
        return json(400, { error: 'Enter your full name or employee ID to sign in.' });
      }
      const db = await getDb();
      const users = db.collection<UserDoc>('users');
      const user =
        (isValidPersonName(identifier)
          ? await users.findOne({ nameKey: nameKey(identifier) })
          : null) ??
        (isValidEmployeeId(identifier)
          ? await users.findOne({ employeeIdKey: employeeIdKey(identifier) })
          : null);
      if (!user && !isValidPersonName(identifier) && !isValidEmployeeId(identifier)) {
        return json(400, { error: 'Enter your full name or employee ID to sign in.' });
      }
      if (!user) {
        return json(403, { error: 'This name or employee ID is not authorised. Ask an admin to add you.' });
      }
      return json(200, {
        user: publicUser(user),
        token: createSession(user.name, user.nameKey, user.role, user.employeeId ?? ''),
      });
    }

    const session = readSession(req.token);
    if (!session) return json(401, { error: 'Please sign in again.' });

    if (resource === 'me' && method === 'GET') {
      return json(200, {
        user: publicUser({
          name: session.name,
          role: session.role,
          employeeId: session.employeeId,
        }),
      });
    }

    if (resource === 'employees') {
      if (session.role !== 'admin') return json(403, { error: 'Admin access required.' });
      const db = await getDb();
      const users = db.collection<UserDoc>('users');

      if (method === 'GET') {
        const employees = await users.find({ role: 'employee' }).sort({ name: 1 }).toArray();
        return json(200, employees.map((employee) => ({
          id: employee.nameKey,
          name: employee.name,
          employeeId: employee.employeeId ?? '',
        })));
      }

      if (method === 'POST') {
        const rawList = Array.isArray(req.body.employees)
          ? req.body.employees
          : [{ name: req.body.name, employeeId: req.body.employeeId }];

        type RowResult =
          | { ok: true; employee: { id: string; name: string; employeeId: string } }
          | { ok: false; index: number; name: string; employeeId: string; error: string };

        const created: { id: string; name: string; employeeId: string }[] = [];
        const failures: { index: number; name: string; employeeId: string; error: string }[] = [];
        const seenNames = new Set<string>();
        const seenIds = new Set<string>();

        for (let index = 0; index < rawList.length; index += 1) {
          const row = (rawList[index] ?? {}) as Record<string, unknown>;
          const name = displayName(String(row.name ?? ''));
          const employeeId = displayEmployeeId(String(row.employeeId ?? ''));
          if (!name && !employeeId) continue;

          const fail = (error: string): RowResult => ({ ok: false, index, name, employeeId, error });

          let result: RowResult;
          if (!isValidPersonName(name)) {
            result = fail('Enter a valid employee name.');
          } else if (!isValidEmployeeId(employeeId)) {
            result = fail('Enter a valid employee ID (letters, numbers, - or _).');
          } else {
            const key = nameKey(name);
            const idKey = employeeIdKey(employeeId);
            if (seenNames.has(key)) {
              result = fail('Duplicate name in this list.');
            } else if (seenIds.has(idKey)) {
              result = fail('Duplicate employee ID in this list.');
            } else {
              const existingByName = await users.findOne({ nameKey: key });
              if (existingByName?.role === 'admin') {
                result = fail('That name belongs to an administrator.');
              } else if (existingByName?.role === 'employee') {
                result = fail('This person is already in the list.');
              } else {
                const existingById = await users.findOne({ employeeIdKey: idKey });
                if (existingById) {
                  result = fail('That employee ID is already in use.');
                } else {
                  await users.updateOne(
                    { nameKey: key },
                    {
                      $set: {
                        name,
                        nameKey: key,
                        employeeId,
                        employeeIdKey: idKey,
                        role: 'employee' as Role,
                      },
                      $setOnInsert: { createdAt: Date.now() },
                    },
                    { upsert: true },
                  );
                  seenNames.add(key);
                  seenIds.add(idKey);
                  result = { ok: true, employee: { id: key, name, employeeId } };
                }
              }
            }
          }

          if (result.ok) created.push(result.employee);
          else failures.push({ index: result.index, name: result.name, employeeId: result.employeeId, error: result.error });
        }

        if (!created.length && !failures.length) {
          return json(400, { error: 'Add at least one employee with a name and ID.' });
        }

        if (rawList.length === 1 && !Array.isArray(req.body.employees)) {
          if (failures[0]) return json(409, { error: failures[0].error });
          return json(201, created[0]);
        }

        return json(created.length ? 201 : 200, { created, failures });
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
          ...(session.employeeId ? { employeeId: session.employeeId } : {}),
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
