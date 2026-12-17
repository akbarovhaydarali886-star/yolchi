import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { formatDate, formatDuration, formatPrice, timeOf, TRANSPORTS, useApi, weekdayOf } from '../lib.js';

export default function BookingPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [input, setInput] = useState(code ?? '');
  const [reload, setReload] = useState(0);
  const [cancel, setCancel] = useState({ busy: false, error: null });
  const { data: b, error, loading } = useApi(() => (code ? api.booking(code) : Promise.resolve(null)), [code, reload]);

  const doCancel = async () => {
    if (!window.confirm('Bronni bekor qilasizmi? Joy boshqa yo\'lovchilarga qaytariladi.')) return;
    setCancel({ busy: true, error: null });
    try {
      await api.cancelBooking(code);
      setCancel({ busy: false, error: null });
      setReload((n) => n + 1);
    } catch (e) {
      setCancel({ busy: false, error: e });
    }
  };

  return (
    <div className="booking-page">
      <header className="page-head">
        <h1>Bronni tekshirish</h1>
        <p>Bron qilganingizda berilgan raqamni kiriting, masalan YL1A2B3C.</p>
      </header>
      <form
        className="lookup"
        onSubmit={(e) => {
          e.preventDefault();
          if (input.trim()) navigate(`/booking/${input.trim().toUpperCase()}`);
        }}
      >
        <label className="field">
          <span>Bron raqami</span>
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="YL..." autoCapitalize="characters" />
        </label>
        <button className="btn btn-primary">Topish</button>
      </form>

      {loading && code && <p className="muted">Qidirilmoqda</p>}
      {error && <p className="notice notice-error">{error.status === 404 ? `${code} raqamli bron topilmadi. Raqamni tekshirib, qayta kiriting.` : error.message}</p>}

      {b && (
        <article className={`eticket t-${b.trip.route.transport} ${b.status === 'cancelled' ? 'is-cancelled' : ''}`}>
          <div className="et-main">
            <p className="et-kind">
              {TRANSPORTS[b.trip.route.transport].title}, {b.trip.route.name}
            </p>
            <div className="et-cities">
              <div>
                <strong>{timeOf(b.trip.from.time)}</strong>
                <span>{b.trip.from.city}</span>
                <small>{b.trip.from.name}</small>
              </div>
              <div className="et-dur">{formatDuration(b.trip.durationMin)}</div>
              <div>
                <strong>{timeOf(b.trip.to.time)}</strong>
                <span>{b.trip.to.city}</span>
                <small>{b.trip.to.name}</small>
              </div>
            </div>
            <dl className="et-facts">
              <div>
                <dt>Sana</dt>
                <dd>
                  {weekdayOf(b.trip.from.time)}, {formatDate(b.trip.from.time)}
                </dd>
              </div>
              <div>
                <dt>Yo'lovchi</dt>
                <dd>{b.passenger.fullName}</dd>
              </div>
              <div>
                <dt>Telefon</dt>
                <dd>{b.passenger.phone}</dd>
              </div>
              <div>
                <dt>Klass, o'rin</dt>
                <dd>
                  {b.class.name}, {b.seats} ta
                </dd>
              </div>
              <div>
                <dt>{b.trip.route.transport === 'plane' ? 'Reys' : 'Transport'}</dt>
                <dd>{b.trip.vehicle}</dd>
              </div>
              <div>
                <dt>Tashuvchi</dt>
                <dd>{b.trip.route.carrier}</dd>
              </div>
            </dl>
          </div>
          <div className="et-side">
            <p className="et-status">{b.status === 'cancelled' ? 'Bekor qilingan' : 'Tasdiqlangan'}</p>
            <p className="booking-code">{b.code}</p>
            <p className="et-total">{formatPrice(b.totalPrice)}</p>
            {b.status === 'confirmed' && (
              <button className="btn btn-danger" onClick={doCancel} disabled={cancel.busy}>
                {cancel.busy ? 'Bekor qilinmoqda' : 'Bronni bekor qilish'}
              </button>
            )}
            {cancel.error && <p className="form-error">{cancel.error.message}</p>}
          </div>
        </article>
      )}
    </div>
  );
}
