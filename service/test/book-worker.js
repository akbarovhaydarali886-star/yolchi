// Alohida thread: o'z DB ulanishini ochib, bitta o'rinni bron qilishga urinadi.
import { workerData, parentPort } from 'node:worker_threads';
import { openDb } from '../src/db.js';
import { createRepository } from '../src/repository.js';

const { dbFile, tripId, classCode, n } = workerData;
const repo = createRepository(openDb(dbFile));
try {
  const booking = repo.createBooking({
    tripId,
    classCode,
    seats: 1,
    passenger: { fullName: `Yo'lovchi ${n}`, phone: '+998901112233' },
  });
  parentPort.postMessage({ ok: true, code: booking.code });
} catch (err) {
  parentPort.postMessage({ ok: false, status: err.status, message: err.message });
}
