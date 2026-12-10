import { json, Router } from 'express'
import { activateAccount, deleteSession, findAccount, findSession, saveInvite, storeSession } from '../data/accounts.js'
import { listSignupCourses } from '../data/learning.js'
import { accountEmail, checkPassword, hashPassword, newToken, roles, throttleCredentials, tokenDigest } from '../services/accountSecurity.js'
import { activationDetails, signupProfile } from '../services/accountSignup.js'
import { documentChatRouter } from './documentChat.js'
import { learningRouter } from './learning.js'

export const accountRouter = Router()
const sessionLifetime = 8 * 60 * 60
const cookieName = 'fieldwork_session'
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/api/account',
}

function sessionDigest(request) {
  const prefix = `${cookieName}=`
  const cookie = request.headers.cookie?.split(';').map((pair) => pair.trim()).find((pair) => pair.startsWith(prefix))
  return tokenDigest(cookie?.slice(prefix.length))
}

function publicAccount({ email, role }) {
  return { email, role }
}

async function requireAccount(request, response, next) {
  request.account = await findSession(sessionDigest(request))
  if (!request.account) return response.status(401).json({ message: 'Sign in to continue.' })
  return next()
}

accountRouter.use((_request, response, next) => {
  response.set('Cache-Control', 'no-store')
  next()
})
accountRouter.use('/document-chat', requireAccount, documentChatRouter)

accountRouter.use((request, response, next) => {
  if (request.method === 'POST' && !request.is('application/json')) {
    return response.status(415).json({ message: 'Send the request as JSON.' })
  }
  return next()
})
accountRouter.use(json({ limit: '16kb' }))

accountRouter.post('/signin', throttleCredentials, async (request, response) => {
  const email = accountEmail(request.body?.email)
  const { password, role } = request.body ?? {}
  if (!email || typeof password !== 'string' || !password || password.length > 128 || !roles.includes(role)) {
    return response.status(400).json({ message: 'Enter a valid email, password, and user type.' })
  }

  const account = await findAccount(email)
  const matches = await checkPassword(password, account?.password_hash)
  if (!matches || account?.role !== role) {
    return response.status(401).json({ message: 'Email, password, or user type is incorrect.' })
  }

  const token = newToken()
  await storeSession(account.id, tokenDigest(token), sessionDigest(request), sessionLifetime)
  response.cookie(cookieName, token, { ...cookieOptions, maxAge: sessionLifetime * 1000 })
  return response.json(publicAccount(account))
})

accountRouter.get('/course-options', async (_request, response) => {
  return response.json(await listSignupCourses())
})

function activate(signup) {
  return async (request, response) => {
    const details = activationDetails(request.body)
    if (!details) {
      return response.status(400).json({ message: 'Enter your email, invitation code, and a password of 15 to 128 characters.' })
    }

    const { profile, message } = signup ? signupProfile(request.body) : {}
    if (message) return response.status(400).json({ message })

    const { email, digest, password } = details
    const account = await activateAccount(email, digest, await hashPassword(password), profile)
    if (!account.courseAvailable) {
      return response.status(400).json({ message: 'That course is unavailable. Go back and choose another course.' })
    }
    if (!account.email) {
      return response.status(400).json({
        message: signup
          ? 'Check that the invitation is active and matches your email and user type.'
          : 'The invitation code is invalid, expired, or already used.',
      })
    }
    return response.status(201).json(publicAccount(account))
  }
}

accountRouter.post('/activate', throttleCredentials, activate(false))
accountRouter.post('/signup', throttleCredentials, activate(true))

accountRouter.post('/signout', async (request, response) => {
  await deleteSession(sessionDigest(request))
  return response.clearCookie(cookieName, cookieOptions).status(204).end()
})

accountRouter.use(requireAccount)

accountRouter.get('/session', (request, response) => response.json(publicAccount(request.account)))

accountRouter.post('/invites', async (request, response) => {
  if (request.account.role !== 'admin') return response.status(403).json({ message: 'This action is for admins.' })
  const email = accountEmail(request.body?.email)
  const role = request.body?.role
  if (!email || !roles.includes(role)) return response.status(400).json({ message: 'Enter a valid email and user type.' })

  const token = newToken()
  const invite = await saveInvite(email, role, tokenDigest(token))
  if (!invite) return response.status(409).json({ message: 'An account already exists for this email.' })
  return response.status(201).json({ email, role, code: token, expiresAt: invite.expiresAt })
})

accountRouter.use(learningRouter)

accountRouter.use((error, _request, response, next) => {
  if (response.headersSent) return next(error)
  if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large') {
    return response.status(400).json({ message: 'Send a valid request.' })
  }
  console.error('Account request failed.', error.code ?? error.name)
  return response.status(500).json({ message: 'This request is unavailable. Try again.' })
})
