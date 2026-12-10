import { json, Router } from 'express'
import { readLmsRequirements } from '../data/lmsRequirements.js'
import { runDocumentWork } from '../services/activeDocuments.js'
import { answerDocumentQuestion } from '../services/documentAnswer.js'
import { DocumentChatError } from '../services/documentChatError.js'
import { pdfLimits } from '../services/pdfPassages.js'

export const lmsChatRouter = Router()
const limits = new Map()
const rateWindow = 60_000

function limitQuestions(request, response, next) {
  const now = Date.now()
  for (const [ip, usage] of limits) {
    if (usage.until <= now) limits.delete(ip)
  }
  const usage = limits.get(request.ip) ?? { count: 0, until: now + rateWindow }
  if (usage.count >= 30 || (!limits.has(request.ip) && limits.size >= 512)) {
    return response.set('Retry-After', String(Math.ceil((usage.until - now) / 1000)))
      .status(429).json({ message: 'Too many questions. Wait a moment and try again.' })
  }
  usage.count += 1
  limits.set(request.ip, usage)
  return next()
}

lmsChatRouter.use((_request, response, next) => {
  response.set('Cache-Control', 'no-store')
  next()
})

lmsChatRouter.post('/question', json({ limit: '8kb' }), limitQuestions, async (request, response) => {
  if (!request.is('application/json')) return response.status(415).json({ message: 'Send the question as JSON.' })
  const input = request.body?.question
  const question = typeof input === 'string' ? input.trim() : ''
  if (!question || question.length > pdfLimits.question) {
    return response.status(400).json({ message: 'Enter a question of 1 to 500 characters.' })
  }
  const result = await runDocumentWork(`homepage:${request.ip}`, async () => {
    const document = await readLmsRequirements()
    return answerDocumentQuestion(document, question)
  })
  return response.json(result)
})

lmsChatRouter.use((error, _request, response, next) => {
  if (response.headersSent) return next(error)
  if (error instanceof DocumentChatError) return response.status(error.status).json({ message: error.message })
  if (error.type === 'entity.too.large') return response.status(413).json({ message: 'The question is too long.' })
  if (error.type === 'entity.parse.failed') return response.status(400).json({ message: 'Send a valid question.' })
  console.error('LMS chatbot request failed.', error.code ?? error.name)
  return response.status(503).json({ message: 'The LMS chatbot is unavailable. Try again.' })
})
