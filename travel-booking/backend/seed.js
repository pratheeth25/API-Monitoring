import 'dotenv/config'
import { scheduleExistingTrips, tomorrowDeparture } from './config/departures.js'
import mongoose from 'mongoose'
import { connectDatabase } from './config/database.js'
import Trip from './models/Trip.js'

const trips = [
  ['Bengaluru', 'Mysuru', 'Kaveri Express', '07:30', 399, 24],
  ['Pune', 'Mumbai', 'Western Express', '08:00', 499, 26],
  ['Jaipur', 'Udaipur', 'Aravalli Travels', '09:15', 699, 22],
  ['Kochi', 'Munnar', 'Highland Express', '06:45', 549, 18],
  ['Chennai', 'Puducherry', 'Coromandel Coaches', '10:00', 449, 28],
  ['Hyderabad', 'Vijayawada', 'Deccan Travels', '21:30', 799, 20],
  ['Hubballi', 'Goa', 'Coastal Routes', '09:15', 649, 22]
]

try {
  await connectDatabase()
  await Trip.init()
  const result = await Trip.bulkWrite(trips.map(([source, destination, operator, departure, price, availableSeats], index) => ({
    updateOne: {
      filter: { code: 'BUS-' + (index + 1) },
      update: { $setOnInsert: { source, destination, operator, departure, departureAt: tomorrowDeparture(departure), price, availableSeats } },
      upsert: true
    }
  })))
  await scheduleExistingTrips()
  console.log('Sample routes added: ' + result.upsertedCount + ' (existing routes kept).')
} finally {
  await mongoose.disconnect()
}
