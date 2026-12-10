import Trip from '../models/Trip.js'

export const bookingWindow = 2 * 60 * 60 * 1000

export function tomorrowDeparture(time, now = Date.now()) {
  const tomorrowInIndia = new Date(now + 86400000 + 19800000).toISOString().slice(0, 10)
  return new Date(tomorrowInIndia + 'T' + time + ':00+05:30')
}

export function departureStatus(departureAt, now = Date.now()) {
  const departure = new Date(departureAt).getTime()
  const cutoff = departure - bookingWindow
  return {
    bookingClosesAt: new Date(cutoff),
    status: now >= departure ? 'DEPARTED' : now >= cutoff ? 'BOOKING_CLOSED' : 'OPEN'
  }
}

export async function scheduleExistingTrips() {
  const trips = await Trip.find({ departureAt: null }).select('departure').lean()
  if (!trips.length) return
  const now = Date.now()
  await Trip.bulkWrite(trips.map(trip => ({
    updateOne: {
      filter: { _id: trip._id, departureAt: null },
      update: { $set: { departureAt: tomorrowDeparture(trip.departure, now) } }
    }
  })))
}
