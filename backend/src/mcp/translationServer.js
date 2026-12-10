import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { targetLanguages, translateHomepageTexts } from './homepageTranslations.js'

const server = new Server({ name: 'fieldwork-translation', version: '1.0.0' }, { capabilities: { tools: {} } })
const tool = {
  name: 'translate_homepage',
  description: 'Translate known English Fieldwork homepage copy into Hindi or Kannada in source order.',
  inputSchema: {
    type: 'object', additionalProperties: false, required: ['sourceLanguage', 'targetLanguage', 'texts'],
    properties: {
      sourceLanguage: { type: 'string', const: 'en' },
      targetLanguage: { type: 'string', enum: targetLanguages },
      texts: { type: 'array', items: { type: 'string' } },
    },
  },
  annotations: { readOnlyHint: true },
}

server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: [tool] }))
server.setRequestHandler(CallToolRequestSchema, ({ params }) => {
  try {
    const { sourceLanguage, targetLanguage, texts } = params.arguments ?? {}
    if (params.name !== tool.name || sourceLanguage !== 'en') throw new Error('Invalid tool call.')
    const payload = { translations: translateHomepageTexts(targetLanguage, texts) }
    return { structuredContent: payload, content: [{ type: 'text', text: JSON.stringify(payload) }] }
  } catch {
    return { isError: true, content: [{ type: 'text', text: 'Unable to translate the supplied homepage copy.' }] }
  }
})

await server.connect(new StdioServerTransport())
