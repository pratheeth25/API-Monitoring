import mongoose from 'mongoose'

const bookingSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  trip: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', required: true },
  passenger: { type: String, required: true, maxlength: 80 },
  seats: { type: Number, required: true, min: 1, max: 6 },
  seatNumbers: { type: [Number], default: undefined },
  total: { type: Number, required: true, min: 0 },
  idempotencyKey: { type: String, select: false },
  requestHash: { type: String, select: false },
  cancelled: { type: Boolean, default: false }
}, { timestamps: true })

bookingSchema.index({ user: 1, createdAt: -1 })
bookingSchema.index({ trip: 1, cancelled: 1 })
bookingSchema.index({ user: 1, idempotencyKey: 1 }, {
  unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } }
})
export default mongoose.model('Booking', bookingSchema)
