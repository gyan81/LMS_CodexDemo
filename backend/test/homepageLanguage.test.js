import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import express from 'express'
import { homepageLanguageRouter } from '../src/routes/homepageLanguage.js'
import { courses } from '../../frontend/src/features/catalog/courses.js'

test('homepage language discovery, translation, cache, and failure recovery', async (t) => {
  const app = express()
  app.use(homepageLanguageRouter)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}/translations`
  t.mock.method(console, 'error', () => {})
  const settings = ['TRANSLATION_MCP_URL', 'TRANSLATION_MCP_COMMAND', 'TRANSLATION_MCP_ARGS']
  const previous = settings.map((key) => process.env[key])
  for (const key of settings) delete process.env[key]
  t.after(() => settings.forEach((key, index) => {
    if (previous[index] === undefined) delete process.env[key]
    else process.env[key] = previous[index]
  }))

  const english = await (await fetch(`${base}/en`)).json()
  assert.deepEqual(english.messages, {})
  assert.equal((await fetch(`${base}/fr`)).status, 400)

  const hindiResponse = await fetch(`${base}/hi`)
  assert.equal(hindiResponse.status, 200)
  const hindi = await hindiResponse.json()
  assert.equal(hindi.version, english.version)
  assert.equal(hindi.messages['Select Language'], 'भाषा चुनें')

  process.env.TRANSLATION_MCP_COMMAND = 'missing-translation-mcp-executable'
  assert.deepEqual(await (await fetch(`${base}/hi`)).json(), hindi)
  assert.equal((await fetch(`${base}/kn`)).status, 503)

  delete process.env.TRANSLATION_MCP_COMMAND
  const kannadaResponse = await fetch(`${base}/kn`)
  assert.equal(kannadaResponse.status, 200)
  const kannada = await kannadaResponse.json()
  assert.equal(kannada.version, english.version)
  assert.equal(kannada.messages['Select Language'], 'ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ')
  for (const { title, description, outcome, prerequisites, curriculum } of courses) {
    for (const bundle of [hindi.messages, kannada.messages]) {
      assert.equal(Object.hasOwn(bundle, title), false)
      for (const source of [description, outcome, prerequisites, ...curriculum]) assert.ok(bundle[source], source)
    }
  }
})
