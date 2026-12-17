import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import Icon from '../components/Icon.jsx';
import { MapEmbed, MapView } from '../components/Maps.jsx';
import { PLACE_TYPES, toPlaces, useApi } from '../lib.js';

const FILTERS = [
  { key: '', label: 'Hammasi' },
  { key: 'airport', label: 'Aeroportlar' },
  { key: 'avia', label: 'Aviakassalar' },
  { key: 'train', label: "Temir yo'l vokzallari" },
  { key: 'bus', label: 'Avtovokzallar' },
  { key: 'offices', label: 'Barcha kassalar' },
];

const matches = (place, f) =>
  !f || (f === 'offices' ? ['avia', 'rail', 'busOffice'].includes(place.kind) : place.kind === f);

export default function StationsPage() {
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  // URL'da hudud bo'lmasa — foydalanuvchining o'z hududi; "Butun O'zbekiston" bo'sh qiymat sifatida saqlanadi
  const region = params.has('region') ? params.get('region') : user?.region?.code ?? '';
  const district = params.get('district') ?? '';
  const filter = params.get('type') ?? '';
  const [me, setMe] = useState(null);
  const [geo, setGeo] = useState({ busy: false, error: '' });
  const [selectedId, setSelectedId] = useState(null);

  const near = me ? `${me.lat.toFixed(4)},${me.lng.toFixed(4)}` : undefined;
  const { data: regions } = useApi(() => api.regions(), []);
  const { data: regionInfo } = useApi(() => (region ? api.region(region) : Promise.resolve(null)), [region]);
  const { data, error, loading } = useApi(
    () =>
      Promise.all([
        api.stations({ scope: 'local', region: region || undefined, district: district || undefined, near }),
        api.offices({ region: region || undefined, district: district || undefined, near }),
      ]),
    [region, district, near]
  );

  const places = useMemo(() => {
    if (!data) return [];
    const all = toPlaces(data[0], data[1]).filter((p) => matches(p, filter));
    return near ? all.sort((a, b) => a.distanceKm - b.distanceKm) : all;
  }, [data, filter, near]);

  const selected = places.find((p) => p.id === selectedId) ?? null;

  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v || k === 'region' ? next.set(k, v ?? '') : next.delete(k)));
    setParams(next, { replace: true });
    setSelectedId(null);
  };

  const locate = () => {
    if (!navigator.geolocation) return setGeo({ busy: false, error: "Brauzeringiz joylashuvni aniqlay olmaydi." });
    setGeo({ busy: true, error: '' });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeo({ busy: false, error: '' });
        set({ region: '', district: '' });
      },
      () => setGeo({ busy: false, error: "Joylashuvga ruxsat berilmadi. Ro'yxatdan viloyatni tanlang." }),
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  const markers = places.map((p) => ({
    id: p.id,
    lat: p.lat,
    lng: p.lng,
    color: PLACE_TYPES[p.kind].color,
    label: p.name,
    sub: PLACE_TYPES[p.kind].label,
  }));
  if (me) markers.push({ id: 'me', lat: me.lat, lng: me.lng, color: '#A8321F', size: 9, label: 'Siz shu yerdasiz' });

  return (
    <div className="stations">
      <header className="page-head">
        <h1>Vokzallar, aeroportlar va kassalar</h1>
        <p>Viloyat yoki tumanni tanlang yoki joylashuvingizni bering: eng yaqin joylar birinchi chiqadi.</p>
      </header>

      <div className="st-controls">
        <label className="field">
          <span>Viloyat</span>
          <select value={region} onChange={(e) => set({ region: e.target.value, district: '' })}>
            <option value="">Butun O'zbekiston</option>
            {regions?.map((r) => (
              <option key={r.code} value={r.code}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        {regionInfo?.districts?.length > 0 && (
          <label className="field">
            <span>Tuman</span>
            <select value={district} onChange={(e) => set({ district: e.target.value })}>
              <option value="">Barcha tumanlar</option>
              {regionInfo.districts.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <button className="btn btn-outline" onClick={locate} disabled={geo.busy}>
          <Icon name="locate" size={18} /> {geo.busy ? 'Aniqlanmoqda' : me ? 'Joylashuvni yangilash' : 'Yaqin atrofimdagilar'}
        </button>
        {me && (
          <button className="btn btn-ghost" onClick={() => setMe(null)}>
            Masofa bo'yicha saralashni o'chirish
          </button>
        )}
      </div>
      {geo.error && <p className="form-error">{geo.error}</p>}

      <div className="seg st-filters" role="tablist" aria-label="Joy turi">
        {FILTERS.map((f) => (
          <button key={f.key || 'all'} role="tab" aria-selected={filter === f.key} className={filter === f.key ? 'on' : ''} onClick={() => set({ type: f.key })}>
            {f.label}
          </button>
        ))}
      </div>

      <div className="st-grid">
        <div className="st-list">
          {loading && <p className="muted">Yuklanmoqda</p>}
          {error && <p className="notice notice-error">{error.message}</p>}
          {!loading && places.length === 0 && <p className="notice">Bu hududda tanlangan turdagi joy yo'q. Boshqa filtrni tanlang.</p>}
          <p className="st-count">{places.length > 0 && `${places.length} ta joy`}</p>
          <ul>
            {places.map((p) => (
              <li key={p.id}>
                <button className={`place ${selectedId === p.id ? 'on' : ''}`} onClick={() => setSelectedId(p.id)}>
                  <span className="place-dot" style={{ background: PLACE_TYPES[p.kind].color }} aria-hidden="true" />
                  <span className="place-body">
                    <span className="place-name">{p.name}</span>
                    <span className="place-meta">
                      {p.label ?? PLACE_TYPES[p.kind].label}, {p.city}
                    </span>
                    {p.kind !== 'airport' && p.kind !== 'train' && p.kind !== 'bus' && <span className="place-meta">{p.meta}</span>}
                  </span>
                  {p.distanceKm != null && <span className="place-dist">{p.distanceKm < 1 ? `${Math.round(p.distanceKm * 1000)} m` : `${p.distanceKm} km`}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="st-maps">
          <MapView markers={markers} selectedId={selectedId} onSelect={(id) => id !== 'me' && setSelectedId(id)} height={420} />
          <ul className="legend" aria-label="Belgilar">
            {Object.entries(PLACE_TYPES).map(([k, v]) => (
              <li key={k}>
                <span style={{ background: v.color }} /> {v.label}
              </li>
            ))}
          </ul>
          {selected ? (
            <div className="st-selected">
              <h2>{selected.name}</h2>
              <p className="muted">{selected.meta}</p>
              <MapEmbed place={selected} origin={me} />
            </div>
          ) : (
            <p className="notice">Ro'yxatdan yoki xaritadan joyni tanlang: Google va Yandex xaritasi shu yerda ochiladi.</p>
          )}
        </div>
      </div>
    </div>
  );
}
