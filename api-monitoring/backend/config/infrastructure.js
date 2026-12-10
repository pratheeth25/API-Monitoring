import Redis from 'ioredis'
import { infrastructure } from './runtime.js'
export const infra = infrastructure(Redis, 'monitor')
