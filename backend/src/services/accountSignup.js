import { accountEmail, roles, tokenDigest } from './accountSecurity.js'

export function activationDetails(body) {
  const email = accountEmail(body?.email)
  const digest = tokenDigest(typeof body?.invite === 'string' ? body.invite.trim() : null)
  const password = body?.password
  if (!email || !digest || typeof password !== 'string' || password.length < 15 || password.length > 128) {
    return undefined
  }
  return { email, digest, password }
}

export function signupProfile(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  const remarks = body?.remarks ?? ''
  const role = body?.role
  const courseId = body?.courseId === '' ? null : body?.courseId ?? null
  if (!name || name.length > 120 || name.includes('\0')) return { message: 'Enter a name of 1 to 120 characters.' }
  if (!roles.includes(role)) return { message: 'Choose a user type.' }
  if ((role === 'student' && !courseId) || (courseId !== null
    && (typeof courseId !== 'string' || !/^[a-z0-9-]{1,80}$/.test(courseId)))) {
    return { message: 'Choose a course from the list.' }
  }
  if (typeof remarks !== 'string' || remarks.length > 500 || remarks.includes('\0')) {
    return { message: 'Enter up to 500 characters for remarks.' }
  }
  return { profile: { name, role, courseId, remarks: remarks.trim() } }
}
