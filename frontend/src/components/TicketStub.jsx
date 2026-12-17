import Flag from './Flag.jsx';
import { formatDate, formatDuration, formatPrice, timeOf } from '../lib.js';

export default function TicketStub({ trip, onBook, showRoute = false }) {
  const soldOut = trip.seatsLeft === 0;
  const nextDay = trip.to.time.slice(0, 10) !== trip.from.time.slice(0, 10);
  const middleStops = trip.stops.length - 2;
  return (
    <article className={`stub t-${trip.route.transport} ${soldOut ? 'is-soldout' : ''}`}>
      <div className="stub-main">
        {showRoute && (
          <p className="stub-route">
            {trip.route.name}, {trip.route.carrier}
          </p>
        )}
        <div className="stub-times">
          <div>
            <time className="stub-time">{timeOf(trip.from.time)}</time>
            <p className="stub-city">{trip.from.city}</p>
            <p className="stub-station">{trip.from.name}</p>
          </div>
          <div className="stub-line" aria-hidden="true">
            <span>{formatDuration(trip.durationMin)}</span>
          </div>
          <div className="stub-end">
            <time className="stub-time">
              {timeOf(trip.to.time)}
              {nextDay && <sup title={formatDate(trip.to.time)}>+{Math.round((new Date(trip.to.time.slice(0, 10)) - new Date(trip.from.time.slice(0, 10))) / 864e5)}</sup>}
            </time>
            <p className="stub-city">
              {trip.to.city} <Flag code={trip.to.countryCode} country={trip.to.country} />
            </p>
            <p className="stub-station">{trip.to.name}</p>
          </div>
        </div>
        <p className="stub-meta">
          {trip.route.transport === 'plane' ? 'Reys' : trip.route.transport === 'train' ? 'Poyezd' : 'Avtobus'} {trip.vehicle}
          {middleStops > 0 && `, ${middleStops} ta oraliq bekat`}
          {`, ${trip.distanceKm} km`}
        </p>
        <ul className="stub-classes">
          {trip.classes.map((c) => (
            <li key={c.code} className={c.availableSeats === 0 ? 'none' : c.availableSeats < 10 ? 'few' : ''}>
              <span>{c.name}</span>
              <strong>{formatPrice(c.price)}</strong>
              <small>{c.availableSeats === 0 ? "joy yo'q" : `${c.availableSeats} joy`}</small>
            </li>
          ))}
        </ul>
      </div>
      <div className="stub-side">
        <p className="stub-from">dan</p>
        <p className="stub-price">{formatPrice(trip.minPrice)}</p>
        <button className="btn btn-primary" disabled={soldOut} onClick={() => onBook(trip)}>
          {soldOut ? 'Joy qolmagan' : 'Chipta olish'}
        </button>
      </div>
    </article>
  );
}
