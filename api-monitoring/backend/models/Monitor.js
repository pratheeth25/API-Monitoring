import mongoose from 'mongoose'

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true, maxlength: 80 },
  lastCheckedAt: Date,
  lastJobId: { type: String, select: false },
  url: { type: String, required: true, maxlength: 2048 }
}, { timestamps: true })

schema.index({ user: 1, url: 1 }, { unique: true })
schema.index({ user: 1, createdAt: -1 })
export default mongoose.model('Monitor', schema)
