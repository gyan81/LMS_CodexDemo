import { Router } from 'express'
import { AdmissionsMcpError, readAdmissionsCounts } from '../data/admissionsMcp.js'

export const dashboardRouter = Router()

dashboardRouter.get(['/admissions', '/enrollments'], async (_request, response) => {
  response.set('Cache-Control', 'no-store')

  try {
    return response.json(await readAdmissionsCounts())
  } catch (error) {
    const mcpError = error instanceof AdmissionsMcpError
    console.error(mcpError ? error.message : 'Admissions dashboard request failed.')
    if (mcpError && error.timedOut) {
      return response.status(504).json({ message: 'Enrollment data took too long to load. Please retry.' })
    }
    return response.status(503).json({ message: 'Enrollment data is temporarily unavailable. Please retry.' })
  }
})
