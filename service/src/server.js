import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, seedIfEmpty, ensureTrips } from './db.js';
import { createRepository } from './repository.js';
import { HttpError, isDate, todayLocal } from './utils.js';
import { createToken, hashPassword, verifyPassword, verifyToken } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 4000);
// Lokalda faqat 127.0.0.1; Render kabi hostingda HOST=0.0.0.0 beriladi
const HOST = process.env.HOST ?? '127.0.0.1';
const INTERNAL_KEY = process.env.INTERNAL_KEY ?? 'dev-internal-key';
const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-jwt-secret-change-me';
const DB_FILE = process.env.DB_FILE ?? path.join(__dirname, '..', 'data', 'yolchi.db');

// Production'da ochiq repodagi dev kalitlar bilan ishga tushmaymiz
if (process.env.NODE_ENV === 'production' && (!process.env.INTERNAL_KEY || !process.env.JWT_SECRET)) {
  console.error('[node] production: INTERNAL_KEY va JWT_SECRET env o\'zgaruvchilari berilishi shart');
  process.exit(1);
}

const db = openDb(DB_FILE);
const created = seedIfEmpty(db);
console.log(`[db] ${DB_FILE} tayyor, yangi reyslar: ${created}`);
const repo = createRepository(db);

// Har 6 soatda keyingi 30 kunlik reyslarni to'ldirib turamiz
setInterval(() => ensureTrips(db), 6 * 3600 * 1000).unref();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

// So'rovlar jurnali (gateway yuborgan X-Request-ID bilan)
app.use((req, res, next) => {
  const start = performance.now();
  res.on('finish', () => {
    const ms = (performance.now() - start).toFixed(1);
    console.log(`[node] ${req.headers['x-request-id'] ?? '-'} ${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`);
  });
  next();
});

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'node-core', time: new Date().toISOString() }));

// Bu servis ichki: faqat Python gateway kalit bilan murojaat qila oladi
app.use((req, _res, next) => {
  if (req.headers['x-internal-key'] !== INTERNAL_KEY) {
    return next(new HttpError(401, "Ichki servisga to'g'ridan-to'g'ri murojaat taqiqlangan"));
  }
  next();
});

// Authorization: Bearer <token> — bo'lsa foydalanuvchini aniqlaymiz
app.use((req, _res, next) => {
  const h = req.headers.authorization;
  if (h?.startsWith('Bearer ')) req.userId = verifyToken(h.slice(7), JWT_SECRET).sub;
  next();
});
const requireUser = (req) => {
  if (!req.userId) throw new HttpError(401, 'Avval tizimga kiring');
  return req.userId;
};

const TRANSPORTS = ['bus', 'train', 'plane'];
const oneOf = (value, allowed, name) => {
  if (value != null && !allowed.includes(value)) throw new HttpError(400, `${name} qiymati noto'g'ri: ${value}`);
  return value ?? undefined;
};
const dateParam = (value) => {
  const d = value ?? todayLocal();
  if (!isDate(d)) throw new HttpError(400, "Sana YYYY-MM-DD ko'rinishida bo'lishi kerak");
  return d;
};

// ---------------------------------------------------------------- auth
const PHONE = /^\+998\d{9}$/;
const session = (user) => ({ token: createToken({ sub: user.id }, JWT_SECRET), user });

app.post('/auth/register', (req, res) => {
  const { fullName, phone, password } = req.body ?? {};
  if (typeof fullName !== 'string' || fullName.trim().length < 3) throw new HttpError(400, "Ism kamida 3 ta belgidan iborat bo'lsin");
  if (!PHONE.test(phone ?? '')) throw new HttpError(400, 'Telefon raqami +998XXXXXXXXX ko\'rinishida bo\'lsin');
  if (typeof password !== 'string' || password.length < 8 || password.length > 72) throw new HttpError(400, "Parol 8–72 belgidan iborat bo'lsin");
  const user = repo.createUser({ fullName: fullName.trim(), phone, passwordHash: hashPassword(password) });
  res.status(201).json(session(user));
});

app.post('/auth/login', (req, res) => {
  const { phone, password } = req.body ?? {};
  const row = PHONE.test(phone ?? '') ? repo.findUserByPhone(phone) : null;
  // Raqam yo'q bo'lsa ham bir xil javob: qaysi raqam ro'yxatdan o'tganini oshkor qilmaymiz
  if (!row || typeof password !== 'string' || !verifyPassword(password, row.password_hash)) {
    throw new HttpError(401, "Telefon raqami yoki parol noto'g'ri");
  }
  res.json(session(repo.getUser(row.id)));
});

app.get('/auth/me', (req, res) => res.json(repo.getUser(requireUser(req))));
app.put('/auth/me/region', (req, res) => {
  const code = String(req.body?.regionCode ?? '').toUpperCase();
  res.json(repo.setUserRegion(requireUser(req), code));
});
app.get('/me/bookings', (req, res) => res.json(repo.userBookings(requireUser(req))));

app.get('/stats', (_req, res) => res.json(repo.stats()));
app.get('/regions', (_req, res) => res.json(repo.listRegions()));
app.get('/regions/:code', (req, res) => res.json(repo.getRegion(req.params.code.toUpperCase())));

app.get('/stations', (req, res) => {
  const { type, region, district, scope, near, limit } = req.query;
  res.json(repo.listStations({
    type: oneOf(type, ['bus', 'train', 'airport'], 'type'),
    scope: oneOf(scope, ['local', 'foreign'], 'scope'),
    region, district, near, limit,
  }));
});

app.get('/offices', (req, res) => {
  const { type, region, district, near, limit } = req.query;
  res.json(repo.listOffices({ type: oneOf(type, ['avia', 'rail', 'bus'], 'type'), region, district, near, limit }));
});

app.get('/cities', (req, res) => res.json(repo.listCities(oneOf(req.query.transport, TRANSPORTS, 'transport'))));

app.get('/routes', (req, res) => {
  res.json(repo.listRoutes({ transport: oneOf(req.query.transport, TRANSPORTS, 'transport'), category: req.query.category }));
});
app.get('/routes/:code', (req, res) => res.json(repo.getRoute(req.params.code.toUpperCase())));
app.get('/routes/:code/trips', (req, res) => {
  res.json(repo.routeTrips(req.params.code.toUpperCase(), dateParam(req.query.date)));
});

app.get('/search', (req, res) => {
  const { from, to } = req.query;
  if (!from || !to) throw new HttpError(400, "Qayerdan va qayerga ko'rsatilishi shart");
  res.json(repo.search({ transport: oneOf(req.query.transport, TRANSPORTS, 'transport'), from, to, date: dateParam(req.query.date) }));
});

app.get('/departures', (req, res) => {
  res.json(repo.departures({ limit: Math.min(Number(req.query.limit) || 12, 50), transport: oneOf(req.query.transport, TRANSPORTS, 'transport') }));
});

app.get('/trips/:id', (req, res) => res.json(repo.getTrip(req.params.id, req.query.fromSeq, req.query.toSeq)));

app.post('/bookings', (req, res) => {
  const { tripId, classCode, seats, fromSeq, toSeq, passenger } = req.body ?? {};
  if (!Number.isInteger(tripId) || typeof classCode !== 'string') throw new HttpError(400, 'tripId va classCode majburiy');
  if (!Number.isInteger(seats) || seats < 1 || seats > 6) throw new HttpError(400, "O'rinlar soni 1 dan 6 gacha bo'lishi kerak");
  if (!passenger?.fullName || !/^\+998\d{9}$/.test(passenger?.phone ?? '')) throw new HttpError(400, "Yo'lovchi ma'lumotlari noto'g'ri");
  res.status(201).json(repo.createBooking({ tripId, classCode, seats, fromSeq, toSeq, passenger, userId: req.userId ?? null }));
});
app.get('/bookings/:code', (req, res) => res.json(repo.getBooking(req.params.code)));
app.post('/bookings/:code/cancel', (req, res) => res.json(repo.cancelBooking(req.params.code)));

app.use((_req, _res, next) => next(new HttpError(404, 'Endpoint topilmadi')));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status = err.status ?? 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: { message: status >= 500 ? 'Ichki xatolik' : err.message, details: err.details } });
});

app.listen(PORT, HOST, () => console.log(`[node] core servis http://${HOST}:${PORT} da ishlayapti`));
