import { Router } from 'express'
import { infra } from '../config/infrastructure.js'
import { login, register } from '../controllers/authController.js'

const router = Router()
router.use(infra.limit('auth', 15))
router.post('/register', register)
router.post('/login', login)
export default router
