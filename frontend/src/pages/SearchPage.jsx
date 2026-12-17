import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import BookingDialog from '../components/BookingDialog.jsx';
import SearchForm from '../components/SearchForm.jsx';
import TicketStub from '../components/TicketStub.jsx';
import { addDays, formatDate, todayTashkent, useApi, weekdayOf } from '../lib.js';

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const q = {
    transport: params.get('transport') ?? '',
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    date: params.get('date') ?? todayTashkent(),
  };
  const [reload, setReload] = useState(0);
  const [bookTrip, setBookTrip] = useState(null);
  const ready = q.from && q.to;
  const { data, error, loading } = useApi(
    () => (ready ? api.search({ ...q, transport: q.transport || undefined }) : Promise.resolve(null)),
    [q.transport, q.from, q.to, q.date, reload]
  );

  const shift = (n) => {
    const next = new URLSearchParams(params);
    next.set('date', addDays(q.date, n));
    setParams(next);
  };
  const today = todayTashkent();

  return (
    <div className="search-page">
      <header className="page-head">
        <h1>{ready ? `${q.from} — ${q.to}` : 'Reys qidirish'}</h1>
        {ready && (
          <p>
            {weekdayOf(q.date)}, {formatDate(q.date)}
          </p>
        )}
      </header>
      <SearchForm key={params.toString()} initial={q} compact />

      {ready && (
        <div className="day-nav">
          <button className="btn btn-ghost" disabled={q.date <= today} onClick={() => shift(-1)}>
            Oldingi kun
          </button>
          <button className="btn btn-ghost" onClick={() => shift(1)}>
            Keyingi kun
          </button>
        </div>
      )}

      <div className="trips">
        {loading && ready && <p className="muted">Reyslar qidirilmoqda</p>}
        {error && <p className="notice notice-error">{error.message}</p>}
        {data && data.length === 0 && (
          <div className="notice">
            <p>
              {formatDate(q.date)} kuni {q.from}dan {q.to}ga reys topilmadi.
            </p>
            <p>Keyingi kunni yoki boshqa transport turini tanlab ko'ring. Shahar nomini ro'yxatdan tanlasangiz, xato bo'lmaydi.</p>
          </div>
        )}
        {data && data.length > 0 && <p className="st-count">{data.length} ta reys topildi</p>}
        {data?.map((trip) => (
          <TicketStub key={`${trip.id}-${trip.from.seq}`} trip={trip} onBook={setBookTrip} showRoute />
        ))}
      </div>

      {bookTrip && (
        <BookingDialog key={`${bookTrip.id}-${bookTrip.from.seq}`} trip={bookTrip} onClose={() => setBookTrip(null)} onBooked={() => setReload((n) => n + 1)} />
      )}
    </div>
  );
}
