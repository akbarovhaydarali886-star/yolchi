import { useEffect, useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { addDays, todayTashkent } from '../lib.js';
import Icon from './Icon.jsx';

const MODES = [
  ['', 'Hammasi'],
  ['bus', 'Avtobus'],
  ['train', 'Poyezd'],
  ['plane', 'Samolyot'],
];

export default function SearchForm({ initial = {}, compact = false }) {
  const navigate = useNavigate();
  const id = useId();
  const today = todayTashkent();
  const [form, setForm] = useState({
    transport: initial.transport ?? '',
    from: initial.from ?? 'Toshkent',
    to: initial.to ?? '',
    date: initial.date ?? addDays(today, 1),
  });
  const [cities, setCities] = useState([]);
  const { user } = useAuth();
  const homeCity = user?.region?.city;

  // Kirgan foydalanuvchi uchun jo'nash shahri — o'z hududining markazi
  useEffect(() => {
    if (homeCity && !initial.from) setForm((f) => (f.from === 'Toshkent' || !f.from ? { ...f, from: homeCity } : f));
  }, [homeCity, initial.from]);
  const [error, setError] = useState('');

  useEffect(() => {
    api.cities(form.transport || undefined).then(setCities).catch(() => setCities([]));
  }, [form.transport]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    if (!form.from.trim() || !form.to.trim()) return setError("Qayerdan va qayerga ketishingizni yozing.");
    if (form.from.trim().toLowerCase() === form.to.trim().toLowerCase()) return setError('Jo\'nash va borish shahri har xil bo\'lsin.');
    setError('');
    const qs = new URLSearchParams(Object.entries(form).filter(([, v]) => v));
    navigate(`/search?${qs}`);
  };

  return (
    <form className={`search ${compact ? 'search-compact' : ''}`} onSubmit={submit} noValidate>
      <div className="seg search-modes" role="radiogroup" aria-label="Transport turi">
        {MODES.map(([key, label]) => (
          <button
            type="button"
            key={key || 'all'}
            role="radio"
            aria-checked={form.transport === key}
            className={form.transport === key ? 'on' : ''}
            onClick={() => setForm((f) => ({ ...f, transport: key }))}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="search-fields">
        <label className="field">
          <span>Qayerdan</span>
          <input list={`${id}-cities`} value={form.from} onChange={set('from')} placeholder="Shahar" autoComplete="off" />
        </label>
        <button
          type="button"
          className="swap"
          aria-label="Shaharlarni almashtirish"
          onClick={() => setForm((f) => ({ ...f, from: f.to, to: f.from }))}
        >
          <Icon name="swap" size={18} />
        </button>
        <label className="field">
          <span>Qayerga</span>
          <input list={`${id}-cities`} value={form.to} onChange={set('to')} placeholder="Masalan, Samarqand" autoComplete="off" />
        </label>
        <label className="field field-date">
          <span>Sana</span>
          <input type="date" value={form.date} min={today} max={addDays(today, 29)} onChange={set('date')} />
        </label>
        <button className="btn btn-primary search-go" type="submit">
          Reyslarni topish
        </button>
      </div>
      <datalist id={`${id}-cities`}>
        {cities.map((c) => (
          <option key={c.city} value={c.city}>
            {c.countryCode !== 'UZ' ? c.country : ''}
          </option>
        ))}
      </datalist>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
