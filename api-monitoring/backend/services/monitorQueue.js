import { randomUUID } from 'node:crypto'
import { Queue, QueueEvents } from 'bullmq'
import Redis from 'ioredis'

export const queueName = 'monitoring'
export const queuePrefix = (process.env.REDIS_PREFIX || 'portfolio') + '-jobs'
const url = process.env.REDIS_URL
const producer = url ? new Redis(url, {
  enableOfflineQueue: false, maxRetriesPerRequest: 0, connectTimeout: 1500, commandTimeout: 1500
}) : null
producer?.on('error', () => {})
const queue = producer && new Queue(queueName, {
  prefix: queuePrefix, connection: producer,
  defaultJobOptions: {
    attempts: 4, backoff: { type: 'exponential', delay: 1000 },
    removeOnComplete: { age: 86400, count: 100000 },
    removeOnFail: { age: 86400, count: 100000 }
  }
})
queue?.on('error', () => {})
let events
let subscriber

export function enqueueCheck(monitorId, slot) {
  if (producer?.status !== 'ready') throw new Error('Queue unavailable')
  const id = String(monitorId)
  const jobId = slot === undefined ? 'manual-' + randomUUID() : 'scheduled-' + id + '-' + slot
  return queue.add('check', { monitorId: id }, { jobId, deduplication: { id } })
}

export async function waitForCheck(job, timeoutMs = 6500) {
  if (!events) {
    subscriber = new Redis(url, { maxRetriesPerRequest: null, connectTimeout: 1500 })
    subscriber.on('error', () => {})
    events = new QueueEvents(queueName, { prefix: queuePrefix, connection: subscriber })
    events.on('error', () => {})
  }
  let deadline
  try {
    return await Promise.race([
      job.waitUntilFinished(events, timeoutMs).then(() => true, () => false),
      new Promise(resolve => { deadline = setTimeout(() => resolve(false), timeoutMs) })
    ])
  } finally { clearTimeout(deadline) }
}

export const workerStatsKey = queuePrefix + ':worker-timings'
export const queueHealth = {
  async ready() {
    if (producer?.status !== 'ready') return false
    try { await producer.ping(); return true } catch { return false }
  },
  async metrics() {
    if (producer?.status !== 'ready') return { available: false }
    try {
      const [jobs, timing] = await Promise.all([
        queue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed'),
        producer.hgetall(workerStatsKey)
      ])
      const samples = Number(timing.samples || 0)
      return { available: true, ...jobs, workerSamples: samples,
        workerAverageMs: samples ? Number(timing.durationMs) / samples : 0,
        workerAverageQueueWaitMs: samples ? Number(timing.queueWaitMs) / samples : 0 }
    } catch { return { available: false } }
  }
}

export async function closeQueue() {
  await Promise.all([events?.close(), queue?.close()]).finally(() => {
    producer?.disconnect()
    subscriber?.disconnect()
  })
}
