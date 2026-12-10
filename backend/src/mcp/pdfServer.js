import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { pdfLimits, retrievePassages } from '../services/pdfPassages.js'

const extractor = fileURLToPath(new URL('../../../MCPDEMO/extract_pdf.py', import.meta.url))

function extractPdf(pdfBase64) {
  if (typeof pdfBase64 !== 'string' || pdfBase64.length > Math.ceil(pdfLimits.bytes / 3) * 4) {
    return { error: 'size' }
  }
  const bytes = Buffer.from(pdfBase64, 'base64')
  return new Promise((resolve, reject) => {
    const child = execFile(process.env.PDF_MCP_PYTHON || 'python', ['-I', extractor], {
      timeout: 18000,
      maxBuffer: 2 * 1024 * 1024,
      windowsHide: true,
    }, (error, stdout) => {
      if (error) reject(new Error('PDF extractor failed'))
      else {
        try {
          resolve(JSON.parse(stdout))
        } catch {
          reject(new Error('PDF extractor returned invalid data'))
        }
      }
    })
    child.stdin.on('error', () => {})
    child.stdin.end(bytes)
  })
}

const server = new Server({ name: 'fieldwork-pdf', version: '1.0.0' }, { capabilities: { tools: {} } })

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'extract_pdf',
      description: 'Extract searchable PDF text in physical page order.',
      inputSchema: { type: 'object', properties: { pdfBase64: { type: 'string' } }, required: ['pdfBase64'] },
    },
    {
      name: 'retrieve_passages',
      description: 'Find relevant, verbatim text from the supplied pages.',
      inputSchema: {
        type: 'object',
        properties: { pages: { type: 'array', items: { type: 'string' } }, question: { type: 'string' } },
        required: ['pages', 'question'],
      },
    },
  ],
}))

function result(payload) {
  return { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload }
}

server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
  const { pages, pdfBase64, question } = params.arguments ?? {}
  try {
    if (params.name === 'extract_pdf') return result(await extractPdf(pdfBase64))
    if (params.name === 'retrieve_passages' && Array.isArray(pages) && pages.length <= pdfLimits.pages
      && pages.every((page) => typeof page === 'string')
      && typeof question === 'string' && question.length <= pdfLimits.question
      && pages.reduce((total, page) => total + Buffer.byteLength(page), 0) <= pdfLimits.textBytes) {
      return result({ passages: retrievePassages(pages, question) })
    }
  } catch {
    // The MCP client turns tool failures into a short error for the user.
  }
  return { isError: true, content: [{ type: 'text', text: 'The PDF tool could not complete the request.' }] }
})

await server.connect(new StdioServerTransport())
