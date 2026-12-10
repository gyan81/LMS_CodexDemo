import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { sourceTexts, sourceVersion } from '../mcp/homepageTranslations.js'

const localServer = fileURLToPath(new URL('../mcp/translationServer.js', import.meta.url))
const toolName = 'translate_homepage'
const cache = new Map()

function transport() {
  const { TRANSLATION_MCP_URL, TRANSLATION_MCP_TOKEN, TRANSLATION_MCP_COMMAND, TRANSLATION_MCP_ARGS } = process.env
  if (TRANSLATION_MCP_URL) {
    const headers = TRANSLATION_MCP_TOKEN ? { Authorization: `Bearer ${TRANSLATION_MCP_TOKEN}` } : {}
    return new StreamableHTTPClientTransport(new URL(TRANSLATION_MCP_URL), { requestInit: { headers } })
  }
  const args = TRANSLATION_MCP_COMMAND ? JSON.parse(TRANSLATION_MCP_ARGS || '[]') : [localServer]
  if (!Array.isArray(args) || args.some((arg) => typeof arg !== 'string')) throw new Error('Invalid MCP command arguments.')
  return new StdioClientTransport({ command: TRANSLATION_MCP_COMMAND || process.execPath, args, stderr: 'ignore' })
}

function placeholders(text) {
  return (text.match(/\{\w+\}/g) ?? []).sort().join(' ')
}

async function requestTranslations(language) {
  const client = new Client({ name: 'fieldwork-homepage', version: '1.0.0' })
  const timeout = 8000
  const options = { timeout, signal: AbortSignal.timeout(timeout) }
  try {
    await client.connect(transport(), options)
    let cursor
    while (true) {
      const page = await client.listTools({ cursor }, options)
      if (page.tools.some(({ name }) => name === toolName)) break
      cursor = page.nextCursor
      if (!cursor) throw new Error('Translation tool not available.')
    }
    const result = await client.callTool({
      name: toolName, arguments: { sourceLanguage: 'en', targetLanguage: language, texts: sourceTexts },
    }, undefined, options)
    if (result.isError) throw new Error('Translation tool failed.')
    const payload = result.structuredContent ?? JSON.parse(result.content.find(({ type }) => type === 'text').text)
    const translated = payload?.translations
    if (!Array.isArray(translated) || translated.length !== sourceTexts.length
      || translated.some((text, index) => typeof text !== 'string' || !text.trim()
        || text.length > 2000 || placeholders(text) !== placeholders(sourceTexts[index]))) {
      throw new Error('Invalid translation result.')
    }
    return { language, version: sourceVersion, messages: Object.fromEntries(sourceTexts.map((text, i) => [text, translated[i]])) }
  } finally {
    void client.close().catch(() => {})
  }
}

export function readHomepageTranslation(language) {
  const key = `${sourceVersion}:${language}`
  if (!cache.has(key)) {
    cache.set(key, requestTranslations(language).catch((error) => {
      cache.delete(key)
      throw error
    }))
  }
  return cache.get(key)
}
