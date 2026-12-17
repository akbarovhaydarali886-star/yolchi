import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import Icon from '../components/Icon.jsx';
import { formatDate, formatPrice, timeOf, useApi } from '../lib.js';

const STATUS = { confirmed: 'Tasdiqlangan', cancelled: 'Bekor qilingan' };

export default function AccountPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { data: bookings, error, loading } = useApi(() => api.myBookings(), [user.id]);

  return (
    <div className="account">
      <div className="page-head">
        <h1>{user.fullName}</h1>
        <p>{user.phone}</p>
      </div>
      <div className="account-grid">
        <section className="account-card" aria-labelledby="acc-region">
          <h2 id="acc-region">Hudud</h2>
          {user.region ? (
            <p>
              <strong>{user.region.name}</strong>
              <br />
              <span className="muted">Qidiruv {user.region.city} shahridan boshlanadi.</span>
            </p>
          ) : (
            <p className="muted">Hudud tanlanmagan.</p>
          )}
          <div className="account-actions">
            <Link className="btn btn-outline" to="/region?next=/account">
              Hududni o'zgartirish
            </Link>
            <Link className="btn btn-ghost" to={`/stations?region=${user.region?.code ?? ''}`}>
              Hududimdagi vokzallar
            </Link>
          </div>
          <button
            className="btn btn-danger account-logout"
            onClick={() => {
              logout();
              navigate('/', { replace: true });
            }}
          >
            Chiqish
          </button>
        </section>

        <section className="account-card" aria-labelledby="acc-book">
          <h2 id="acc-book">Mening bronlarim</h2>
          {loading && <p className="muted">Yuklanmoqda…</p>}
          {error && <p className="notice notice-error">{error.message}</p>}
          {bookings?.length === 0 && (
            <p className="muted">
              Hali bron yo'q. Hisobga kirgan holda qilingan bronlar shu yerda saqlanadi. <Link to="/">Reys qidirish</Link>
            </p>
          )}
          {bookings?.length > 0 && (
            <ul className="my-bookings">
              {bookings.map((b) => (
                <li key={b.code}>
                  <Link to={`/booking/${b.code}`} className={`my-booking${b.status === 'cancelled' ? ' is-cancelled' : ''}`}>
                    <Icon name={b.trip.route.transport} size={20} />
                    <span className="mb-main">
                      <strong>
                        {b.trip.from.city} — {b.trip.to.city}
                      </strong>
                      <span className="muted">
                        {formatDate(b.trip.from.time)}, {timeOf(b.trip.from.time)}, {b.seats} o'rin, {b.class.name}
                      </span>
                    </span>
                    <span className="mb-side">
                      <strong>{formatPrice(b.totalPrice)}</strong>
                      <span className="muted">
                        {b.code}, {STATUS[b.status]}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
