import { Router } from 'express'
import { infra } from '../config/infrastructure.js'
import { requireAuth } from '../middleware/auth.js'
import { addMonitor, listMonitors, removeMonitor, runMonitor } from '../controllers/monitorController.js'

const router = Router()
router.get('/health', (req, res) => res.json({ status: 'UP', service: 'APIWatch' }))
router.use('/monitors', requireAuth)
router.get('/monitors', listMonitors)
router.post('/monitors', infra.limit('monitor_create', 30), addMonitor)
router.delete('/monitors/:id', removeMonitor)
router.post('/monitors/:id/check', infra.limit('monitor_check', 60), runMonitor)
export default router
