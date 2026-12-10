const inIndia = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short'
})

export const formatDeparture = value => inIndia.format(new Date(value)) + ' IST'

export function departureLabel(trip, now) {
  if (now >= Date.parse(trip.departureAt)) return 'Departed'
  if (now >= Date.parse(trip.bookingClosesAt)) return 'Booking closed'
  return ''
}
