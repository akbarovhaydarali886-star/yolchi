import crypto from 'node:crypto';
import { countries } from './data/geo.js';
import { tx } from './db.js';
import { addDays, addMinutes, diffMinutes, haversineKm, HttpError, nowLocal, roundTo, todayLocal } from './utils.js';

export function createRepository(db) {
  // ---- Statik ma'lumotlar keshi (yo'nalishlar seed'dan keyin o'zgarmaydi) ----
  const stationRows = db.prepare('SELECT * FROM stations').all();
  const stationMap = new Map(stationRows.map((s) => [s.code, s]));
  const routeRows = db.prepare('SELECT * FROM routes ORDER BY id').all();
  const stopRows = db.prepare('SELECT * FROM route_stops ORDER BY route_id, seq').all();
  const routes = new Map();
  for (const r of routeRows) {
    routes.set(r.id, {
      ...r,
      departures: JSON.parse(r.departures),
      days: r.days ? JSON.parse(r.days) : null,
      classes: JSON.parse(r.classes),
      stops: stopRows.filter((s) => s.route_id === r.id).map((s) => ({ ...s, station: stationMap.get(s.station_code) })),
    });
  }
  const routeByCode = new Map([...routes.values()].map((r) => [r.code, r]));

  const stationView = (s, origin) => ({
    code: s.code,
    name: s.name,
    type: s.type,
    city: s.city,
    countryCode: s.country_code,
    country: s.country,
    flag: countries[s.country_code]?.flag,
    region: s.region_code,
    district: s.district_code,
    lat: s.lat,
    lng: s.lng,
    ...(origin ? { distanceKm: Math.round(haversineKm(origin[0], origin[1], s.lat, s.lng) * 10) / 10 } : {}),
  });

  const stopView = (st) => ({
    seq: st.seq,
    station: stationView(st.station),
    distanceKm: st.distance_km,
    arriveOffset: st.arrive_offset,
    departOffset: st.depart_offset,
  });

  const routeSummary = (r) => {
    const first = r.stops[0].station;
    const last = r.stops.at(-1).station;
    return {
      code: r.code,
      transport: r.transport,
      category: r.category,
      name: r.name,
      carrier: r.carrier,
      service: r.service,
      vehicle: r.vehicle,
      from: { code: first.code, city: first.city, name: first.name, country: first.country, countryCode: first.country_code },
      to: { code: last.code, city: last.city, name: last.name, country: last.country, countryCode: last.country_code },
      stopsCount: r.stops.length,
      departures: r.departures,
      days: r.days,
      distanceKm: r.distance_km,
      durationMin: r.duration_min,
      priceFrom: r.base_price,
    };
  };

  const getRouteOr404 = (code) => {
    const r = routeByCode.get(code);
    if (!r) throw new HttpError(404, `Yo'nalish topilmadi: ${code}`);
    return r;
  };

  const classesStmt = db.prepare(
    'SELECT code, name, price, total_seats, available_seats FROM trip_classes WHERE trip_id = ? ORDER BY price'
  );

  /** Reysni (yoki uning bir qismini — poyezd segmentini) ko'rinishga aylantiradi */
  function tripView(trip, route, fromSeq = 0, toSeq = route.stops.length - 1) {
    const a = route.stops[fromSeq];
    const b = route.stops[toSeq];
    const ratio = route.distance_km ? (b.distance_km - a.distance_km) / route.distance_km : 1;
    const departAt = addMinutes(trip.departure_at, a.depart_offset);
    const arriveAt = addMinutes(trip.departure_at, b.arrive_offset);
    const classes = classesStmt.all(trip.id).map((c) => ({
      code: c.code,
      name: c.name,
      price: ratio === 1 ? c.price : Math.max(20000, roundTo(c.price * ratio)),
      totalSeats: c.total_seats,
      availableSeats: c.available_seats,
    }));
    return {
      id: trip.id,
      status: trip.status,
      route: { code: route.code, name: route.name, transport: route.transport, category: route.category, carrier: route.carrier, service: route.service },
      vehicle: trip.vehicle,
      from: { ...stationView(a.station), seq: a.seq, time: departAt },
      to: { ...stationView(b.station), seq: b.seq, time: arriveAt },
      durationMin: diffMinutes(departAt, arriveAt),
      distanceKm: b.distance_km - a.distance_km,
      isSegment: fromSeq !== 0 || toSeq !== route.stops.length - 1,
      stops: route.stops.slice(fromSeq, toSeq + 1).map((s) => ({
        station: s.station.name,
        city: s.station.city,
        arrive: s.arrive_offset == null ? null : addMinutes(trip.departure_at, s.arrive_offset),
        depart: s.depart_offset == null ? null : addMinutes(trip.departure_at, s.depart_offset),
      })),
      classes,
      seatsLeft: classes.reduce((n, c) => n + c.availableSeats, 0),
      minPrice: Math.min(...classes.map((c) => c.price)),
    };
  }

  const parseNear = (near) => {
    if (!near) return null;
    const [lat, lng] = String(near).split(',').map(Number);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      throw new HttpError(400, "near parametri 'lat,lng' ko'rinishida bo'lishi kerak");
    }
    return [lat, lng];
  };

  return {
    // ------------------------------------------------------------ hududlar
    listRegions() {
      const rows = db.prepare(`
        SELECT r.*,
          (SELECT COUNT(*) FROM districts d WHERE d.region_code = r.code) AS districts,
          (SELECT COUNT(*) FROM stations s WHERE s.region_code = r.code AND s.type = 'airport') AS airports,
          (SELECT COUNT(*) FROM stations s WHERE s.region_code = r.code AND s.type = 'train') AS train_stations,
          (SELECT COUNT(*) FROM stations s WHERE s.region_code = r.code AND s.type = 'bus') AS bus_stations,
          (SELECT COUNT(*) FROM offices o WHERE o.region_code = r.code) AS offices
        FROM regions r ORDER BY r.rowid`).all();
      return rows.map((r) => ({
        code: r.code, name: r.name, city: r.city, lat: r.lat, lng: r.lng,
        counts: { districts: r.districts, airports: r.airports, trainStations: r.train_stations, busStations: r.bus_stations, offices: r.offices },
      }));
    },

    getRegion(code) {
      const r = db.prepare('SELECT * FROM regions WHERE code = ?').get(code);
      if (!r) throw new HttpError(404, `Hudud topilmadi: ${code}`);
      return {
        ...r,
        districts: db.prepare('SELECT code, name, center, lat, lng FROM districts WHERE region_code = ? ORDER BY name').all(code),
        stations: stationRows.filter((s) => s.region_code === code).map((s) => stationView(s)),
        offices: this.listOffices({ region: code }),
      };
    },

    // ------------------------------------------------------------ joylar
    listStations({ type, region, district, scope, near, limit } = {}) {
      const origin = parseNear(near);
      let list = stationRows.filter(
        (s) =>
          (!type || s.type === type) &&
          (!region || s.region_code === region) &&
          (!district || s.district_code === district) &&
          (!scope || (scope === 'local' ? s.country_code === 'UZ' : s.country_code !== 'UZ'))
      ).map((s) => stationView(s, origin));
      if (origin) list.sort((a, b) => a.distanceKm - b.distanceKm);
      return limit ? list.slice(0, Number(limit)) : list;
    },

    listOffices({ type, region, district, near, limit } = {}) {
      const origin = parseNear(near);
      const where = [];
      const params = [];
      if (type) { where.push('type = ?'); params.push(type); }
      if (region) { where.push('region_code = ?'); params.push(region); }
      if (district) { where.push('district_code = ?'); params.push(district); }
      const rows = db.prepare(`SELECT * FROM offices ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id`).all(...params);
      let list = rows.map((o) => ({
        id: o.id, name: o.name, type: o.type, city: o.city, address: o.address, hours: o.hours,
        region: o.region_code, district: o.district_code, lat: o.lat, lng: o.lng,
        ...(origin ? { distanceKm: Math.round(haversineKm(origin[0], origin[1], o.lat, o.lng) * 10) / 10 } : {}),
      }));
      if (origin) list.sort((a, b) => a.distanceKm - b.distanceKm);
      return limit ? list.slice(0, Number(limit)) : list;
    },

    listCities(transport) {
      const seen = new Map();
      for (const r of routes.values()) {
        if (transport && r.transport !== transport) continue;
        for (const st of r.stops) {
          const s = st.station;
          if (!seen.has(s.city)) {
            seen.set(s.city, { city: s.city, country: s.country, countryCode: s.country_code, flag: countries[s.country_code]?.flag });
          }
        }
      }
      return [...seen.values()].sort((a, b) =>
        (a.countryCode !== 'UZ') - (b.countryCode !== 'UZ') || a.city.localeCompare(b.city, 'uz')
      );
    },

    // ------------------------------------------------------------ yo'nalishlar
    listRoutes({ transport, category } = {}) {
      return [...routes.values()]
        .filter((r) => (!transport || r.transport === transport) && (!category || r.category === category))
        .map(routeSummary);
    },

    getRoute(code) {
      const r = getRouteOr404(code);
      return { ...routeSummary(r), classes: r.classes.map(({ code, name, mult }) => ({ code, name, priceFrom: roundTo(r.base_price * mult) })), stops: r.stops.map(stopView) };
    },

    routeTrips(code, date) {
      const r = getRouteOr404(code);
      const now = nowLocal();
      const trips = db.prepare(
        `SELECT * FROM trips WHERE route_id = ? AND departure_at >= ? AND departure_at < ? AND departure_at > ? ORDER BY departure_at`
      ).all(r.id, date, addDays(date, 1), now);
      return trips.map((t) => tripView(t, r));
    },

    /** Shahar nomi bo'yicha qidiruv. Poyezdlarda oraliq bekatlar ham hisoblanadi. */
    search({ transport, from, to, date }) {
      const norm = (s) => String(s).trim().toLocaleLowerCase('uz').replace(/[ʻʼ'`‘’]/g, "'");
      const f = norm(from);
      const t = norm(to);
      const now = nowLocal();
      const results = [];
      const tripStmt = db.prepare(
        'SELECT * FROM trips WHERE route_id = ? AND departure_at >= ? AND departure_at < ? ORDER BY departure_at'
      );
      for (const r of routes.values()) {
        if (transport && r.transport !== transport) continue;
        const i = r.stops.findIndex((s) => norm(s.station.city) === f);
        const j = r.stops.findIndex((s, k) => k > i && norm(s.station.city) === t);
        if (i < 0 || j < 0) continue;
        // Segment boshidagi jo'nash sanasi kerakli sanaga to'g'ri kelishi uchun bir kun oldingi reyslarni ham tekshiramiz
        for (const trip of tripStmt.all(r.id, addDays(date, -1), addDays(date, 1))) {
          const departAt = addMinutes(trip.departure_at, r.stops[i].depart_offset);
          if (departAt.slice(0, 10) !== date || departAt <= now) continue;
          results.push(tripView(trip, r, i, j));
        }
      }
      return results.sort((a, b) => a.from.time.localeCompare(b.from.time));
    },

    departures({ limit = 12, transport } = {}) {
      const now = nowLocal();
      const rows = db.prepare(
        `SELECT t.* FROM trips t JOIN routes r ON r.id = t.route_id
         WHERE t.departure_at > ? AND t.departure_at < ? ${transport ? 'AND r.transport = ?' : ''}
         ORDER BY t.departure_at LIMIT ?`
      ).all(...[now, addDays(now.slice(0, 10), 2), ...(transport ? [transport] : []), Number(limit)]);
      return rows.map((t) => {
        const v = tripView(t, routes.get(t.route_id));
        return {
          id: v.id, time: v.from.time, transport: v.route.transport, routeCode: v.route.code,
          from: v.from.city, to: v.to.city, toCountry: v.to.country, toCountryCode: v.to.countryCode, vehicle: v.vehicle,
          seatsLeft: v.seatsLeft, minPrice: v.minPrice,
          status: v.seatsLeft === 0 ? 'soldout' : v.seatsLeft < 10 ? 'few' : 'open',
        };
      });
    },

    getTrip(id, fromSeq, toSeq) {
      const trip = db.prepare('SELECT * FROM trips WHERE id = ?').get(Number(id));
      if (!trip) throw new HttpError(404, `Reys topilmadi: ${id}`);
      const r = routes.get(trip.route_id);
      const a = fromSeq == null ? 0 : Number(fromSeq);
      const b = toSeq == null ? r.stops.length - 1 : Number(toSeq);
      if (!(a >= 0 && b < r.stops.length && a < b)) throw new HttpError(400, "Bekatlar tartibi noto'g'ri");
      return tripView(trip, r, a, b);
    },

    // ------------------------------------------------------------ bron qilish
    createBooking({ tripId, classCode, seats, fromSeq, toSeq, passenger, userId = null }) {
      return tx(db, () => {
        const trip = db.prepare('SELECT * FROM trips WHERE id = ?').get(Number(tripId));
        if (!trip) throw new HttpError(404, `Reys topilmadi: ${tripId}`);
        if (trip.status !== 'scheduled') throw new HttpError(409, 'Bu reys bekor qilingan');
        const r = routes.get(trip.route_id);
        const a = fromSeq ?? 0;
        const b = toSeq ?? r.stops.length - 1;
        if (!(a >= 0 && b < r.stops.length && a < b)) throw new HttpError(400, "Bekatlar tartibi noto'g'ri");

        const view = tripView(trip, r, a, b);
        if (view.from.time <= nowLocal()) throw new HttpError(409, "Reys jo'nab ketgan, boshqa vaqtni tanlang");
        const cls = view.classes.find((c) => c.code === classCode);
        if (!cls) throw new HttpError(404, `Bunday klass yo'q: ${classCode}`);

        // Atomar kamaytirish: joy yetarli bo'lsagina yangilanadi. Ikki parallel so'rovdan faqat biri o'tadi.
        const upd = db.prepare(
          'UPDATE trip_classes SET available_seats = available_seats - ? WHERE trip_id = ? AND code = ? AND available_seats >= ?'
        ).run(seats, trip.id, classCode, seats);
        if (upd.changes === 0) {
          throw new HttpError(409, "Bo'sh joy yetarli emas", { available: cls.availableSeats, requested: seats });
        }

        const code = 'YL' + crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
        db.prepare(`INSERT INTO bookings
          (code,trip_id,class_code,seats,from_station,to_station,passenger_name,passenger_phone,total_price,created_at,user_id)
          VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
          code, trip.id, classCode, seats, view.from.code, view.to.code,
          passenger.fullName, passenger.phone, cls.price * seats, nowLocal(), userId
        );
        return this.getBooking(code);
      });
    },

    getBooking(code) {
      const b = db.prepare('SELECT * FROM bookings WHERE code = ?').get(String(code).toUpperCase());
      if (!b) throw new HttpError(404, `Bron topilmadi: ${code}`);
      const trip = db.prepare('SELECT * FROM trips WHERE id = ?').get(b.trip_id);
      const r = routes.get(trip.route_id);
      const a = r.stops.findIndex((s) => s.station_code === b.from_station);
      const z = r.stops.findIndex((s) => s.station_code === b.to_station);
      const view = tripView(trip, r, a, z);
      const cls = view.classes.find((c) => c.code === b.class_code);
      return {
        code: b.code,
        status: b.status,
        createdAt: b.created_at,
        passenger: { fullName: b.passenger_name, phone: b.passenger_phone.replace(/(\+998\d{2})\d{5}(\d{2})/, '$1*****$2') },
        seats: b.seats,
        class: { code: b.class_code, name: cls?.name },
        totalPrice: b.total_price,
        trip: view,
      };
    },

    cancelBooking(code) {
      return tx(db, () => {
        const b = db.prepare('SELECT * FROM bookings WHERE code = ?').get(String(code).toUpperCase());
        if (!b) throw new HttpError(404, `Bron topilmadi: ${code}`);
        if (b.status === 'cancelled') throw new HttpError(409, 'Bron allaqachon bekor qilingan');
        db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(b.id);
        db.prepare('UPDATE trip_classes SET available_seats = available_seats + ? WHERE trip_id = ? AND code = ?')
          .run(b.seats, b.trip_id, b.class_code);
        return this.getBooking(b.code);
      });
    },

    // ------------------------------------------------------------ foydalanuvchilar
    createUser({ fullName, phone, passwordHash }) {
      const exists = db.prepare('SELECT id FROM users WHERE phone = ?').get(phone);
      if (exists) throw new HttpError(409, "Bu telefon raqami bilan allaqachon ro'yxatdan o'tilgan");
      const r = db.prepare('INSERT INTO users (full_name, phone, password_hash, created_at) VALUES (?,?,?,?)')
        .run(fullName, phone, passwordHash, nowLocal());
      return this.getUser(Number(r.lastInsertRowid));
    },

    findUserByPhone(phone) {
      return db.prepare('SELECT * FROM users WHERE phone = ?').get(phone) ?? null;
    },

    getUser(id) {
      const u = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(id));
      if (!u) throw new HttpError(401, 'Foydalanuvchi topilmadi');
      const region = u.region_code ? db.prepare('SELECT * FROM regions WHERE code = ?').get(u.region_code) : null;
      return {
        id: u.id,
        fullName: u.full_name,
        phone: u.phone,
        region: region ? { code: region.code, name: region.name, city: region.city, lat: region.lat, lng: region.lng } : null,
        createdAt: u.created_at,
      };
    },

    setUserRegion(id, regionCode) {
      const region = db.prepare('SELECT code FROM regions WHERE code = ?').get(regionCode);
      if (!region) throw new HttpError(404, `Hudud topilmadi: ${regionCode}`);
      db.prepare('UPDATE users SET region_code = ? WHERE id = ?').run(regionCode, Number(id));
      return this.getUser(id);
    },

    userBookings(id) {
      return db.prepare('SELECT code FROM bookings WHERE user_id = ? ORDER BY id DESC LIMIT 50')
        .all(Number(id))
        .map((b) => this.getBooking(b.code));
    },

    stats() {
      const count = (sql, ...p) => db.prepare(sql).get(...p).n;
      const byTransport = (t) => [...routes.values()].filter((r) => r.transport === t).length;
      return {
        routes: { bus: byTransport('bus'), train: byTransport('train'), plane: byTransport('plane') },
        trips: count('SELECT COUNT(*) AS n FROM trips WHERE departure_at > ?', nowLocal()),
        stations: count('SELECT COUNT(*) AS n FROM stations'),
        offices: count('SELECT COUNT(*) AS n FROM offices'),
        regions: count('SELECT COUNT(*) AS n FROM regions'),
        countries: new Set(stationRows.map((s) => s.country_code)).size - 1,
        bookings: count("SELECT COUNT(*) AS n FROM bookings WHERE status = 'confirmed'"),
        today: todayLocal(),
      };
    },
  };
}
