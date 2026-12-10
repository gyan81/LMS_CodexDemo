const mailboxPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}$/
const domainPattern = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/

export function isValidEmail(email) {
  const [mailbox, domain, extra] = email.split('@')
  return email.length <= 254 && extra === undefined && mailboxPattern.test(mailbox)
    && !mailbox.startsWith('.') && !mailbox.endsWith('.') && !mailbox.includes('..')
    && Boolean(domain && domainPattern.test(domain))
}

export function validateRegistration(body) {
  const fullName = typeof body?.fullName === 'string' ? body.fullName.trim() : ''
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const course = typeof body?.course === 'string' ? body.course.trim() : ''
  const location = body?.location === undefined ? '' : body.location

  if (!fullName || fullName.length > 120 || fullName.includes('\0')) {
    return { field: 'fullName', message: 'Enter a full name of up to 120 characters.' }
  }

  if (!isValidEmail(email)) {
    return { field: 'email', message: 'Enter a valid email address.' }
  }

  if (!course || course.length > 120 || course.includes('\0')) {
    return { field: 'course', message: 'Enter a course of up to 120 characters.' }
  }

  if (typeof location !== 'string' || location.length > 500 || location.includes('\0')) {
    return { field: 'location', message: 'Enter a location of up to 500 characters.' }
  }

  return { values: { fullName, email, course, location: location.trim() } }
}
