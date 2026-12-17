import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { openDb, seedIfEmpty } from '../src/db.js';
import { createRepository } from '../src/repository.js';
import { addDays, todayLocal } from '../src/utils.js';

let dir, dbFile, db, repo;

before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yolchi-test-'));
  dbFile = path.join(dir, 'test.db');
  db = openDb(dbFile);
  seedIfEmpty(db);
  repo = createRepository(db);
});

after(() => {
  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

const tomorrow = () => addDays(todayLocal(), 1);
const firstTrip = (routeCode) => repo.routeTrips(routeCode, tomorrow())[0];

test("ma'lumotlar talab bo'yicha to'ldirilgan", () => {
  const routes = repo.listRoutes();
  const count = (t, c) => routes.filter((r) => r.transport === t && (!c || r.category === c)).length;
  assert.equal(count('bus', 'region'), 10);
  assert.equal(count('bus', 'district'), 10);
  assert.equal(count('bus', 'country'), 10);
  assert.equal(count('plane', 'country'), 15);
  assert.ok(count('train') >= 8);
  const busCountries = new Set(routes.filter((r) => r.transport === 'bus' && r.category === 'country').map((r) => r.to.country));
  const planeCountries = new Set(routes.filter((r) => r.transport === 'plane' && r.category === 'country').map((r) => r.to.country));
  assert.equal(busCountries.size, 10);
  assert.equal(planeCountries.size, 15);
});

test('poyezd oraliq bekatlar bo\'yicha qidiriladi va narx masofaga mos', () => {
  const results = repo.search({ transport: 'train', from: 'Samarqand', to: 'Buxoro', date: tomorrow() });
  assert.ok(results.length > 0);
  for (const t of results) {
    assert.equal(t.from.city, 'Samarqand');
    assert.equal(t.to.city, 'Buxoro');
    assert.ok(t.isSegment);
    assert.ok(t.from.time < t.to.time);
  }
});

test("yaqin joylar masofa bo'yicha tartiblanadi", () => {
  const list = repo.listStations({ near: '39.65,66.96', limit: 5 });
  assert.equal(list[0].city, 'Samarqand');
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].distanceKm <= list[i].distanceKm);
});

test('bron joyni kamaytiradi, bekor qilish qaytaradi', () => {
  const trip = firstTrip('B-R01');
  const before = trip.classes[0].availableSeats;
  const b = repo.createBooking({ tripId: trip.id, classCode: 'STD', seats: 2, passenger: { fullName: 'Ali', phone: '+998901234567' } });
  assert.equal(b.status, 'confirmed');
  assert.equal(repo.getTrip(trip.id).classes[0].availableSeats, before - 2);
  repo.cancelBooking(b.code);
  assert.equal(repo.getTrip(trip.id).classes[0].availableSeats, before);
  assert.throws(() => repo.cancelBooking(b.code), { status: 409 });
});

test("20 ta parallel so'rov — faqat 5 ta bo'sh joy: ortiqcha sotuv bo'lmaydi", async () => {
  const trip = firstTrip('A-X01');
  db.prepare("UPDATE trip_classes SET available_seats = 5 WHERE trip_id = ? AND code = 'BIZ'").run(trip.id);

  const results = await Promise.all(
    Array.from({ length: 20 }, (_, n) =>
      new Promise((resolve, reject) => {
        const w = new Worker(new URL('./book-worker.js', import.meta.url), {
          workerData: { dbFile, tripId: trip.id, classCode: 'BIZ', n },
        });
        w.once('message', resolve);
        w.once('error', reject);
      })
    )
  );

  const ok = results.filter((r) => r.ok);
  const rejected = results.filter((r) => !r.ok);
  assert.equal(ok.length, 5, `5 ta muvaffaqiyatli bo'lishi kerak edi, ${ok.length} ta bo'ldi`);
  assert.ok(rejected.every((r) => r.status === 409));
  const left = db.prepare("SELECT available_seats AS n FROM trip_classes WHERE trip_id = ? AND code = 'BIZ'").get(trip.id).n;
  assert.equal(left, 0);
  const booked = db.prepare("SELECT COUNT(*) AS n FROM bookings WHERE trip_id = ? AND class_code = 'BIZ' AND status = 'confirmed'").get(trip.id).n;
  assert.equal(booked, 5);
});
