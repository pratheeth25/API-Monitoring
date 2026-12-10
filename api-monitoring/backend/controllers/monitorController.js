import Monitor from '../models/Monitor.js'
import { infra } from '../config/infrastructure.js'
import { enqueueCheck, waitForCheck } from '../services/monitorQueue.js'
import { httpError } from '../middleware/errors.js'
import { parseTarget } from '../services/targetPolicy.js'
import { deleteMonitor, summarizeMonitor } from '../services/monitorService.js'

export async function listMonitors(req, res) {
  const data = await infra.cache('user:' + req.userId, 'dashboard', async () => {
    const monitors = await Monitor.find({ user: req.userId }).sort({ createdAt: -1 }).lean()
    return Promise.all(monitors.map(summarizeMonitor))
  })
  res.json(data)
}

export async function addMonitor(req, res) {
  const { name, url } = req.body ?? {}
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 80) {
    throw httpError(400, 'Enter a monitor name of up to 80 characters.')
  }
  let target
  try { target = parseTarget(url) } catch (error) { throw httpError(400, error.message) }
  const monitor = await Monitor.create({ user: req.userId, name: name.trim(), url: target.url.href })
  await infra.invalidate('user:' + req.userId)
  res.status(201).json(await summarizeMonitor(monitor.toObject()))
}

export async function removeMonitor(req, res) {
  const monitor = await Monitor.findOne({ _id: req.params.id, user: req.userId }).select('_id').lean()
  if (!monitor || !await deleteMonitor(monitor._id, req.userId)) throw httpError(404, 'Monitor not found.')
  await infra.invalidate('user:' + req.userId)
  res.sendStatus(204)
}

export async function runMonitor(req, res) {
  const monitor = await Monitor.findOne({ _id: req.params.id, user: req.userId }).lean()
  if (!monitor) throw httpError(404, 'Monitor not found.')
  let job
  try { job = await enqueueCheck(monitor._id) } catch { throw httpError(503, 'Monitoring queue is temporarily unavailable.') }
  const completed = await waitForCheck(job)
  res.status(completed ? 200 : 202)
  res.json(await summarizeMonitor(monitor))
}
