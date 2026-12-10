import { createHash, randomUUID, timingSafeEqual } from 'node:crypto'
import { performance } from 'node:perf_hooks'

const increment = `
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return {n, redis.call('TTL', KEYS[1])}
`
const putIfCurrent = `
if (redis.call('GET', KEYS[1]) or '') == ARGV[1] then
  return redis.call('SET', KEYS[2], ARGV[2], 'EX', ARGV[3])
end
`

export function infrastructure(Redis, appName) {
  const prefix = (process.env.REDIS_PREFIX || 'portfolio') + ':' + appName
  const url = process.env.REDIS_URL
  const seconds = Number(process.env.CACHE_TTL_SECONDS || 30)
  if (!Number.isSafeInteger(seconds) || seconds < 1) throw new Error('CACHE_TTL_SECONDS must be a positive integer.')
  const redis = url ? new Redis(url, {
    enableOfflineQueue: false, maxRetriesPerRequest: 0, connectTimeout: 1500,
    commandTimeout: 1000, retryStrategy: attempt => Math.min(attempt * 200, 3000)
  }) : null
  redis?.on('error', () => {})
  const maxReads = Number(process.env.MAX_CONCURRENT_DB_READS || 24)
  if (!Number.isSafeInteger(maxReads) || maxReads < 1) throw new Error('MAX_CONCURRENT_DB_READS must be a positive integer.')
  let activeReads = 0

  async function boundedRead(load) {
    if (activeReads >= maxReads) {
      throw Object.assign(new Error('Too many database reads in progress. Try again shortly.'), { status: 503 })
    }
    activeReads++
    try { return await load() } finally { activeReads-- }
  }

  const metrics = { requests: 0, successful: 0, failed: 0, elapsedMs: 0, cacheHits: 0, cacheMisses: 0 }
  const hash = value => createHash('sha256').update(value).digest('hex')

  function command(work) {
    return redis?.status === 'ready' ? work(redis) : Promise.reject(new Error('Redis unavailable'))
  }

  async function cache(scope, variant, load) {
    const revisionKey = prefix + ':revision:' + scope
    let revision
    let key
    if (process.env.CACHE_ENABLED !== 'false') {
      try {
        revision = await command(client => client.get(revisionKey)) ?? ''
        key = prefix + ':cache:' + hash(JSON.stringify([scope, variant, revision]))
        const cached = await command(client => client.get(key))
        if (cached !== null) {
          const data = JSON.parse(cached)
          metrics.cacheHits++
          return data
        }
      } catch { key = undefined }
    }
    metrics.cacheMisses++
    const data = await boundedRead(load)
    if (key) {
      await command(client => client.eval(putIfCurrent, 2, revisionKey, key, revision, JSON.stringify(data), seconds)).catch(() => {})
    }
    return data
  }

  async function invalidate(scope) {
    await command(client => client.set(prefix + ':revision:' + scope, randomUUID(), 'EX', seconds * 2)).catch(() => {})
  }

  function limit(name, defaultLimit, failOpen = false) {
    const setting = 'RATE_' + name.toUpperCase()
    const limit = Number(process.env[setting] || defaultLimit)
    if (!Number.isSafeInteger(limit) || limit < 1) throw new Error(setting + ' must be a positive integer.')
    return async (req, res, next) => {
      const key = prefix + ':limit:' + name + ':' + hash(String(req.userId || req.ip))
      let result
      try { result = await command(client => client.eval(increment, 1, key, 60)) } catch {
        if (failOpen) return next()
        return res.status(503).json({ message: 'Request limiter is temporarily unavailable.' })
      }
      const [count, ttl] = result
      if (count > limit) {
        res.set('Retry-After', String(Math.max(ttl, 1)))
        return res.status(429).json({ message: 'Too many requests. Try again shortly.' })
      }
      next()
    }
  }

  function install(app, connection, { queue, extraClose } = {}) {
    const instance = process.env.INSTANCE_ID || appName + '-' + process.pid
    app.use((req, res, next) => {
      const start = performance.now()
      res.set('X-Instance-ID', instance)
      res.once('finish', () => {
        metrics.requests++
        metrics[res.statusCode < 400 ? 'successful' : 'failed']++
        metrics.elapsedMs += performance.now() - start
      })
      next()
    })
    app.get('/api/health/readiness', async (req, res) => {
      const [mongo, redisUp, queueUp] = await Promise.all([
        connection.db?.command({ ping: 1 }, { timeoutMS: 1200 }).then(() => true, () => false) ?? false,
        command(client => client.ping()).then(() => true, () => false),
        queue ? queue.ready() : true
      ])
      res.status(mongo && redisUp && queueUp ? 200 : 503).json({
        status: mongo && redisUp && queueUp ? 'READY' : 'DEGRADED',
        mongo, redis: redisUp, ...(queue ? { queue: queueUp } : {})
      })
    })
    app.get('/api/metrics', async (req, res) => {
      const expected = Buffer.from(process.env.METRICS_TOKEN || '')
      const supplied = Buffer.from(req.get('authorization')?.replace(/^Bearer /, '') || '')
      if (!expected.length || supplied.length !== expected.length || !timingSafeEqual(expected, supplied)) {
        return res.sendStatus(401)
      }
      const averageResponseMs = metrics.requests ? metrics.elapsedMs / metrics.requests : 0
      res.json({
        ...metrics, averageResponseMs, instance,
        memory: process.memoryUsage(), cpu: process.cpuUsage(),
        ...(queue ? { queue: await queue.metrics() } : {})
      })
    })
    return server => {
      let closing = false
      async function close() {
        if (closing) return
        closing = true
        const drain = setTimeout(() => server.closeAllConnections(), 12000)
        drain.unref()
        await new Promise(resolve => server.close(resolve))
        clearTimeout(drain)
        try { await extraClose?.() } finally {
          redis?.disconnect()
          await connection.close()
        }
      }
      process.once('SIGINT', close)
      process.once('SIGTERM', close)
    }
  }

  return { cache, invalidate, limit, install, boundedRead, close: () => redis?.disconnect() }
}
