import mongoose from 'mongoose'
import { infra } from '../config/infrastructure.js'
import Trip from '../models/Trip.js'
import { httpError } from '../middleware/errors.js'
import { departureStatus } from '../config/departures.js'
import { loadSeatInventory } from './seatInventory.js'

export async function listTrips(req, res) {
  const filter = {}
  for (const key of ['source', 'destination']) {
    const value = req.query[key]
    if (value === undefined || value === '') continue
    if (typeof value !== 'string' || value.length > 80) throw httpError(400, 'Invalid city.')
    filter[key] = value.trim()
  }
  const trips = await infra.cache('catalogue', filter, () =>
    Trip.find(filter).collation({ locale: 'en', strength: 2 }).sort({ source: 1, departureAt: 1 }).lean())
  const now = Date.now()
  res.json(trips.map(trip => ({ ...trip, ...departureStatus(trip.departureAt, now) })))
}

export async function getTrip(req, res) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) throw httpError(400, 'Invalid trip ID.')
  const trip = await infra.cache('catalogue', req.params.id, () => Trip.findById(req.params.id).lean())
  if (!trip) throw httpError(404, 'Trip not found.')
  res.json({ ...trip, ...departureStatus(trip.departureAt) })
}

export async function getSeats(req, res) {
  const seats = await infra.boundedRead(() => mongoose.connection.transaction(async session => {
    const trip = await Trip.findById(req.params.id).session(session).lean()
    if (!trip) throw httpError(404, 'Trip not found.')
    return loadSeatInventory(trip, session)
  }, { readConcern: { level: 'snapshot' } }))
  res.json(seats)
}
