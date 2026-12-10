import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isPublicAddress, parseTarget, safeLookup } from '../services/targetPolicy.js'

const dev = { NODE_ENV: 'development', TRAVEL_DEV_ORIGIN: 'http://127.0.0.1:5000' }

test('only the configured TravelBook origin is allowed in development', () => {
  assert.equal(parseTarget('http://127.0.0.1:5000/api/trips', dev).local, true)
  assert.throws(() => parseTarget('http://127.0.0.1:5001/api/trips', dev), /blocked/)
  assert.throws(() => parseTarget('http://127.0.0.1:5000/api/trips', { ...dev, NODE_ENV: 'production' }), /blocked/)
})

test('public targets must use HTTP or HTTPS without credentials', () => {
  assert.equal(parseTarget('https://example.org/health', dev).url.href, 'https://example.org/health')
  assert.throws(() => parseTarget('file:///index.html', dev))
  assert.throws(() => parseTarget('https://user@example.org/', dev))
})

test('address filtering rejects private, link-local, and IPv6 loopback ranges', () => {
  for (const address of ['10.0.0.1', '169.254.169.254', '127.0.0.1', '::1', 'fc00::1', '::ffff:127.0.0.1']) {
    assert.equal(isPublicAddress(address), false, address)
  }
  assert.equal(isPublicAddress('1.1.1.1'), true)
  assert.equal(isPublicAddress('2606:4700:4700::1111'), true)
})

test('the development hostname connects to the loopback address explicitly', async () => {
  const target = parseTarget('http://localhost:5000/api/health', {
    ...dev, TRAVEL_DEV_ORIGIN: 'http://localhost:5000'
  })
  const lookup = safeLookup(target)
  const records = await new Promise((resolve, reject) => {
    lookup('localhost', { all: true }, (error, result) => error ? reject(error) : resolve(result))
  })
  assert.deepEqual(records, [{ address: '127.0.0.1', family: 4 }])
})

test('DNS lookups return the vetted address and reject later private answers', async () => {
  const target = parseTarget('https://fixture.example/')
  const answers = [[{ address: '1.1.1.1', family: 4 }], [{ address: '10.0.0.1', family: 4 }]]
  const pinned = safeLookup(target, (hostname, options, callback) => {
    assert.equal(hostname, 'fixture.example')
    assert.equal(options.all, true)
    callback(null, answers.shift())
  })
  const query = () => new Promise((resolve, reject) => {
    pinned('fixture.example', { all: true }, (error, records) => error ? reject(error) : resolve(records))
  })
  assert.deepEqual(await query(), [{ address: '1.1.1.1', family: 4 }])
  await assert.rejects(query(), /blocked/)
})
