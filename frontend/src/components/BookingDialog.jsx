import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { formatDate, formatPrice, timeOf, weekdayOf } from '../lib.js';

export default function BookingDialog({ trip, onClose, onBooked }) {
  const ref = useRef(null);
  const firstFree = trip?.classes.find((c) => c.availableSeats > 0)?.code;
  const { user } = useAuth();
  const [form, setForm] = useState({ classCode: firstFree, seats: 1, fullName: user?.fullName ?? '', phone: user?.phone ?? '+998' });
  const [state, setState] = useState({ busy: false, error: null, booking: null });

  useEffect(() => {
    const d = ref.current;
    if (trip && d && !d.open) d.showModal();
  }, [trip]);

  if (!trip) return null;
  const cls = trip.classes.find((c) => c.code === form.classCode);
  const maxSeats = Math.min(6, cls?.availableSeats ?? 0);
  const close = () => {
    ref.current?.close();
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: null, booking: null });
    try {
      const booking = await api.book({
        tripId: trip.id,
        classCode: form.classCode,
        seats: Number(form.seats),
        ...(trip.isSegment ? { fromSeq: trip.from.seq, toSeq: trip.to.seq } : {}),
        passenger: { fullName: form.fullName, phone: form.phone.replace(/[\s-()]/g, '') },
      });
      setState({ busy: false, error: null, booking });
      onBooked?.(booking);
    } catch (err) {
      setState({ busy: false, error: err, booking: null });
    }
  };

  const { booking, error, busy } = state;

  return (
    <dialog ref={ref} className="dialog" onClose={onClose} onCancel={close} aria-labelledby="dlg-title">
      <div className="dialog-head">
        <div>
          <h2 id="dlg-title">
            {trip.from.city} — {trip.to.city}
          </h2>
          <p>
            {weekdayOf(trip.from.time)}, {formatDate(trip.from.time)}, {timeOf(trip.from.time)} da jo'naydi.
            {trip.route.name !== `${trip.from.city} — ${trip.to.city}` && ` ${trip.route.name}.`}
          </p>
        </div>
        <button className="icon-btn" onClick={close} aria-label="Yopish">
          ×
        </button>
      </div>

      {booking ? (
        <div className="dialog-done">
          <p>Chipta bron qilindi. Bron raqamini saqlab qo'ying:</p>
          <p className="booking-code">{booking.code}</p>
          <p>
            {booking.seats} ta o'rin, {booking.class.name}. Jami: <strong>{formatPrice(booking.totalPrice)}</strong>
          </p>
          <div className="dialog-actions">
            <Link className="btn btn-primary" to={`/booking/${booking.code}`} onClick={close}>
              Chiptani ko'rish
            </Link>
            <button className="btn" onClick={close}>
              Yopish
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="dialog-form">
          <fieldset>
            <legend>Klass</legend>
            <div className="class-pick">
              {trip.classes.map((c) => (
                <label key={c.code} className={c.availableSeats === 0 ? 'disabled' : ''}>
                  <input
                    type="radio"
                    name="class"
                    value={c.code}
                    disabled={c.availableSeats === 0}
                    checked={form.classCode === c.code}
                    onChange={() => setForm((f) => ({ ...f, classCode: c.code, seats: 1 }))}
                  />
                  <span className="cp-name">{c.name}</span>
                  <span className="cp-price">{formatPrice(c.price)}</span>
                  <span className="cp-seats">{c.availableSeats ? `${c.availableSeats} ta bo'sh joy` : "Joy yo'q"}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="dialog-grid">
            <label className="field">
              <span>O'rinlar soni</span>
              <input
                type="number"
                min="1"
                max={maxSeats}
                value={form.seats}
                onChange={(e) => setForm((f) => ({ ...f, seats: e.target.value }))}
                required
              />
            </label>
            <label className="field">
              <span>Ism-familiya</span>
              <input value={form.fullName} onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))} required minLength={3} autoComplete="name" />
            </label>
            <label className="field">
              <span>Telefon</span>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="+998 90 123 45 67"
                required
                autoComplete="tel"
              />
            </label>
          </div>
          {error && (
            <div className="form-error" role="alert">
              <p>{error.message}</p>
              {error.status === 409 && error.details?.available != null && <p>Hozir bo'sh: {error.details.available} ta joy.</p>}
              {Array.isArray(error.details) && error.details.length > 1 && (
                <ul>
                  {error.details.map((d) => (
                    <li key={d.field}>{d.message}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <div className="dialog-actions">
            <p className="dialog-total">
              Jami: <strong>{cls ? formatPrice(cls.price * Number(form.seats || 0)) : '—'}</strong>
            </p>
            <button className="btn btn-primary" disabled={busy || !cls || maxSeats === 0}>
              {busy ? 'Bron qilinmoqda' : 'Bron qilish'}
            </button>
          </div>
          {!user && (
            <p className="dialog-note">
              <Link to="/login">Hisobga kiring</Link>, shunda bron kabinetingizda saqlanadi.
            </p>
          )}
          <p className="dialog-note">Bu portfolio loyihasi: to'lov olinmaydi, chipta faqat namunaviy bazada bron qilinadi.</p>
        </form>
      )}
    </dialog>
  );
}
