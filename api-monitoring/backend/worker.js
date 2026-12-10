import 'dotenv/config'
import { performance } from 'node:perf_hooks'
import { Worker } from 'bullmq'
import Redis from 'ioredis'
import mongoose from 'mongoose'
import { connectDatabase } from './config/database.js'
import { infra } from './config/infrastructure.js'
import { checkMonitor } from './services/monitorService.js'
import { queueName, queuePrefix, closeQueue, workerStatsKey } from './services/monitorQueue.js'
import MonitoringLog from './models/MonitoringLog.js'

if (!process.env.REDIS_URL) throw new Error('Set REDIS_URL before starting a monitoring worker.')
const concurrency = Number(process.env.WORKER_CONCURRENCY || 5)
if (!Number.isSafeInteger(concurrency) || concurrency < 1) throw new Error('WORKER_CONCURRENCY must be a positive integer.')
await connectDatabase()
await MonitoringLog.init()

const redis = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: null, connectTimeout: 1500 })
redis.on('error', () => {})
const worker = new Worker(queueName, async job => {
  const start = performance.now()
  const written = await checkMonitor(job.data.monitorId, job.id)
  if (written) await infra.invalidate('user:' + written)
  const durationMs = Math.round(performance.now() - start)
  return { durationMs, queueWaitMs: Math.max(0, (job.processedOn ?? Date.now()) - job.timestamp) }
}, { connection: redis, prefix: queuePrefix, concurrency })

worker.on('error', () => console.error('Monitoring worker infrastructure error.'))
worker.on('failed', (job) => console.error('Monitoring job attempt failed:', job?.id, job?.attemptsMade))
worker.on('completed', (job, timing) => {
  redis.multi().hincrby(workerStatsKey, 'samples', 1)
    .hincrby(workerStatsKey, 'durationMs', timing.durationMs)
    .hincrby(workerStatsKey, 'queueWaitMs', timing.queueWaitMs).exec().catch(() => {})
})
console.log('Monitoring worker started with concurrency', concurrency)

let closing = false
async function close() {
  if (closing) return
  closing = true
  try { await worker.close() } finally {
    redis.disconnect()
    infra.close()
    try { await closeQueue() } finally { await mongoose.disconnect() }
  }
}
process.once('SIGINT', close)
process.once('SIGTERM', close)
