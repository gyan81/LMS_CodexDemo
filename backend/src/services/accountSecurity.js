import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { isValidEmail } from './registration.js'

const derive = promisify(scrypt)
const passwordOptions = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }
const dummyHash = `${'0'.repeat(32)}:${'0'.repeat(128)}`
export const roles = ['student', 'faculty', 'admin']

export function accountEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return isValidEmail(email) ? email : ''
}

export function newToken() {
  return randomBytes(32).toString('base64url')
}

export function tokenDigest(token) {
  return typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token)
    ? createHash('sha256').update(token).digest('hex')
    : null
}

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const hash = await derive(password, salt, 64, passwordOptions)
  return `${salt}:${hash.toString('hex')}`
}

export async function checkPassword(password, storedHash = dummyHash) {
  const [salt, hash] = storedHash.split(':')
  const expected = Buffer.from(hash, 'hex')
  const actual = await derive(password, salt, expected.length, passwordOptions)
  return timingSafeEqual(expected, actual)
}

export function throttleCredentials(request, response, next) {
  const now = Date.now()
  const email = accountEmail(request.body?.email)
  for (const [key, attempt] of attempts) {
    if (attempt.until <= now) attempts.delete(key)
  }
  const keys = [[`address:${request.ip}`, 60], [`email:${email}`, 10]]
  for (const [key, limit] of keys) {
    const entry = attempts.get(key)
    if (attempts.size >= 2048 || entry?.count >= limit) {
      const seconds = Math.ceil(((entry?.until ?? now + windowMs) - now) / 1000)
      return response.set('Retry-After', String(seconds)).status(429).json({ message: 'Too many attempts. Try again later.' })
    }
  }
  for (const [key] of keys) {
    const entry = attempts.get(key) ?? { count: 0, until: now + windowMs }
    entry.count += 1
    attempts.set(key, entry)
  }
  return next()
}

const attempts = new Map()
const windowMs = 15 * 60 * 1000
