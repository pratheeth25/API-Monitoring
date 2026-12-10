import 'dotenv/config'
import mongoose from 'mongoose'
import { infra } from './config/infrastructure.js'
import express from 'express'
import cors from 'cors'
import { connectDatabase } from './config/database.js'
import User from './models/User.js'
import Monitor from './models/Monitor.js'
import MonitoringLog from './models/MonitoringLog.js'
import authRoutes from './routes/authRoutes.js'
import monitorRoutes from './routes/monitorRoutes.js'
import { errorHandler } from './middleware/errors.js'
import { closeQueue, queueHealth } from './services/monitorQueue.js'

if ((process.env.JWT_SECRET ?? '').length < 32) throw new Error('Set JWT_SECRET in .env to at least 32 characters.')
await connectDatabase()
await Promise.all([User.init(), Monitor.init(), MonitoringLog.init()])

const app = express()
app.disable('x-powered-by')
if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 'loopback')
const attachShutdown = infra.install(app, mongoose.connection, { queue: queueHealth, extraClose: closeQueue })
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5174' }))
app.use(express.json({ limit: '8kb' }))
app.use('/api/auth', authRoutes)
app.use('/api', monitorRoutes)
app.use((req, res) => res.status(404).json({ message: 'Route not found.' }))
app.use(errorHandler)

const port = Number(process.env.PORT || 5001)
const server = app.listen(port, '127.0.0.1', () => console.log('APIWatch API listening on http://127.0.0.1:' + port))
attachShutdown(server)
