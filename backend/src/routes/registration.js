import { json, Router } from 'express'
import { insertRegistration } from '../data/registration.js'
import { validateRegistration } from '../services/registration.js'

export const registrationRouter = Router()

registrationRouter.post(['/registration', '/auth/register'], json({ limit: '8kb' }), async (request, response) => {
  const { values, field, message } = validateRegistration(request.body)

  if (!values) {
    return response.status(400).json({ field, message })
  }

  if (!(await insertRegistration(values))) {
    return response.status(409).json({
      field: 'email',
      message: 'That email is already registered.',
    })
  }

  return response.status(201).json({ message: 'Registration saved.' })
})
