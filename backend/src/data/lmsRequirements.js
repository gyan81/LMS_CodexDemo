import { readFile, stat } from 'node:fs/promises'
import { DocumentChatError } from '../services/documentChatError.js'
import { pdfLimits } from '../services/pdfPassages.js'
import { extractPdfText } from './pdfMcp.js'

const file = new URL('../../../LMSPRD.PDF', import.meta.url)
let cached

export async function readLmsRequirements() {
  let metadata
  try {
    metadata = await stat(file)
  } catch {
    throw new DocumentChatError(503, 'The LMS requirements PDF is unavailable. Try again later.')
  }
  if (!metadata.isFile() || metadata.size > pdfLimits.bytes) {
    throw new DocumentChatError(503, 'The LMS requirements PDF is unavailable. Try again later.')
  }

  const version = `${metadata.mtimeMs}:${metadata.size}`
  if (cached?.version !== version) {
    const extraction = readFile(file).then(extractPdfText).then((pages) => ({ name: 'LMSPRD.PDF', pages }))
    cached = { version, extraction }
    extraction.catch(() => {
      if (cached?.extraction === extraction) cached = undefined
    })
  }
  return cached.extraction
}
