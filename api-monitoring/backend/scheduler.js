import 'dotenv/config'
import cron from 'node-cron'
import mongoose from 'mongoose'
import Monitor from './models/Monitor.js'
import { connectDatabase } from './config/database.js'
import { closeQueue, enqueueCheck, queueHealth } from './services/monitorQueue.js'

if (!process.env.REDIS_URL) throw new Error('Set REDIS_URL before starting the scheduler.')
await connectDatabase()

async function scheduleChecks() {
  if (!await queueHealth.ready()) {
    console.error('Monitoring queue unavailable. Scheduling will retry on the next tick.')
    return
  }
  const slot = Math.floor(Date.now() / 60000)
  const batch = []
  const flush = async () => {
    const results = await Promise.allSettled(batch.splice(0).map(async id => enqueueCheck(id, slot)))
    const failures = results.filter(result => result.status === 'rejected').length
    if (failures) console.error('Could not enqueue', failures, 'monitor checks.')
  }
  for await (const monitor of Monitor.find().select('_id').sort({ _id: 1 }).lean().cursor()) {
    batch.push(monitor._id)
    if (batch.length === 50) await flush()
  }
  await flush()
}

let active
const task = cron.schedule('* * * * *', () => {
  active = scheduleChecks().catch(() => console.error('Could not schedule monitoring checks.'))
  return active
}, { noOverlap: true })
console.log('Monitoring scheduler ready.')

let closing = false
async function close() {
  if (closing) return
  closing = true
  task.stop()
  await active
  try { await closeQueue() } finally { await mongoose.disconnect() }
}
process.once('SIGINT', close)
process.once('SIGTERM', close)
