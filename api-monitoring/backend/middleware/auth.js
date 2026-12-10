import jwt from 'jsonwebtoken'
import { httpError } from './errors.js'

export function requireAuth(req, res, next) {
  const token = /^Bearer (\S+)$/.exec(req.get('authorization') ?? '')?.[1]
  if (!token) throw httpError(401, 'Sign in first.')
  try {
    req.userId = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'], audience: 'api-monitoring' }).sub
  } catch {
    throw httpError(401, 'Your session expired. Sign in again.')
  }
  next()
}
