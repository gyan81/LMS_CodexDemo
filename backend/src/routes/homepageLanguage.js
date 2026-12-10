import { Router } from 'express'
import { readHomepageTranslation } from '../data/translationMcp.js'
import { sourceVersion, targetLanguages } from '../mcp/homepageTranslations.js'

export const homepageLanguageRouter = Router()

homepageLanguageRouter.get('/translations/:language', async (request, response) => {
  const { language } = request.params
  response.set('Cache-Control', 'no-store')
  if (language === 'en') return response.json({ language, version: sourceVersion, messages: {} })
  if (!targetLanguages.includes(language)) return response.status(400).json({ message: 'Select English, Hindi, or Kannada.' })

  try {
    return response.json(await readHomepageTranslation(language))
  } catch {
    console.error('Homepage translation MCP request failed.')
    return response.status(503).json({ message: 'Translation is temporarily unavailable. Please retry.' })
  }
})
