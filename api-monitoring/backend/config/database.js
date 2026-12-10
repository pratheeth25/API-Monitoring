import mongoose from 'mongoose'

mongoose.connection.on('error', () => console.error('MongoDB connection error.'))

export async function connectDatabase() {
  if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in .env.')
  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000, waitQueueTimeoutMS: 30000 })
  } catch {
    throw new Error('Could not connect to MongoDB. Check the connection settings and network access.')
  }
}
