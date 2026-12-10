import mongoose from 'mongoose'

export const retentionSeconds = Number(process.env.LOG_RETENTION_DAYS || 30) * 86400
if (!Number.isSafeInteger(retentionSeconds) || retentionSeconds < 1) throw new Error('Invalid LOG_RETENTION_DAYS.')

const schema = new mongoose.Schema({
  monitor: { type: mongoose.Schema.Types.ObjectId, ref: 'Monitor', required: true },
  jobId: String,
  ok: { type: Boolean, required: true },
  statusCode: { type: Number, default: null },
  responseTime: { type: Number, required: true },
  checkedAt: { type: Date, required: true }
})

schema.index({ monitor: 1, checkedAt: -1, _id: -1 })
schema.index({ checkedAt: 1 }, { expireAfterSeconds: retentionSeconds, name: 'monitoring_retention' })
schema.index({ jobId: 1 }, { unique: true, partialFilterExpression: { jobId: { $type: 'string' } } })
export default mongoose.model('MonitoringLog', schema)
