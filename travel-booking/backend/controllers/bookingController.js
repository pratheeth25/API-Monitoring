import mongoose from 'mongoose'
import { createHash } from 'node:crypto'
import { infra } from '../config/infrastructure.js'
import Trip from '../models/Trip.js'
import Booking from '../models/Booking.js'
import { httpError } from '../middleware/errors.js'
import { bookingWindow, departureStatus } from '../config/departures.js'
import { loadSeatInventory } from './seatInventory.js'

export async function listBookings(req, res) {
  const bookings = await infra.boundedRead(() => Booking.find({ user: req.userId })
    .sort({ createdAt: -1 }).populate('trip', 'source destination departure departureAt operator').lean())
  res.json(bookings)
}

export async function book(req, res) {
  const { tripId, seats, passenger, seatNumbers } = req.body ?? {}
  const count = Array.isArray(seatNumbers) ? seatNumbers.length : seats
  if (!mongoose.isObjectIdOrHexString(tripId) || !Number.isInteger(count) || count < 1 || count > 6 ||
      (seatNumbers !== undefined && (!Array.isArray(seatNumbers) ||
        seatNumbers.some(number => !Number.isSafeInteger(number) || number < 1) ||
        new Set(seatNumbers).size !== count || (seats !== undefined && seats !== count))) ||
      typeof passenger !== 'string' || !passenger.trim() || passenger.trim().length > 80) {
    throw httpError(400, 'Choose a trip, enter a passenger name, and select 1 to 6 distinct seats.')
  }

  const key = req.get('Idempotency-Key')
  if (key !== undefined && !/^[!-~]{1,128}$/.test(key)) throw httpError(400, 'Invalid Idempotency-Key.')
  const requestHash = key && createHash('sha256').update(JSON.stringify([
    String(tripId).toLowerCase(), passenger.trim(), count, seatNumbers ? [...seatNumbers].sort((a, b) => a - b) : null
  ])).digest('hex')
  const keyFilter = { user: req.userId, idempotencyKey: key }
  const matchesRequest = existing => {
    if (existing.requestHash !== requestHash) throw httpError(409, 'Idempotency key already used for a different booking.')
    return existing
  }
  let replayed = false
  let booking
  try {
    booking = await mongoose.connection.transaction(async session => {
      replayed = false
      if (key) {
        const existing = await Booking.findOne(keyFilter).select('+requestHash').session(session)
        if (existing) {
          replayed = true
          return matchesRequest(existing)
        }
      }
      const trip = await Trip.findById(tripId).session(session).lean()
      if (!trip) throw httpError(404, 'Trip not found.')
      const { status } = departureStatus(trip.departureAt)
      if (status === 'DEPARTED') throw httpError(409, 'This bus has departed.')
      if (status === 'BOOKING_CLOSED') throw httpError(409, 'Booking closes two hours before departure.')

      const { totalSeats, bookedSeats } = await loadSeatInventory(trip, session)

      const reserved = new Set(bookedSeats)
      const available = Array.from({ length: totalSeats }, (_, i) => i + 1).filter(number => !reserved.has(number))
      const selected = seatNumbers ?? available.slice(0, count)
      if (selected.length !== count || selected.some(number => number > totalSeats || reserved.has(number))) {
        throw httpError(409, 'Those seats are unavailable. Choose different seats.')
      }

      const result = await Trip.updateOne({
        _id: tripId,
        availableSeats: { $gte: count },
        $expr: { $gt: ['$departureAt', { $add: ['$$NOW', bookingWindow] }] }
      }, { $inc: { availableSeats: -count } }, { session })
      if (!result.matchedCount) throw httpError(409, 'Booking is closed or those seats are unavailable.')

      const [created] = await Booking.create([{
        user: req.userId, trip: tripId, passenger: passenger.trim(), seats: count,
        seatNumbers: [...selected].sort((a, b) => a - b), total: count * trip.price,
        ...(key ? { idempotencyKey: key, requestHash } : {})
      }], { session })
      return created
    }, { readConcern: { level: 'snapshot' } })
  } catch (error) {
    if (!key || error.code !== 11000) throw error
    const existing = await Booking.findOne(keyFilter).select('+requestHash')
    if (!existing) throw error
    booking = matchesRequest(existing)
    replayed = true
  }
  if (!replayed) await infra.invalidate('catalogue')
  const data = booking.toObject()
  delete data.idempotencyKey
  delete data.requestHash
  res.status(replayed ? 200 : 201).json(data)
}

export async function cancel(req, res) {
  await mongoose.connection.transaction(async session => {
    const booking = await Booking.findOneAndUpdate(
      { _id: req.params.id, user: req.userId, cancelled: false },
      { $set: { cancelled: true } }, { session }
    )
    if (!booking) throw httpError(404, 'Active booking not found.')
    const trip = await Trip.updateOne({ _id: booking.trip }, { $inc: { availableSeats: booking.seats } }, { session })
    if (!trip.matchedCount) throw new Error('Booking references a missing trip.')
  })
  await infra.invalidate('catalogue')
  res.json({ cancelled: true })
}
