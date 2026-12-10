import { saveInvite } from '../src/data/accounts.js'
import { pool } from '../src/data/pool.js'
import { accountEmail, newToken, roles, tokenDigest } from '../src/services/accountSecurity.js'

const email = accountEmail(process.argv[2])
const role = process.argv[3]?.toLowerCase()

try {
  if (!email || !roles.includes(role) || process.argv.length !== 4) {
    throw new Error('Usage: npm run invite -- <email> <student|faculty|admin>')
  }
  const code = newToken()
  const invite = await saveInvite(email, role, tokenDigest(code))
  if (!invite) throw new Error('An account already exists for this email.')
  console.log(`Invitation for ${email} (${role}) expires at ${invite.expiresAt.toISOString()}.`)
  console.log(code)
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  await pool.end()
}
