import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

const toolName = 'admissions_counts'
const defaultScript = fileURLToPath(new URL('../../../MCPDEMO/postgres_mcp_server.py', import.meta.url))

export class AdmissionsMcpError extends Error {
  constructor(stage, timedOut) {
    super(`Admissions MCP ${stage} ${timedOut ? 'timed out' : 'failed'}.`)
    this.timedOut = timedOut
  }
}

function readSettings() {
  const timeout = Number(process.env.MCP_TIMEOUT_MS ?? 8000)
  const { MCP_PGDATABASE, MCP_PGUSER, MCP_PGPASSWORD } = process.env
  if (!MCP_PGDATABASE || !MCP_PGUSER || !MCP_PGPASSWORD
      || !Number.isSafeInteger(timeout) || timeout < 1 || timeout > 2147483647) {
    throw new AdmissionsMcpError('configuration', false)
  }

  return {
    timeout,
    server: {
      command: process.env.MCP_PYTHON || 'python',
      args: [process.env.MCP_SERVER_SCRIPT || defaultScript],
      stderr: 'ignore',
      // Pass the dashboard credentials only. PG* credentials used by registration stay in Express.
      env: {
        POSTGRES_MCP_MODE: 'admissions',
        POSTGRES_MCP_PSQL: process.env.MCP_PSQL || 'psql',
        PGHOST: process.env.MCP_PGHOST || '127.0.0.1',
        PGPORT: process.env.MCP_PGPORT || '5432',
        PGDATABASE: MCP_PGDATABASE,
        PGUSER: MCP_PGUSER,
        PGPASSWORD: MCP_PGPASSWORD,
      },
    },
  }
}

function readCountList(entries) {
  if (!Array.isArray(entries)) throw new TypeError('Expected a list of admissions counts.')

  return entries.map((entry) => {
    if (typeof entry?.name !== 'string' || !entry.name
        || !Number.isSafeInteger(entry.count) || entry.count < 1) {
      throw new TypeError('Invalid admissions count.')
    }
    return { name: entry.name, count: entry.count }
  })
}

export async function readAdmissionsCounts() {
  const { timeout, server } = readSettings()
  const signal = AbortSignal.timeout(timeout)
  const options = { signal, timeout }
  const client = new Client({ name: 'fieldwork-dashboard', version: '1.0.0' })
  let stage = 'connection'

  try {
    await client.connect(new StdioClientTransport(server), options)

    stage = 'tool discovery'
    let cursor
    while (true) {
      const page = await client.listTools({ cursor }, options)
      if (page.tools.some(({ name }) => name === toolName)) break
      cursor = page.nextCursor
      if (!cursor) throw new Error('Admissions tool is missing.')
    }

    stage = 'tool call'
    const result = await client.callTool({ name: toolName, arguments: {} }, undefined, options)
    if (result.isError) throw new Error('Admissions tool returned an error.')
    const payload = result.structuredContent ?? JSON.parse(result.content.find(({ type }) => type === 'text').text)

    return { byCourse: readCountList(payload.byCourse), byLocation: readCountList(payload.byLocation) }
  } catch {
    throw new AdmissionsMcpError(stage, signal.aborted)
  } finally {
    // A stalled worker can take longer to exit than the request deadline.
    void client.close().catch(() => {})
  }
}
