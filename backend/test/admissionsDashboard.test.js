import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { dashboardRouter } from '../src/routes/dashboard.js'

test('admissions keeps both route contracts and recovers from MCP failures', async (t) => {
  const app = express()
  app.use('/api/dashboard', dashboardRouter)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())))
  await once(server, 'listening')

  const base = `http://127.0.0.1:${server.address().port}/api/dashboard`
  process.env.MCP_PYTHON = process.execPath
  process.env.MCP_SERVER_SCRIPT = fileURLToPath(new URL('./fixtures/admissionsMcpFixture.js', import.meta.url))
  process.env.MCP_PGUSER = 'test-reader'
  process.env.MCP_PGPASSWORD = 'test-password'
  process.env.MCP_PGDATABASE = 'fixture'
  process.env.MCP_TIMEOUT_MS = '8000'
  const expected = {
    byCourse: [{ name: 'React', count: 2 }],
    byLocation: [{ name: 'Pune', count: 1 }, { name: 'Unknown', count: 1 }],
  }

  await t.test('discovers the aggregate tool and returns only category names and counts', async () => {
    for (const path of ['admissions', 'enrollments']) {
      const response = await fetch(`${base}/${path}`)
      assert.equal(response.status, 200)
      assert.equal(response.headers.get('cache-control'), 'no-store')
      assert.deepEqual(await response.json(), expected)
    }
  })

  await t.test('returns 503 when the server cannot start and reconnects on the next request', async () => {
    process.env.MCP_PYTHON = 'missing-admissions-mcp-executable'
    const unavailable = await fetch(`${base}/admissions`)
    assert.equal(unavailable.status, 503)
    assert.deepEqual(await unavailable.json(), { message: 'Enrollment data is temporarily unavailable. Please retry.' })

    process.env.MCP_PYTHON = process.execPath
    const recovered = await fetch(`${base}/admissions`)
    assert.equal(recovered.status, 200)
    assert.deepEqual(await recovered.json(), expected)
  })

  await t.test('returns 504 when the MCP tool does not respond before the deadline', async () => {
    process.env.MCP_PGDATABASE = 'stall'
    process.env.MCP_TIMEOUT_MS = '1200'
    const response = await fetch(`${base}/admissions`)
    assert.equal(response.status, 504)
    assert.deepEqual(await response.json(), { message: 'Enrollment data took too long to load. Please retry.' })
  })
})
