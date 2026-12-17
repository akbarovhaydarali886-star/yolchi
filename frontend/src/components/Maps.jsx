import { useEffect, useMemo, useState } from 'react';
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { mapsLinks } from '../lib.js';

/** Ikki nuqta orasidagi katta doira yoyi (samolyot yo'nalishlari uchun) */
export function greatCircle([lat1, lng1], [lat2, lng2], n = 48) {
  const r = Math.PI / 180;
  const [p1, l1, p2, l2] = [lat1 * r, lng1 * r, lat2 * r, lng2 * r];
  const d = 2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2));
  if (d === 0) return [[lat1, lng1]];
  return Array.from({ length: n + 1 }, (_, i) => {
    const f = i / n;
    const A = Math.sin((1 - f) * d) / Math.sin(d);
    const B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2);
    const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2);
    const z = A * Math.sin(p1) + B * Math.sin(p2);
    return [Math.atan2(z, Math.hypot(x, y)) / r, Math.atan2(y, x) / r];
  });
}

function FitBounds({ points, focus }) {
  const map = useMap();
  const key = points.map((p) => p.join(',')).join('|');
  useEffect(() => {
    if (focus) {
      map.flyTo(focus, Math.max(map.getZoom(), 12), { duration: 0.6 });
    } else if (points.length === 1) {
      map.setView(points[0], 11);
    } else if (points.length > 1) {
      map.fitBounds(points, { padding: [28, 28], maxZoom: 12 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, focus?.[0], focus?.[1]]);
  return null;
}

/**
 * markers: [{ id, lat, lng, color, label, sub }]
 * lines:   [{ id, points: [[lat,lng],...], color, dashed }]
 */
export function MapView({ markers = [], lines = [], selectedId, onSelect, height = 420, className = '', focusSelected = true }) {
  const points = useMemo(
    () => [...markers.map((m) => [m.lat, m.lng]), ...lines.flatMap((l) => [l.points[0], l.points.at(-1)])],
    [markers, lines]
  );
  const selected = markers.find((m) => m.id === selectedId);
  return (
    <div className={`map ${className}`} style={{ height }}>
      <MapContainer center={[41.3, 69.24]} zoom={6} scrollWheelZoom={false} style={{ height: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {lines.map((l) => (
          <Polyline key={l.id} positions={l.points} pathOptions={{ color: l.color, weight: 4, opacity: 0.85, dashArray: l.dashed ? '8 8' : undefined }} />
        ))}
        {markers.map((m) => (
          <CircleMarker
            key={m.id}
            center={[m.lat, m.lng]}
            radius={m.id === selectedId ? 11 : m.size ?? 7}
            pathOptions={{ color: '#fff', weight: 2, fillColor: m.color, fillOpacity: 1 }}
            eventHandlers={onSelect ? { click: () => onSelect(m.id) } : undefined}
          >
            <Tooltip direction="top" offset={[0, -6]}>
              <strong>{m.label}</strong>
              {m.sub && <div>{m.sub}</div>}
            </Tooltip>
          </CircleMarker>
        ))}
        <FitBounds points={points} focus={focusSelected && selected ? [selected.lat, selected.lng] : null} />
      </MapContainer>
    </div>
  );
}

/** Tanlangan joyni Google Maps yoki Yandex Maps oynasida ko'rsatadi */
export function MapEmbed({ place, origin }) {
  const [provider, setProvider] = useState('google');
  if (!place) return null;
  const src = provider === 'google' ? mapsLinks.googleEmbed(place.lat, place.lng) : mapsLinks.yandexEmbed(place.lat, place.lng);
  return (
    <div className="embed">
      <div className="embed-bar">
        <div className="seg" role="tablist" aria-label="Xarita xizmati">
          {[
            ['google', 'Google Maps'],
            ['yandex', 'Yandex Maps'],
          ].map(([key, label]) => (
            <button key={key} role="tab" aria-selected={provider === key} className={provider === key ? 'on' : ''} onClick={() => setProvider(key)}>
              {label}
            </button>
          ))}
        </div>
        <div className="embed-links">
          <a href={provider === 'google' ? mapsLinks.googlePlace(place.lat, place.lng) : mapsLinks.yandexPlace(place.lat, place.lng)} target="_blank" rel="noreferrer">
            Kattaroq ochish
          </a>
          {origin && (
            <a
              href={provider === 'google' ? mapsLinks.googleRoute(origin, place) : mapsLinks.yandexRoute(origin, place)}
              target="_blank"
              rel="noreferrer"
            >
              Yo'l ko'rsatish
            </a>
          )}
        </div>
      </div>
      <iframe key={src} title={`${place.name} — xarita`} src={src} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
    </div>
  );
}
