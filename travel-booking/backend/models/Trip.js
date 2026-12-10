import mongoose from 'mongoose'

const tripSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true },
  source: { type: String, required: true },
  destination: { type: String, required: true },
  operator: { type: String, required: true },
  departure: { type: String, required: true },
  departureAt: { type: Date, required: true },
  price: { type: Number, required: true, min: 0 },
  availableSeats: { type: Number, required: true, min: 0 }
})

const cityCollation = { locale: 'en', strength: 2 }
tripSchema.index({ source: 1, departureAt: 1 }, { collation: cityCollation })
tripSchema.index({ source: 1, destination: 1, departureAt: 1 }, { collation: cityCollation })
tripSchema.index({ destination: 1, source: 1, departureAt: 1 }, { collation: cityCollation })

export default mongoose.model('Trip', tripSchema)
