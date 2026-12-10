import { lookup } from 'node:dns'
import { isIP } from 'node:net'
import ipaddr from 'ipaddr.js'

export function isPublicAddress(address) {
  const ip = ipaddr.process(address)
  return ip.range() === 'unicast' &&
    (ip.kind() === 'ipv4' || ip.match(ipaddr.parse('2000::'), 3))
}

export function parseTarget(input, env = process.env) {
  if (typeof input !== 'string' || input.length > 2048) throw new Error('Enter a valid HTTP or HTTPS URL.')
  const url = URL.parse(input.trim())
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.hash) {
    throw new Error('Use an HTTP or HTTPS URL without credentials or a fragment.')
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, '')
  const configured = env.TRAVEL_DEV_ORIGIN
  const local = env.NODE_ENV === 'development' && url.origin === configured &&
    ['localhost', '127.0.0.1', '::1'].includes(hostname)
  if (!local && (hostname === 'localhost' || hostname.endsWith('.localhost') ||
      (isIP(hostname) && !isPublicAddress(hostname)))) {
    throw new Error('Local and private addresses are blocked.')
  }
  return { url, hostname, local }
}

export function safeLookup(target, resolve = lookup) {
  return (hostname, options, callback) => {
    if (hostname.toLowerCase() !== target.hostname.toLowerCase()) {
      return callback(new Error('Unexpected hostname.'))
    }
    if (target.local) {
      const record = { address: '127.0.0.1', family: 4 }
      return options.all ? callback(null, [record]) : callback(null, record.address, record.family)
    }

    resolve(hostname, { all: true, family: options.family || 0 }, (error, records) => {
      if (error) return callback(error)
      if (!records.length || records.some(record => !isPublicAddress(record.address))) {
        return callback(new Error('Hostname resolves to a blocked address.'))
      }
      return options.all ? callback(null, records) : callback(null, records[0].address, records[0].family)
    })
  }
}
