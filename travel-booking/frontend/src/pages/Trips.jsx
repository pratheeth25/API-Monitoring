import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import TripCard from '../components/TripCard.jsx'
import BookingForm from '../components/BookingForm.jsx'
import { api, message } from '../services/api.js'

export default function Trips({ session }) {
  const [cities, setCities] = useState({ source: [], destination: [] })
  const [filters, setFilters] = useState({ source: '', destination: '' })
  const [trips, setTrips] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [reference, setReference] = useState('')
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    api.get('/trips', { signal: controller.signal }).then(({ data }) => {
      setCities(Object.fromEntries(['source', 'destination'].map(key =>
        [key, [...new Set(data.map(trip => trip[key]))].sort()])))
    }).catch(failure => { if (!controller.signal.aborted) setError(message(failure)) })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    api.get('/trips', { params: filters, signal: controller.signal })
      .then(({ data }) => setTrips(data))
      .catch(failure => { if (!controller.signal.aborted) setError(message(failure)) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [filters, reference])

  function pick(trip) {
    setSelected(trip)
    setReference('')
  }

  return <div className="space-y-5">
    <section className="rounded-2xl bg-blue-950 p-7 text-white sm:p-10">
      <h1>Find your next bus</h1>
      <p className="mt-2 text-blue-100">Search sample routes across India and reserve up to six seats.</p>
      <div className="mt-5 flex flex-wrap gap-4">
        {['source', 'destination'].map(key => <label key={key}>{key === 'source' ? 'From' : 'To'}
          <select value={filters[key]} onChange={event => setFilters({ ...filters, [key]: event.target.value })}>
            <option value="">All cities</option>
            {cities[key].map(city => <option key={city}>{city}</option>)}
          </select>
        </label>)}
      </div>
    </section>
    {reference && <p role="status" className="card break-all">Booking confirmed. Reference {reference}. <Link className="underline" to="/bookings">View bookings</Link></p>}
    {selected && <BookingForm key={selected._id} trip={selected} token={session?.token} now={now}
      onClose={() => setSelected(null)} onBooked={booking => { setSelected(null); setReference(booking._id) }} />}
    <h2>Available routes</h2>
    {loading ? <p role="status">Loading trips…</p> : error ? <p className="notice" role="alert">{error}</p> :
      trips.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {trips.map(trip => <TripCard key={trip._id} trip={trip} now={now} onBook={pick} />)}
      </div> : <p>No buses match these cities.</p>}
  </div>
}
