import { useEffect, useMemo, useState } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import BookingDialog from '../components/BookingDialog.jsx';
import Flag from '../components/Flag.jsx';
import Icon from '../components/Icon.jsx';
import { greatCircle, MapEmbed, MapView } from '../components/Maps.jsx';
import SceneSlot from '../components/SceneSlot.jsx';
import TicketStub from '../components/TicketStub.jsx';
import {
  addDays, daysLabel, formatDate, formatDuration, formatPrice, mapsLinks, todayTashkent, TRANSPORTS, useApi, weekdayOf,
} from '../lib.js';

const LINE_COLOR = { bus: '#84513A', train: '#5A2A1B', plane: '#A8714C' };

export default function TransportPage() {
  const { transport } = useParams();
  const t = TRANSPORTS[transport];
  if (!t) return <Navigate to="/" replace />;
  return <TransportView key={transport} t={t} />;
}

function TransportView({ t }) {
  const [params, setParams] = useSearchParams();
  const { data: routes, error } = useApi(() => api.routes({ transport: t.key }), [t.key]);

  const selectedCode = params.get('route');
  const selectedRoute = routes?.find((r) => r.code === selectedCode);
  const category = params.get('cat') ?? selectedRoute?.category ?? t.categories[0].key;
  const list = useMemo(() => routes?.filter((r) => r.category === category) ?? [], [routes, category]);
  const current = selectedRoute ?? list[0];

  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v == null ? next.delete(k) : next.set(k, v)));
    setParams(next, { replace: true });
  };

  const counts = useMemo(() => {
    if (!routes) return null;
    const countries = new Set(routes.filter((r) => r.to.country !== "O'zbekiston").map((r) => r.to.country));
    const cities = new Set(routes.flatMap((r) => [r.from.city, r.to.city]));
    return { routes: routes.length, countries: countries.size, cities: cities.size };
  }, [routes]);

  return (
    <div className={`transport tp-${t.key}`}>
      <section className="tp-banner">
        <div className="tp-banner-text">
          <h1>{t.plural}</h1>
          <p>{t.lead}</p>
          {counts && (
            <p className="tp-counts">
              {counts.routes} ta yo'nalish, {counts.cities} ta shahar
              {counts.countries > 0 && `, ${counts.countries} ta davlat`}
            </p>
          )}
        </div>
        <SceneSlot kind={t.key} className="tp-scene" />
      </section>

      {t.categories.length > 1 && (
        <div className="seg tp-tabs" role="tablist" aria-label="Yo'nalish turi">
          {t.categories.map((c) => (
            <button
              key={c.key}
              role="tab"
              aria-selected={category === c.key}
              className={category === c.key ? 'on' : ''}
              onClick={() => update({ cat: c.key, route: null })}
            >
              {c.label}
              {routes && <span className="count">{routes.filter((r) => r.category === c.key).length}</span>}
            </button>
          ))}
        </div>
      )}

      {error && <p className="notice notice-error">{error.message}</p>}

      <div className="tp-grid">
        <nav className="route-list" aria-label="Yo'nalishlar">
          {!routes && !error && <p className="muted">Yo'nalishlar yuklanmoqda</p>}
          {list.map((r) => (
            <button
              key={r.code}
              className={`route-row ${current?.code === r.code ? 'on' : ''}`}
              onClick={() => update({ route: r.code, cat: r.category })}
              aria-current={current?.code === r.code ? 'true' : undefined}
            >
              <span className="rr-cities">
                {r.from.city} <span aria-hidden="true">→</span> {r.to.city} <Flag code={r.to.countryCode} country={r.to.country} />
              </span>
              <span className="rr-sub">
                {t.key === 'train' ? `${r.name}, ${r.stopsCount} bekat` : r.to.country !== "O'zbekiston" ? r.to.country : r.carrier}
              </span>
              <span className="rr-meta">
                <span>{formatDuration(r.durationMin)}</span>
                <span>{daysLabel(r.days)}</span>
                <strong>{formatPrice(r.priceFrom)} dan</strong>
              </span>
            </button>
          ))}
        </nav>
        {current && <RouteDetail key={current.code} code={current.code} transport={t.key} date={params.get('date')} onDate={(d) => update({ date: d })} />}
      </div>
    </div>
  );
}

function RouteDetail({ code, transport, date: dateParam, onDate }) {
  const today = todayTashkent();
  const date = dateParam && dateParam >= today ? dateParam : today;
  const { data: route } = useApi(() => api.route(code), [code]);
  const [reload, setReload] = useState(0);
  const { data: trips, error, loading } = useApi(() => api.routeTrips(code, date), [code, date, reload]);
  const [bookTrip, setBookTrip] = useState(null);
  const [focusSeq, setFocusSeq] = useState(0);

  const dates = Array.from({ length: 14 }, (_, i) => addDays(today, i));
  const runsOn = (d) => !route?.days || route.days.includes(new Date(`${d}T00:00:00Z`).getUTCDay());

  // Sana tanlanmagan va bugun reys qolmagan bo'lsa, keyingi reys bor kunga o'tamiz
  useEffect(() => {
    if (dateParam || !route || !trips || trips.length > 0) return;
    const next = dates.slice(1).find(runsOn);
    if (next) onDate(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateParam, route, trips]);

  const stops = route?.stops ?? [];
  const markers = stops.map((s, i) => ({
    id: s.seq,
    lat: s.station.lat,
    lng: s.station.lng,
    color: i === 0 || i === stops.length - 1 ? LINE_COLOR[transport] : '#ffffff',
    size: i === 0 || i === stops.length - 1 ? 8 : 6,
    label: s.station.name,
    sub: `${s.station.city}${s.station.countryCode !== 'UZ' ? `, ${s.station.country}` : ''}`,
  }));
  const linePoints =
    transport === 'plane' && stops.length === 2
      ? greatCircle([stops[0].station.lat, stops[0].station.lng], [stops[1].station.lat, stops[1].station.lng])
      : stops.map((s) => [s.station.lat, s.station.lng]);
  const first = stops[0]?.station;
  const last = stops.at(-1)?.station;
  const focus = stops[focusSeq]?.station;

  return (
    <section className="route-detail" aria-labelledby="rd-title">
      <header className="rd-head">
        <div>
          <h2 id="rd-title">{route ? `${route.from.city} — ${route.to.city}` : 'Yuklanmoqda'}</h2>
          {route && (
            <p>
              {route.name !== `${route.from.city} — ${route.to.city}` && `${route.name}. `}
              {route.carrier}. {route.distanceKm} km, yo'lda {formatDuration(route.durationMin)}. Jo'nash: {route.departures.join(', ')}, {daysLabel(route.days).toLowerCase()}.
              {route.to.countryCode !== 'UZ' && ' Barcha vaqtlar Toshkent vaqti bilan.'}
            </p>
          )}
        </div>
        {first && last && (
          <div className="rd-links">
            <a href={mapsLinks.googleRoute(first, last, transport === 'bus' ? 'driving' : 'transit')} target="_blank" rel="noreferrer">
              Google Maps'da yo'l
            </a>
            <a href={mapsLinks.yandexRoute(first, last, transport === 'bus' ? 'auto' : 'mt')} target="_blank" rel="noreferrer">
              Yandex Maps'da yo'l
            </a>
          </div>
        )}
      </header>

      <div className="rd-map-row">
        <MapView
          markers={markers}
          lines={stops.length ? [{ id: code, points: linePoints, color: LINE_COLOR[transport], dashed: transport === 'plane' }] : []}
          onSelect={setFocusSeq}
          height={300}
        />
        {stops.length > 2 && (
          <ol className="stops" aria-label="Bekatlar ketma-ketligi">
            {stops.map((s) => (
              <li key={s.seq} className={focusSeq === s.seq ? 'on' : ''}>
                <button onClick={() => setFocusSeq(s.seq)}>
                  <span className="stop-name">{s.station.city}</span>
                  <span className="stop-sub">
                    {s.seq === 0 ? "jo'nash" : `+${formatDuration(s.arriveOffset)}, ${s.distanceKm} km`}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>

      {focus && (
        <details className="rd-embed">
          <summary>
            {focus.name}: Google va Yandex xaritasida ko'rish
          </summary>
          <MapEmbed place={focus} />
        </details>
      )}

      <div className="dates" role="tablist" aria-label="Sana">
        {dates.map((d) => (
          <button
            key={d}
            role="tab"
            aria-selected={d === date}
            className={`date ${d === date ? 'on' : ''} ${runsOn(d) ? '' : 'off'}`}
            onClick={() => onDate(d)}
          >
            <span>{d === today ? 'Bugun' : weekdayOf(d)}</span>
            <strong>{formatDate(d)}</strong>
          </button>
        ))}
      </div>

      <div className="trips">
        {loading && <p className="muted">Reyslar yuklanmoqda</p>}
        {error && <p className="notice notice-error">{error.message}</p>}
        {trips && trips.length === 0 && (
          <div className="notice">
            <p>
              {weekdayOf(date)}, {formatDate(date)} kuni bu yo'nalishda reys yo'q
              {date === today ? " yoki bugungi reyslar jo'nab ketgan" : ''}.
            </p>
            <p>Reys bor kunlar: {daysLabel(route?.days).toLowerCase()}. Yuqoridan boshqa sanani tanlang.</p>
          </div>
        )}
        {trips?.map((trip) => (
          <TicketStub key={trip.id} trip={trip} onBook={setBookTrip} />
        ))}
      </div>

      {transport === 'train' && trips?.length > 0 && (
        <p className="hint">
          <Icon name="ticket" size={16} /> Oraliq bekatdan chiqish yoki tushish uchun qidiruvdan foydalaning: narx masofaga qarab hisoblanadi.
        </p>
      )}

      {bookTrip && (
        <BookingDialog
          key={bookTrip.id}
          trip={bookTrip}
          onClose={() => setBookTrip(null)}
          onBooked={() => setReload((n) => n + 1)}
        />
      )}
    </section>
  );
}
