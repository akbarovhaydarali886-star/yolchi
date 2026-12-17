import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { safeNext, useAuth } from '../auth.jsx';
import { MapView } from '../components/Maps.jsx';
import { useApi } from '../lib.js';

const km = (a, b) => {
  const R = 6371;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

export default function RegionPage() {
  const { user, setRegion } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const { data: regions, error } = useApi(() => api.regions(), []);
  const [picked, setPicked] = useState(user.region?.code ?? null);
  const [state, setState] = useState({ busy: false, error: null, geo: '' });

  const locate = () => {
    if (!navigator.geolocation || !regions) return setState((s) => ({ ...s, geo: "Brauzeringiz joylashuvni aniqlay olmaydi." }));
    setState((s) => ({ ...s, geo: 'Joylashuv aniqlanmoqda…' }));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const me = { lat: coords.latitude, lng: coords.longitude };
        const nearest = [...regions].sort((a, b) => km(me, a) - km(me, b))[0];
        setPicked(nearest.code);
        setState((s) => ({ ...s, geo: `Eng yaqini: ${nearest.name}` }));
      },
      () => setState((s) => ({ ...s, geo: "Joylashuvga ruxsat berilmadi. Ro'yxatdan tanlang." })),
      { timeout: 10000 }
    );
  };

  const save = async () => {
    setState((s) => ({ ...s, busy: true, error: null }));
    try {
      await setRegion(picked);
      navigate(next, { replace: true });
    } catch (err) {
      setState((s) => ({ ...s, busy: false, error: err }));
    }
  };

  const markers = (regions ?? []).map((r) => ({
    id: r.code,
    lat: r.lat,
    lng: r.lng,
    color: r.code === picked ? '#5A2A1B' : '#B07A57',
    size: r.code === picked ? 10 : 7,
    label: r.name,
    sub: `Markaz: ${r.city}`,
  }));
  const current = regions?.find((r) => r.code === picked);

  return (
    <div className="region-page">
      <div className="page-head">
        <h1>Hududingizni tanlang</h1>
        <p>
          {user.fullName.split(' ')[0]}, qaysi viloyatdansiz? Qidiruvda jo'nash shahri va vokzallar ro'yxati shu hududdan boshlanadi.
          Keyin kabinetda o'zgartirishingiz mumkin.
        </p>
      </div>
      {error && <p className="notice notice-error">{error.message}</p>}
      <div className="region-grid">
        <div>
          <div className="region-tools">
            <button type="button" className="btn btn-outline" onClick={locate}>
              Joylashuvim bo'yicha aniqlash
            </button>
            {state.geo && <span className="muted">{state.geo}</span>}
          </div>
          <ul className="region-list" role="radiogroup" aria-label="Viloyatlar">
            {(regions ?? []).map((r) => (
              <li key={r.code}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={picked === r.code}
                  className={`region-opt${picked === r.code ? ' on' : ''}`}
                  onClick={() => setPicked(r.code)}
                >
                  <strong>{r.name}</strong>
                  <span>
                    {r.city}, {r.counts.airports + r.counts.trainStations + r.counts.busStations} ta vokzal, {r.counts.offices} ta kassa
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="region-side">
          <MapView markers={markers} selectedId={picked} onSelect={setPicked} height={460} focusSelected={false} />
          <div className="region-save">
            <p>{current ? <>Tanlandi: <strong>{current.name}</strong></> : 'Ro\'yxatdan yoki xaritadan viloyatni tanlang.'}</p>
            {state.error && <p className="form-error">{state.error.message}</p>}
            <button className="btn btn-primary" disabled={!picked || state.busy} onClick={save}>
              {state.busy ? 'Saqlanmoqda…' : 'Saqlash va davom etish'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
