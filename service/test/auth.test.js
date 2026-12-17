import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDb, seedIfEmpty } from '../src/db.js';
import { createRepository } from '../src/repository.js';
import { createToken, hashPassword, verifyPassword, verifyToken } from '../src/auth.js';
import { addDays, todayLocal } from '../src/utils.js';

let dir, db, repo;

before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yolchi-auth-'));
  db = openDb(path.join(dir, 'test.db'));
  seedIfEmpty(db);
  repo = createRepository(db);
});

after(() => {
  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('parol xeshlanadi va faqat to\'g\'ri parol mos keladi', () => {
  const stored = hashPassword('maxfiy-parol-1');
  assert.ok(!stored.includes('maxfiy'));
  assert.notEqual(stored, hashPassword('maxfiy-parol-1'), 'har safar yangi tuz');
  assert.equal(verifyPassword('maxfiy-parol-1', stored), true);
  assert.equal(verifyPassword('maxfiy-parol-2', stored), false);
});

test("token imzosi buzilsa yoki muddati o'tsa rad etiladi", () => {
  const token = createToken({ sub: 7 }, 'sir');
  assert.equal(verifyToken(token, 'sir').sub, 7);
  assert.throws(() => verifyToken(token, 'boshqa-sir'), { status: 401 });
  const [h, , s] = token.split('.');
  const forged = Buffer.from(JSON.stringify({ sub: 1, exp: 9999999999 })).toString('base64url');
  assert.throws(() => verifyToken(`${h}.${forged}.${s}`, 'sir'), { status: 401 });
  assert.throws(() => verifyToken(createToken({ sub: 7 }, 'sir', -10), 'sir'), { status: 401 });
});

test("ro'yxatdan o'tish, hudud tanlash va shaxsiy bronlar", () => {
  const user = repo.createUser({ fullName: 'Test Foydalanuvchi', phone: '+998901112233', passwordHash: hashPassword('12345678') });
  assert.equal(user.region, null);
  assert.throws(
    () => repo.createUser({ fullName: 'Boshqa', phone: '+998901112233', passwordHash: hashPassword('12345678') }),
    { status: 409 }
  );

  const withRegion = repo.setUserRegion(user.id, 'SAM');
  assert.equal(withRegion.region.code, 'SAM');
  assert.equal(withRegion.region.city, 'Samarqand');
  assert.throws(() => repo.setUserRegion(user.id, 'XXX'), { status: 404 });

  const trip = repo.routeTrips('B-R01', addDays(todayLocal(), 1))[0];
  const cls = trip.classes[0].code;
  const passenger = { fullName: 'Test Foydalanuvchi', phone: '+998901112233' };
  repo.createBooking({ tripId: trip.id, classCode: cls, seats: 1, passenger, userId: user.id });
  repo.createBooking({ tripId: trip.id, classCode: cls, seats: 1, passenger }); // mehmon bron
  const mine = repo.userBookings(user.id);
  assert.equal(mine.length, 1);
  assert.equal(mine[0].trip.id, trip.id);
});
