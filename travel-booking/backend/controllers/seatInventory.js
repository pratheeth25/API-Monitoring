import Booking from '../models/Booking.js'

export async function loadSeatInventory(trip, session) {
  const bookings = await Booking.find({ trip: trip._id, cancelled: false })
    .select('seats seatNumbers').session(session).lean()
  return seatInventory(trip, bookings)
}

export function seatInventory(trip, bookings) {
  const reserved = new Set(bookings.flatMap(booking => booking.seatNumbers ?? []))
  const bookedCount = bookings.reduce((count, booking) => count + booking.seats, 0)
  const totalSeats = trip.availableSeats + bookedCount
  let legacySeats = bookedCount - reserved.size
  for (let number = 1; number <= totalSeats && legacySeats > 0; number++) {
    if (reserved.has(number)) continue
    reserved.add(number)
    legacySeats--
  }
  return { totalSeats, bookedSeats: [...reserved].sort((a, b) => a - b) }
}
