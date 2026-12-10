import axios from 'axios'

import http from 'node:http'
import https from 'node:https'
import { performance } from 'node:perf_hooks'
import Monitor from '../models/Monitor.js'
import MonitoringLog, { retentionSeconds } from '../models/MonitoringLog.js'
import { parseTarget, safeLookup } from './targetPolicy.js'

export async function probeEndpoint(url, env = process.env) {
  const start = performance.now()
  let statusCode = null
  let agent
  try {
    const target = parseTarget(url, env)
    const Agent = target.url.protocol === 'https:' ? https.Agent : http.Agent
    agent = new Agent({ lookup: safeLookup(target), keepAlive: false })
    const response = await axios.get(target.url.href, {
      adapter: 'http',
      httpAgent: agent,
      httpsAgent: agent,
      proxy: false,
      maxRedirects: 0,
      timeout: 5000,
      signal: AbortSignal.timeout(5000),
      responseType: 'stream',
      decompress: false,
      validateStatus: () => true
    })
    statusCode = response.status
    response.data.destroy()
  } catch {

  } finally {
    agent?.destroy()
  }

  return {
    statusCode, ok: statusCode >= 200 && statusCode < 300,
    responseTime: Math.round(performance.now() - start), checkedAt: new Date()
  }
}

export async function checkMonitor(id, jobId) {
  const monitor = await Monitor.findById(id).lean()
  if (!monitor) return null
  if (await MonitoringLog.exists({ jobId })) return monitor.user
  const result = await probeEndpoint(monitor.url)
  return Monitor.db.transaction(async session => {
    const updated = await Monitor.updateOne({ _id: id }, { $set: { lastJobId: jobId }, $max: { lastCheckedAt: result.checkedAt } }, { session })
    if (!updated.matchedCount) return null
    await MonitoringLog.updateOne({ jobId }, { $setOnInsert: { monitor: id, ...result } }, { upsert: true, session })
    return monitor.user
  })
}

export async function deleteMonitor(id, user) {
  return Monitor.db.transaction(async session => {
    const monitor = await Monitor.findOneAndDelete({ _id: id, user }, { session })
    if (!monitor) return false
    await MonitoringLog.deleteMany({ monitor: id }, { session })
    return true
  })
}

export async function summarizeMonitor(monitor) {
  const filter = { monitor: monitor._id, checkedAt: { $gte: new Date(Date.now() - retentionSeconds * 1000) } }
  const [history, [totals]] = await Promise.all([
    MonitoringLog.find(filter).sort({ checkedAt: -1, _id: -1 }).limit(30).lean(),
    MonitoringLog.aggregate([
      { $match: filter },
      { $group: { _id: null, count: { $sum: 1 }, passed: { $sum: { $cond: ['$ok', 1, 0] } } } }
    ])
  ])
  const latest = history[0] ?? null
  return {
    ...monitor, retentionDays: retentionSeconds / 86400, latest, status: latest ? (latest.ok ? 'UP' : 'DOWN') : 'PENDING',
    uptime: totals ? 100 * totals.passed / totals.count : null, history
  }
}
