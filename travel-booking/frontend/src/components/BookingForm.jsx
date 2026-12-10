import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { price } from './TripCard.jsx'
import SeatMap from './SeatMap.jsx'
import { api, auth, message } from '../services/api.js'
import { departureLabel, formatDeparture } from '../services/departures.js'

export default function BookingForm({ trip, token, now, onClose, onBooked }) {
  const [selected, setSelected] = useState([])
  const [inventory, setInventory] = useState(null)
  const [refresh, setRefresh] = useState(0)
  const [busy, setBusy] = useState(false)
  const [mapError, setMapError] = useState('')
  const [error, setError] = useState('')
  const closed = departureLabel(trip, now)

  useEffect(() => {
    const controller = new AbortController()
    let pending = false
    async function load() {
      if (pending) return
      pending = true
      try {
        const { data } = await api.get('/trips/' + trip._id + '/seats', { signal: controller.signal })
        setInventory(data)
        setSelected(current => current.filter(number => !data.bookedSeats.includes(number)))
        setMapError('')
      } catch (failure) {
        if (!controller.signal.aborted) setMapError(message(failure))
      } finally { pending = false }
    }
    load()
    const timer = setInterval(load, 5000)
    return () => { controller.abort(); clearInterval(timer) }
  }, [trip._id, refresh])

  function toggle(number) {
    setSelected(current => current.includes(number)
      ? current.filter(seat => seat !== number)
      : current.length < 6 ? [...current, number] : current)
  }

  async function submit(event) {
    event.preventDefault()
    if (!token || !selected.length || closed) return
    const passenger = new FormData(event.currentTarget).get('passenger')
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post('/bookings', { tripId: trip._id, passenger, seatNumbers: selected }, auth(token))
      onBooked(data)
    } catch (failure) {
      setError(message(failure))
      if (failure.response?.status === 409) setRefresh(value => value + 1)
    } finally {
      setBusy(false)
    }
  }

  return <section className="card my-5 space-y-3" aria-labelledby="booking-title">
    <h2 id="booking-title">{trip.source} → {trip.destination}</h2>
    <p className="text-sm text-slate-600">Departure {formatDeparture(trip.departureAt)} · Booking cutoff {formatDeparture(trip.bookingClosesAt)}</p>
    <form className="grid max-w-md gap-3" onSubmit={submit}>
      {mapError && <p role="alert" className="notice">{mapError}</p>}
      {!inventory && !mapError && <p role="status">Loading seat map…</p>}
      {inventory && <SeatMap inventory={inventory} selected={selected} toggle={toggle} disabled={!token || busy || Boolean(closed)} />}
      {closed ? <p role="status" className="font-semibold">{closed}</p> : token ? <>
        <label>Passenger name<input name="passenger" maxLength={80} required /></label>
        <p>{selected.length ? 'Selected seats ' + [...selected].sort((a, b) => a - b).join(', ') : 'Select available seats'}</p>
        <p>Total {price(selected.length * trip.price)}</p>
      </> : <Link to="/login" state={{ from: '/' }} className="underline">Sign in to book seats</Link>}
      {error && <p role="alert" className="notice">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {token && !closed && <button className="button" disabled={busy || !selected.length}>{busy ? 'Reserving…' : 'Confirm booking'}</button>}
        <button type="button" className="secondary" disabled={busy} onClick={onClose}>Close</button>
      </div>
    </form>
  </section>
}
