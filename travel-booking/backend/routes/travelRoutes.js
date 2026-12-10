import { Router } from 'express'
import { infra } from '../config/infrastructure.js'
import { getSeats, getTrip, listTrips } from '../controllers/tripController.js'
import { listBookings, book, cancel } from '../controllers/bookingController.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
router.get('/health', (req, res) => res.json({ status: 'UP', service: 'TravelBook' }))
router.get('/trips', infra.limit('search', 300, true), listTrips)
router.get('/trips/:id', getTrip)
router.get('/trips/:id/seats', getSeats)
router.get('/bookings', requireAuth, listBookings)
router.post('/bookings', requireAuth, infra.limit('booking', 150), book)
router.delete('/bookings/:id', requireAuth, infra.limit('booking', 150), cancel)

if (process.env.NODE_ENV === 'development') {
  router.get('/test/slow', async (req, res) => {
    await new Promise(resolve => setTimeout(resolve, 2000))
    res.json({ status: 'UP' })
  })
  router.get('/test/error', (req, res) => res.status(500).json({ status: 'DOWN' }))
}
export default router
