import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { httpError } from '../middleware/errors.js'

function session(user) {
  return {
    user: { id: user.id, name: user.name, email: user.email },
    token: jwt.sign({}, process.env.JWT_SECRET, { subject: user.id, audience: 'api-monitoring', expiresIn: '1d' })
  }
}

function credentials(body = {}) {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const { password } = body
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
    throw httpError(400, 'Enter a valid email and a password of 8 or more characters (up to 72 bytes).')
  }
  return { email, password }
}

export async function register(req, res) {
  const { email, password } = credentials(req.body)
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : ''
  if (!name || name.length > 80) throw httpError(400, 'Enter a name of up to 80 characters.')
  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12) })
  res.status(201).json(session(user))
}

export async function login(req, res) {
  const { email, password } = credentials(req.body)
  const user = await User.findOne({ email }).select('+passwordHash')
  if (!user || !await bcrypt.compare(password, user.passwordHash)) throw httpError(401, 'Invalid email or password.')
  res.json(session(user))
}
