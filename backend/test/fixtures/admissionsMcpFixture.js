import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'

const server = new Server({ name: 'test-admissions', version: '1.0.0' }, { capabilities: { tools: {} } })
let discovered = false

server.setRequestHandler(ListToolsRequestSchema, () => {
  discovered = true
  return {
    tools: [{ name: 'admissions_counts', inputSchema: { type: 'object', additionalProperties: false } }],
  }
})

server.setRequestHandler(CallToolRequestSchema, ({ params }, { signal }) => {
  if (!discovered || params.name !== 'admissions_counts' || Object.keys(params.arguments).length) {
    throw new Error('Discover admissions_counts and call it without arguments.')
  }
  if (process.env.PGDATABASE === 'stall') {
    return new Promise((resolve) => signal.addEventListener('abort', () => resolve({ content: [] }), { once: true }))
  }
  const counts = {
    byCourse: [{ name: 'React', count: 2, extra: 'omit this field' }],
    byLocation: [{ name: 'Pune', count: 1 }, { name: 'Unknown', count: 1 }],
  }
  return { content: [{ type: 'text', text: JSON.stringify(counts) }] }
})

await server.connect(new StdioServerTransport())
