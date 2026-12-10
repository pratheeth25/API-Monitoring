import { useEffect, useState } from 'react'
import { api, auth, message } from '../services/api.js'
import { price } from '../components/TripCard.jsx'

export default function Bookings({ session }) {
  const [bookings, setBookings] = useState(null)
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')
  const token = session.token

  useEffect(() => {
    const controller = new AbortController()
    api.get('/bookings', { ...auth(token), signal: controller.signal })
      .then(({ data }) => setBookings(data))
      .catch(failure => { if (!controller.signal.aborted) setError(message(failure)) })
    return () => controller.abort()
  }, [token])

  async function cancel(id) {
    if (!window.confirm('Cancel this booking?')) return
    setBusy(id)
    setError('')
    try {
      await api.delete('/bookings/' + id, auth(token))
      setBookings(current => current.map(booking => booking._id === id ? { ...booking, cancelled: true } : booking))
    } catch (failure) { setError(message(failure)) }
    finally { setBusy(null) }
  }

  return <section className="space-y-4">
    <h1>My bookings</h1>
    {error && <p className="notice" role="alert">{error}</p>}
    {!bookings && !error && <p role="status">Loading bookings…</p>}
    {bookings?.length === 0 && <p>You have no bookings yet.</p>}
    <div className="grid gap-4 sm:grid-cols-2">
      {bookings?.map(booking => <article key={booking._id} className="card space-y-2">
        <h2>{booking.trip.source} → {booking.trip.destination}</h2>
        <p>{booking.passenger} · {booking.seats} seat(s) · {price(booking.total)}</p>
        {booking.seatNumbers?.length > 0 && <p>Seat numbers {booking.seatNumbers.join(', ')}</p>}
        <p className={booking.cancelled ? 'font-semibold text-slate-600' : 'font-semibold text-emerald-800'}>
          {booking.cancelled ? 'Cancelled' : 'Confirmed'}
        </p>
        <p className="break-all text-sm text-slate-600">Reference {booking._id}</p>
        {!booking.cancelled && <button className="secondary" disabled={Boolean(busy)} onClick={() => cancel(booking._id)}>
          {busy === booking._id ? 'Cancelling…' : 'Cancel booking'}
        </button>}
      </article>)}
    </div>
  </section>
}
