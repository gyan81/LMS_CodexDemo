import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { DocumentChatError } from '../services/documentChatError.js'
import { pdfLimits, plainText } from '../services/pdfPassages.js'

const localServer = fileURLToPath(new URL('../mcp/pdfServer.js', import.meta.url))
const extractionErrors = {
  size: 'Choose a PDF no larger than 5 MB.',
  unreadable: 'This PDF could not be read. Try another copy.',
  encrypted: 'This PDF is password-protected. Upload an unlocked copy.',
  pages: 'Choose a PDF with 120 pages or fewer.',
  text_limit: 'This PDF contains too much text. Upload a shorter section.',
}

function transport() {
  const { PDF_MCP_URL, PDF_MCP_TOKEN, PDF_MCP_COMMAND, PDF_MCP_ARGS, PDF_MCP_PYTHON } = process.env
  if (PDF_MCP_URL) {
    const headers = PDF_MCP_TOKEN ? { Authorization: `Bearer ${PDF_MCP_TOKEN}` } : {}
    return new StreamableHTTPClientTransport(new URL(PDF_MCP_URL), { requestInit: { headers } })
  }
  const args = PDF_MCP_COMMAND ? JSON.parse(PDF_MCP_ARGS || '[]') : [localServer]
  if (!Array.isArray(args) || args.some((arg) => typeof arg !== 'string')) {
    throw new Error('Invalid PDF MCP arguments')
  }
  return new StdioClientTransport({
    command: PDF_MCP_COMMAND || process.execPath,
    args,
    stderr: 'ignore',
    env: PDF_MCP_PYTHON ? { PDF_MCP_PYTHON } : {},
  })
}

async function callPdfTool(name, args) {
  const client = new Client({ name: 'fieldwork-document-chat', version: '1.0.0' })
  const timeout = 22000
  const signal = AbortSignal.timeout(timeout)
  try {
    await client.connect(transport(), { signal, timeout })
    const result = await client.callTool({ name, arguments: args }, undefined, { signal, timeout })
    if (result.isError) throw new Error('PDF tool failed')
    return result.structuredContent ?? JSON.parse(result.content.find((item) => item.type === 'text').text)
  } catch {
    throw new DocumentChatError(
      signal.aborted ? 504 : 503,
      signal.aborted ? 'The PDF service took too long. Try again or choose a shorter PDF.' : 'The PDF service is unavailable. Try again.',
    )
  } finally {
    void client.close().catch(() => {})
  }
}

export async function extractPdfText(bytes) {
  const result = await callPdfTool('extract_pdf', { pdfBase64: bytes.toString('base64') })
  if (Object.hasOwn(extractionErrors, result?.error)) throw new DocumentChatError(422, extractionErrors[result.error])
  const pages = result?.pages
  if (!Array.isArray(pages) || pages.length > pdfLimits.pages || pages.some((page) => typeof page !== 'string')
    || pages.reduce((total, page) => total + Buffer.byteLength(page), 0) > pdfLimits.textBytes) {
    throw new DocumentChatError(503, 'The PDF service returned unreadable results. Try again.')
  }
  if (pages.every((page) => !/\p{L}|\p{N}/u.test(page))) {
    throw new DocumentChatError(422, 'This PDF has no searchable text. Upload a searchable copy or run OCR to turn the scanned pages into text.')
  }
  return pages
}

export async function searchPdf(pages, question) {
  const result = await callPdfTool('retrieve_passages', { pages, question })
  const passages = result?.passages
  if (!Array.isArray(passages) || passages.length > pdfLimits.resultCount || passages.some((passage) =>
    !Number.isInteger(passage?.page) || passage.page < 1 || passage.page > pages.length
    || typeof passage.text !== 'string' || passage.text.length > pdfLimits.passage
    || !plainText(passage.text) || !plainText(pages[passage.page - 1]).includes(plainText(passage.text)))) {
    throw new DocumentChatError(503, 'The PDF service could not verify the page references. Try again.')
  }
  return passages
}
