import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { regions, districts, stations, countries } from './data/geo.js';
import { routeDefs, classPresets } from './data/routes.js';
import { addDays, addMinutes, haversineKm, roundTo, seededRandom, todayLocal, weekday } from './utils.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS regions (
  code TEXT PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS districts (
  code TEXT PRIMARY KEY, name TEXT NOT NULL, center TEXT NOT NULL,
  region_code TEXT NOT NULL REFERENCES regions(code), lat REAL NOT NULL, lng REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS stations (
  code TEXT PRIMARY KEY, name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('bus','train','airport')),
  city TEXT NOT NULL, country_code TEXT NOT NULL, country TEXT NOT NULL,
  region_code TEXT REFERENCES regions(code), district_code TEXT REFERENCES districts(code),
  lat REAL NOT NULL, lng REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS offices (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('avia','rail','bus')),
  city TEXT NOT NULL, address TEXT NOT NULL, hours TEXT NOT NULL,
  region_code TEXT NOT NULL REFERENCES regions(code), district_code TEXT REFERENCES districts(code),
  lat REAL NOT NULL, lng REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS routes (
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL,
  transport TEXT NOT NULL CHECK (transport IN ('bus','train','plane')),
  category TEXT NOT NULL, name TEXT NOT NULL, carrier TEXT NOT NULL, service TEXT,
  vehicle TEXT, departures TEXT NOT NULL, days TEXT, classes TEXT NOT NULL,
  base_price INTEGER NOT NULL, distance_km INTEGER NOT NULL, duration_min INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS route_stops (
  route_id INTEGER NOT NULL REFERENCES routes(id), seq INTEGER NOT NULL,
  station_code TEXT NOT NULL REFERENCES stations(code),
  distance_km INTEGER NOT NULL, arrive_offset INTEGER, depart_offset INTEGER,
  PRIMARY KEY (route_id, seq)
);
CREATE TABLE IF NOT EXISTS trips (
  id INTEGER PRIMARY KEY, route_id INTEGER NOT NULL REFERENCES routes(id),
  departure_at TEXT NOT NULL, arrival_at TEXT NOT NULL, vehicle TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled',
  UNIQUE (route_id, departure_at)
);
CREATE INDEX IF NOT EXISTS idx_trips_departure ON trips(departure_at);
CREATE TABLE IF NOT EXISTS trip_classes (
  id INTEGER PRIMARY KEY, trip_id INTEGER NOT NULL REFERENCES trips(id),
  code TEXT NOT NULL, name TEXT NOT NULL, price INTEGER NOT NULL,
  total_seats INTEGER NOT NULL,
  available_seats INTEGER NOT NULL CHECK (available_seats >= 0),
  UNIQUE (trip_id, code)
);
CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL,
  trip_id INTEGER NOT NULL REFERENCES trips(id), class_code TEXT NOT NULL,
  seats INTEGER NOT NULL CHECK (seats BETWEEN 1 AND 6),
  from_station TEXT NOT NULL, to_station TEXT NOT NULL,
  passenger_name TEXT NOT NULL, passenger_phone TEXT NOT NULL,
  total_price INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed','cancelled')),
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  region_code TEXT REFERENCES regions(code),
  created_at TEXT NOT NULL
);
`;

export function openDb(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA);
  // Migratsiya: bronni foydalanuvchiga bog'lash (eski bazalarda ustun yo'q)
  const cols = db.prepare('PRAGMA table_info(bookings)').all().map((c) => c.name);
  if (!cols.includes('user_id')) db.exec('ALTER TABLE bookings ADD COLUMN user_id INTEGER REFERENCES users(id)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id)');
  return db;
}

/** BEGIN IMMEDIATE: yozish qulfini darhol oladi — parallel bronlar bir-birini kutadi */
export function tx(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// ---------------------------------------------------------------- seed

const ROAD_FACTOR = { bus: 1.3, train: 1.2, plane: 1.0 };
const TRAIN_SPEED = { highspeed: 135, express: 80, regular: 60 };
const TRAIN_RATE = { highspeed: 650, express: 420, regular: 330 };

function legMinutes(def, km) {
  if (def.transport === 'plane') return Math.round(km / 780 * 60 + 35);
  if (def.transport === 'train') return Math.round(km / TRAIN_SPEED[def.service] * 60);
  const speed = def.category === 'country' ? 55 : 62;
  const border = def.category === 'country' ? 90 : 0;
  return Math.round(km / speed * 60 + 15 + border);
}

function basePrice(def, km) {
  if (def.transport === 'plane') return roundTo(300000 + km * 900);
  if (def.transport === 'train') return roundTo(Math.max(30000, km * TRAIN_RATE[def.service]));
  return roundTo(Math.max(15000, km * (def.category === 'country' ? 330 : 260)));
}

function presetFor(def) {
  if (def.transport === 'plane') return classPresets.plane;
  if (def.transport === 'train') return def.service === 'highspeed' ? classPresets.highspeed : classPresets.rail;
  return def.category === 'country' ? classPresets.busIntl : classPresets.bus;
}

function seedReference(db) {
  const insRegion = db.prepare('INSERT INTO regions VALUES (?,?,?,?,?)');
  regions.forEach((r) => insRegion.run(r.code, r.name, r.city, r.lat, r.lng));

  const insDistrict = db.prepare('INSERT INTO districts VALUES (?,?,?,?,?,?)');
  districts.forEach((d) => insDistrict.run(d.code, d.name, d.center, d.region, d.lat, d.lng));

  const insStation = db.prepare('INSERT INTO stations VALUES (?,?,?,?,?,?,?,?,?,?)');
  stations.forEach((s) =>
    insStation.run(s.code, s.name, s.type, s.city, s.country, countries[s.country].name, s.region, s.district, s.lat, s.lng)
  );

  // Kassalar: har viloyatda aviakassa, temir yo'l va avtovokzal kassalari, har tumanda aviakassa
  const insOffice = db.prepare(
    'INSERT INTO offices (name,type,city,address,hours,region_code,district_code,lat,lng) VALUES (?,?,?,?,?,?,?,?,?)'
  );
  for (const r of regions) {
    insOffice.run(`${r.city} markaziy aviakassasi`, 'avia', r.city, 'Shahar markazi', '09:00–19:00', r.code, null, r.lat + 0.004, r.lng - 0.003);
    const airport = stations.find((s) => s.type === 'airport' && s.region === r.code);
    if (airport) {
      insOffice.run(`${airport.city} aeroporti aviakassasi`, 'avia', airport.city, 'Aeroport terminali, 1-qavat', '24/7', r.code, null, airport.lat + 0.001, airport.lng + 0.001);
    }
    for (const t of stations.filter((s) => s.type === 'train' && s.region === r.code)) {
      insOffice.run(`${t.name} kassasi`, 'rail', t.city, 'Vokzal binosi, kassalar zali', '00:00–24:00', r.code, null, t.lat + 0.0008, t.lng - 0.0008);
    }
    for (const b of stations.filter((s) => s.type === 'bus' && s.region === r.code && !s.district)) {
      insOffice.run(`${b.name} kassasi`, 'bus', b.city, 'Avtovokzal binosi', '05:00–23:00', r.code, null, b.lat - 0.0008, b.lng + 0.0008);
    }
  }
  for (const d of districts) {
    insOffice.run(`${d.center} aviakassasi`, 'avia', d.center, `${d.name} markazi`, '09:00–18:00', d.region, d.code, d.lat - 0.002, d.lng + 0.001);
  }
}

function seedRoutes(db) {
  const byCode = Object.fromEntries(stations.map((s) => [s.code, s]));
  const insRoute = db.prepare(`INSERT INTO routes
    (code,transport,category,name,carrier,service,vehicle,departures,days,classes,base_price,distance_km,duration_min)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const insStop = db.prepare('INSERT INTO route_stops VALUES (?,?,?,?,?,?)');

  for (const def of routeDefs) {
    const st = def.stops.map((c) => {
      if (!byCode[c]) throw new Error(`Noma'lum bekat: ${c} (${def.code})`);
      return byCode[c];
    });
    const dwell = def.transport === 'train' ? (def.service === 'highspeed' ? 5 : 12) : 0;
    let km = 0;
    let depart = 0;
    const stops = st.map((s, i) => {
      if (i === 0) return { s, km: 0, arrive: null, depart: 0 };
      const legKm = haversineKm(st[i - 1].lat, st[i - 1].lng, s.lat, s.lng) * ROAD_FACTOR[def.transport];
      km += legKm;
      const arrive = depart + legMinutes(def, legKm);
      depart = i === st.length - 1 ? null : arrive + dwell;
      return { s, km: Math.round(km), arrive, depart };
    });
    const last = stops.at(-1);
    const name = def.name ?? `${st[0].city} — ${last.s.city}`;
    const vehicle = def.flightNo ?? def.name?.match(/\d+/)?.[0] ?? null;

    const { lastInsertRowid: routeId } = insRoute.run(
      def.code, def.transport, def.category, name, def.carrier, def.service ?? null, vehicle,
      JSON.stringify(def.departures), def.days ? JSON.stringify(def.days) : null,
      JSON.stringify(presetFor(def)), basePrice(def, last.km), last.km, last.arrive
    );
    stops.forEach((x, i) => insStop.run(routeId, i, x.s.code, x.km, x.arrive, x.depart));
  }
}

const PLATE_LETTERS = 'ABDEHKMNOPSTUXYZ';

/** Bugundan boshlab `days` kun uchun reyslarni yaratadi (mavjudlariga tegmaydi) */
export function ensureTrips(db, days = 30) {
  const routes = db.prepare('SELECT * FROM routes').all();
  const insTrip = db.prepare('INSERT OR IGNORE INTO trips (route_id,departure_at,arrival_at,vehicle) VALUES (?,?,?,?)');
  const insClass = db.prepare(
    'INSERT INTO trip_classes (trip_id,code,name,price,total_seats,available_seats) VALUES (?,?,?,?,?,?)'
  );
  const today = todayLocal();
  let created = 0;

  tx(db, () => {
    for (const r of routes) {
      const deps = JSON.parse(r.departures);
      const mask = r.days ? JSON.parse(r.days) : null;
      const classes = JSON.parse(r.classes);
      for (let d = 0; d < days; d++) {
        const date = addDays(today, d);
        if (mask && !mask.includes(weekday(date))) continue;
        for (const time of deps) {
          const dep = `${date} ${time}`;
          const rnd = seededRandom(`${r.code}|${dep}`);
          const vehicle =
            r.transport === 'bus'
              ? `${String(10 + Math.floor(rnd() * 80))} ${PLATE_LETTERS[Math.floor(rnd() * 16)]} ${100 + Math.floor(rnd() * 900)} ${PLATE_LETTERS[Math.floor(rnd() * 16)]}${PLATE_LETTERS[Math.floor(rnd() * 16)]}`
              : r.vehicle;
          const res = insTrip.run(r.id, dep, addMinutes(dep, r.duration_min), vehicle);
          if (!res.changes) continue;
          created++;
          const weekend = [0, 5, 6].includes(weekday(date)) ? 0.08 : 0;
          const demand = d < 2 ? 0.4 : d < 7 ? 0.2 : 0.05;
          for (const c of classes) {
            const sold = Math.min(0.97, rnd() * 0.45 + demand);
            const available = c.seats - Math.round(c.seats * sold);
            const price = roundTo(r.base_price * c.mult * (1 + (rnd() - 0.5) * 0.08 + weekend));
            insClass.run(res.lastInsertRowid, c.code, c.name, price, c.seats, available);
          }
        }
      }
    }
  });
  return created;
}

export function seedIfEmpty(db) {
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM regions').get();
  if (n === 0) {
    tx(db, () => {
      seedReference(db);
      seedRoutes(db);
    });
  }
  return ensureTrips(db);
}
