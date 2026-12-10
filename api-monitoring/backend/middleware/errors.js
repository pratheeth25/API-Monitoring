export function httpError(status, message) {
  return Object.assign(new Error(message), { status })
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error)
  if (error.code === 11000) return res.status(409).json({ message: 'That entry already exists.' })
  if (error.name === 'CastError' || error.name === 'ValidationError') {
    return res.status(400).json({ message: 'Invalid request data.' })
  }
  if (error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ message: error.type ? 'Invalid request body.' : error.message })
  }
  if (/^(Mongo|Mongoose).*(Network|ServerSelection|PoolCleared|NotConnected|Timeout)/.test(error.name)) {
    console.error('Database request temporarily unavailable:', error.name)
    return res.status(503).json({ message: 'Database temporarily unavailable. Try again shortly.' })
  }
  if (error.status === 503) return res.status(503).json({ message: error.message })
  console.error(error)
  res.status(500).json({ message: 'Something went wrong.' })
}
