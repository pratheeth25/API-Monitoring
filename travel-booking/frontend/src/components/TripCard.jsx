import { departureLabel, formatDeparture } from '../services/departures.js'

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
export const price = value => inr.format(value)

export default function TripCard({ trip, now, onBook }) {
  return <article className="card space-y-2">
    <p className="text-sm font-semibold text-blue-800">{trip.operator}</p>
    <h2>{trip.source} → {trip.destination}</h2>
    <p className="text-sm text-slate-600">Departs {formatDeparture(trip.departureAt)} · {trip.availableSeats} seats left</p>
    <p className="font-semibold">{price(trip.price)} per seat</p>
    {departureLabel(trip, now) && <p className="font-semibold text-slate-600">{departureLabel(trip, now)}</p>}
    <button className="button" onClick={() => onBook(trip)}>View seats</button>
  </article>
}
