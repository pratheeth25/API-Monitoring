import 'dotenv/config'
import mongoose from 'mongoose'
import { infra } from './config/infrastructure.js'
import { scheduleExistingTrips } from './config/departures.js'
import express from 'express'
import cors from 'cors'
import { connectDatabase } from './config/database.js'
import User from './models/User.js'
import Trip from './models/Trip.js'
import Booking from './models/Booking.js'
import authRoutes from './routes/authRoutes.js'
import travelRoutes from './routes/travelRoutes.js'
import { errorHandler } from './middleware/errors.js'


if ((process.env.JWT_SECRET ?? '').length < 32) throw new Error('Set JWT_SECRET in .env to at least 32 characters.')
await connectDatabase()
await Promise.all([User.init(), Trip.init(), Booking.init()])
await scheduleExistingTrips()

const app = express()
app.disable('x-powered-by')
if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 'loopback')
const attachShutdown = infra.install(app, mongoose.connection)
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }))
app.use(express.json({ limit: '8kb' }))
app.use('/api/auth', authRoutes)
app.use('/api', travelRoutes)
app.use((req, res) => res.status(404).json({ message: 'Route not found.' }))
app.use(errorHandler)

const port = Number(process.env.PORT || 5000)
const server = app.listen(port, '127.0.0.1', () => console.log('TravelBook API listening on http://127.0.0.1:' + port))
attachShutdown(server)
