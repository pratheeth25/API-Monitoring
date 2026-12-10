import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { probeEndpoint } from '../services/monitorService.js'

test('HTTP checks record success and failure without following redirects', async t => {
  let unexpected = false
  const server = createServer((req, res) => {
    if (req.url === '/unexpected') unexpected = true
    if (req.url === '/error') res.statusCode = 500
    if (req.url === '/redirect') {
      res.statusCode = 302
      res.setHeader('Location', '/unexpected')
    }
    res.end('fixture')
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  const origin = 'http://localhost:' + server.address().port
  const env = { NODE_ENV: 'development', TRAVEL_DEV_ORIGIN: origin }

  const passed = await probeEndpoint(origin + '/health', env)
  assert.equal(passed.statusCode, 200)
  assert.equal(passed.ok, true)
  assert.ok(passed.responseTime >= 0)

  const failed = await probeEndpoint(origin + '/error', env)
  assert.equal(failed.statusCode, 500)
  assert.equal(failed.ok, false)

  const redirect = await probeEndpoint(origin + '/redirect', env)
  assert.equal(redirect.statusCode, 302)
  assert.equal(redirect.ok, false)
  assert.equal(unexpected, false)
})
