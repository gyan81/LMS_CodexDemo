import { json, raw, Router } from 'express'
import { extractPdfText } from '../data/pdfMcp.js'
import { describeDocument, getActiveDocument, runDocumentWork, saveActiveDocument } from '../services/activeDocuments.js'
import { answerDocumentQuestion } from '../services/documentAnswer.js'
import { DocumentChatError } from '../services/documentChatError.js'
import { pdfLimits } from '../services/pdfPassages.js'

export const documentChatRouter = Router()

function fileName(request) {
  const header = request.get('X-PDF-Name')
  if (!header || header.length > 2400) return ''
  try {
    const name = decodeURIComponent(header).split(/[\\/]/u).at(-1).trim()
    return name.length <= 180 && /\.pdf$/iu.test(name) && !/[\p{Cc}\p{Cf}]/u.test(name) ? name : ''
  } catch {
    return ''
  }
}

documentChatRouter.get('/document', (request, response) => {
  response.json({ document: describeDocument(getActiveDocument(request.account.id)) })
})

documentChatRouter.post('/document', raw({ type: 'application/pdf', limit: pdfLimits.bytes, inflate: false }), async (request, response) => {
  if (!request.is('application/pdf')) {
    return response.status(415).json({ message: 'Choose a PDF file.' })
  }
  const name = fileName(request)
  const bytes = request.body
  if (!name || !Buffer.isBuffer(bytes) || bytes.subarray(0, 5).toString('ascii') !== '%PDF-') {
    return response.status(400).json({ message: 'Choose a valid PDF file.' })
  }
  const document = await runDocumentWork(request.account.id, async () => {
    const pages = await extractPdfText(bytes)
    return saveActiveDocument(request.account.id, name, pages)
  })
  return response.status(201).json({ document: describeDocument(document) })
})

documentChatRouter.post('/question', json({ limit: '8kb' }), async (request, response) => {
  const { documentId, question: input } = request.body ?? {}
  const question = typeof input === 'string' ? input.trim() : ''
  if (!question || question.length > pdfLimits.question || typeof documentId !== 'string') {
    return response.status(400).json({ message: 'Ask a question of 1 to 500 characters about the active PDF.' })
  }
  const accountId = request.account.id
  const result = await runDocumentWork(accountId, async () => {
    const document = getActiveDocument(accountId)
    if (!document || document.id !== documentId) {
      throw new DocumentChatError(409, 'The active PDF changed or expired. Load the current PDF or upload it again.')
    }
    const answer = await answerDocumentQuestion(document, question)
    if (getActiveDocument(accountId)?.id !== document.id) {
      throw new DocumentChatError(409, 'The active PDF changed or expired. Load the current PDF or upload it again.')
    }
    return { ...answer, documentId }
  })
  return response.json(result)
})

documentChatRouter.use((error, request, response, next) => {
  if (response.headersSent) return next(error)
  if (error instanceof DocumentChatError) return response.status(error.status).json({ message: error.message })
  if (error.type === 'entity.too.large') {
    const message = request.path === '/document' ? 'Choose a PDF no larger than 5 MB.' : 'The question is too long.'
    return response.status(413).json({ message })
  }
  if (error.type === 'entity.parse.failed') return response.status(400).json({ message: 'Send a valid question.' })
  if (error.type === 'encoding.unsupported') return response.status(415).json({ message: 'Upload the PDF file directly.' })
  console.error('Document chat request failed.', error.code ?? error.name)
  return response.status(500).json({ message: 'The chatbot is unavailable. Try again.' })
})
