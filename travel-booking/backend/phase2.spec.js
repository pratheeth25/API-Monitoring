import express from 'express'
import Redis from 'ioredis'
import { randomUUID } from 'node:crypto'
import request from 'supertest'
import { describe, expect, test } from '@jest/globals'
import { infrastructure } from './config/runtime.js'

describe('Phase 2 HTTP middleware', () => {
  test('protects metrics and includes an instance identity in health responses', async () => {
    process.env.METRICS_TOKEN = 'test-metrics-token'
    delete process.env.REDIS_URL
    const http = express()
    const service = infrastructure(null, 'middleware-test')
    service.install(http, { db: { command: async () => ({ ok: 1 }) } })
    http.get('/api/health', (req, res) => res.json({ status: 'UP' }))
    await request(http).get('/api/health').expect('X-Instance-ID', /^middleware-test-/).expect(200)
    await request(http).get('/api/metrics').expect(401)
    const metrics = await request(http).get('/api/metrics').set('Authorization', 'Bearer test-metrics-token').expect(200)
    expect(metrics.body.requests).toBe(2)
    expect(metrics.body.failed).toBe(1)
    const readiness = await request(http).get('/api/health/readiness').expect(503)
    expect(readiness.body).toEqual({ status: 'DEGRADED', mongo: true, redis: false })
    delete process.env.METRICS_TOKEN
  })

  test('search remains available while mutations fail closed without Redis', async () => {
    delete process.env.REDIS_URL
    const service = infrastructure(null, 'middleware-test')
    const http = express()
    http.get('/trips', service.limit('search', 300, true), (req, res) => res.json([]))
    http.post('/bookings', service.limit('booking', 150), (req, res) => res.sendStatus(201))
    await request(http).get('/trips').expect(200)
    await request(http).post('/bookings').expect(503)
  })
})

const sharedTest = process.env.PHASE_TEST_REDIS_URL ? test : test.skip
sharedTest('two Express replicas share an atomic rate limit counter', async () => {
  process.env.REDIS_URL = process.env.PHASE_TEST_REDIS_URL
  process.env.REDIS_PREFIX = 'test-' + randomUUID()
  const replicas = [infrastructure(Redis, 'shared-test'), infrastructure(Redis, 'shared-test')]
  const apps = replicas.map(replica => {
    const app = express()
    app.post('/check', replica.limit('monitor_check', 2), (req, res) => res.sendStatus(200))
    return app
  })
  try {
    const deadline = Date.now() + 5000
    let first
    do {
      first = await request(apps[0]).post('/check')
      if (first.status !== 503) break
      await new Promise(resolve => setTimeout(resolve, 50))
    } while (Date.now() < deadline)
    expect(first.status).toBe(200)
    await request(apps[1]).post('/check').expect(200)
    await request(apps[0]).post('/check').expect(429)
    await request(apps[1]).post('/check').expect(429)
  } finally {
    for (const replica of replicas) replica.close()
    delete process.env.REDIS_URL
    delete process.env.REDIS_PREFIX
  }
})
test('database reads shed overload and recover when a running read finishes', async () => {
  process.env.MAX_CONCURRENT_DB_READS = '1'
  const service = infrastructure(null, 'read-test')
  delete process.env.MAX_CONCURRENT_DB_READS
  let release
  const current = service.boundedRead(() => new Promise(resolve => { release = resolve }))
  await expect(service.boundedRead(async () => 'second')).rejects.toMatchObject({ status: 503 })
  release('first')
  await expect(current).resolves.toBe('first')
  await expect(service.boundedRead(async () => 'second')).resolves.toBe('second')
})
