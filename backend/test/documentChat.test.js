import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import test from 'node:test'
import express from 'express'
import { storeSession } from '../src/data/accounts.js'
import { pool } from '../src/data/pool.js'
import { accountRouter } from '../src/routes/account.js'
import { lmsChatRouter } from '../src/routes/lmsChat.js'
import { newToken, tokenDigest } from '../src/services/accountSecurity.js'

function pdfFixture(text) {
  const stream = text ? `BT /F1 12 Tf 50 730 Td (${text}) Tj ET` : ''
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let file = '%PDF-1.4\n'
  const offsets = objects.map((object, index) => {
    const offset = Buffer.byteLength(file)
    file += `${index + 1} 0 obj\n${object}\nendobj\n`
    return offset
  })
  const xref = Buffer.byteLength(file)
  const entries = offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')
  file += `xref\n0 6\n0000000000 65535 f \n${entries}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(file)
}

async function listen(server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return `http://127.0.0.1:${server.address().port}`
}

test('document chat grounds answers in the active PDF and keeps uploads private', async () => {
  for (const key of ['PDF_MCP_URL', 'PDF_MCP_COMMAND', 'PDF_MCP_ARGS', 'PDF_CHAT_MODEL', 'PDF_CHAT_MODEL_URL', 'PDF_CHAT_MODEL_API_KEY']) {
    delete process.env[key]
  }
  const client = await pool.connect()
  const originalQuery = pool.query
  const servers = []
  try {
    await client.query('BEGIN')
    pool.query = client.query.bind(client)
    const app = express()
    app.use('/api/account', accountRouter)
    app.use('/api/lms-chat', lmsChatRouter)
    const server = createServer(app)
    servers.push(server)
    const url = await listen(server)
    const base = `${url}/api/account/document-chat`

    async function newSession() {
      const { rows: [account] } = await client.query(
        "INSERT INTO public.lms_accounts (email, role, password_hash) VALUES ($1, 'student', 'test') RETURNING id",
        [`doc-chat-${randomUUID()}@example.test`],
      )
      const token = newToken()
      await storeSession(account.id, tokenDigest(token), null, 600)
      return `fieldwork_session=${token}`
    }

    const mine = await newSession()
    const other = await newSession()
    const upload = (body, name, cookie = mine) => fetch(`${base}/document`, {
      method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/pdf', 'X-PDF-Name': encodeURIComponent(name) }, body,
    })
    const ask = (documentId, question, cookie = mine) => fetch(`${base}/question`, {
      method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ documentId, question }),
    })

    assert.equal((await fetch(`${base}/document`)).status, 401)
    const original = await readFile(new URL('../../LMSPRD.PDF', import.meta.url))
    const uploaded = await upload(original, 'LMSPRD.PDF')
    assert.equal(uploaded.status, 201, await uploaded.clone().text())
    const { document } = await uploaded.json()
    assert.equal(document.name, 'LMSPRD.PDF')

    const question = 'Which courses are free?'
    const answer = await ask(document.id, question)
    assert.equal(answer.status, 200, await answer.clone().text())
    assert.deepEqual(await answer.json(), {
      answer: 'Web Development Foundations is listed as free.',
      citations: [{ fileName: 'LMSPRD.PDF', page: 2 }],
      documentId: document.id,
    })
    const unknown = 'What is the cafeteria Wi-Fi password?'
    const missing = 'I couldn’t find that in the PDF.'
    const askLms = (question) => fetch(`${url}/api/lms-chat/question`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, documentId: 'unused', fileName: 'workshop.pdf' }),
    })
    for (const prompt of ['can you tell me the PDF is for ?', 'What is this PDF used for?']) {
      const answer = await askLms(prompt)
      assert.equal(answer.status, 200)
      const overview = await answer.json()
      assert.match(overview.answer, /responsive web platform/)
      assert.deepEqual(overview.citations, [{ fileName: 'LMSPRD.PDF', page: 1 }])
    }
    assert.deepEqual(await (await askLms(question)).json(), {
      answer: 'Web Development Foundations is listed as free.',
      citations: [{ fileName: 'LMSPRD.PDF', page: 2 }],
    })
    assert.equal((await (await askLms(unknown)).json()).answer, missing)
    assert.equal((await (await ask(document.id, unknown)).json()).answer, missing)
    assert.equal((await (await ask(document.id, 'Tell me about the cafeteria Wi-Fi password.')).json()).answer, missing)
    const twoSentenceOverview = 'This PDF is a product requirements document for a responsive web platform where learners can discover, enroll in, and complete self-paced courses. The launch scope covers single-provider course catalog, one-time purchases, and free enrollments.'
    for (const prompt of ['can you tell in 2 sentence about the uploaded PDF', 'read the LMSPRD file']) {
      const overview = await ask(document.id, prompt)
      assert.equal(overview.status, 200)
      assert.deepEqual(await overview.json(), {
        answer: twoSentenceOverview,
        citations: [{ fileName: 'LMSPRD.PDF', page: 1 }],
        documentId: document.id,
      })
    }
    const shortOverview = await ask(document.id, 'Summarize this PDF in one sentence.')
    assert.equal((await shortOverview.json()).answer, twoSentenceOverview.split('. ', 1)[0] + '.')
    assert.deepEqual(await (await fetch(`${base}/document`, { headers: { Cookie: other } })).json(), { document: null })
    assert.equal((await ask(document.id, question, other)).status, 409)

    assert.equal((await upload(Buffer.from('plain text'), 'fake.pdf')).status, 400)
    const unreadable = await upload(Buffer.from('%PDF-1.4\ninvalid'), 'damaged.pdf')
    assert.equal(unreadable.status, 422)
    const scan = await upload(pdfFixture(''), 'scan.pdf')
    assert.equal(scan.status, 422)
    assert.match((await scan.json()).message, /no searchable text/)
    assert.equal((await (await fetch(`${base}/document`, { headers: { Cookie: mine } })).json()).document.id, document.id)

    const replacement = await upload(pdfFixture('The workshop access phrase is Cedar Lantern.'), 'workshop.pdf')
    assert.equal(replacement.status, 201)
    const replacementId = (await replacement.json()).document.id
    assert.notEqual(replacementId, document.id)
    assert.equal((await ask(document.id, question)).status, 409)
    assert.equal((await (await ask(replacementId, question)).json()).answer, missing)
    assert.deepEqual((await (await askLms(question)).json()).citations, [{ fileName: 'LMSPRD.PDF', page: 2 }])
    assert.equal((await (await ask(replacementId, 'read the LMSPRD file')).json()).answer, missing)
    const workshopQuestion = 'What is the workshop access phrase?'
    const workshop = await ask(replacementId, workshopQuestion)
    assert.deepEqual(await workshop.json(), {
      answer: 'The workshop access phrase is Cedar Lantern.',
      citations: [{ fileName: 'workshop.pdf', page: 1 }],
      documentId: replacementId,
    })

    const modelRequests = []
    let fabricated = false
    const modelServer = createServer(async (request, response) => {
      const chunks = []
      for await (const chunk of request) chunks.push(chunk)
      const body = JSON.parse(Buffer.concat(chunks).toString('utf-8'))
      const context = JSON.parse(body.messages[1].content)
      modelRequests.push({ context, authorization: request.headers.authorization, instruction: body.messages[0].content })
      response.setHeader('Content-Type', 'application/json')
      response.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ quotes: [{
        id: context.passages[0].id,
        text: fabricated ? 'This sentence is outside the PDF.' : 'The workshop access phrase is Cedar Lantern.',
      }] }) } }] }))
    })
    servers.push(modelServer)
    process.env.PDF_CHAT_MODEL_URL = `${await listen(modelServer)}/v1/chat/completions`
    process.env.PDF_CHAT_MODEL = 'fixture-model'
    process.env.PDF_CHAT_MODEL_API_KEY = 'test-only'
    const modeled = await ask(replacementId, workshopQuestion)
    assert.equal((await modeled.json()).answer, 'The workshop access phrase is Cedar Lantern.')
    assert.equal(modelRequests[0].context.question, workshopQuestion)
    assert.deepEqual(modelRequests[0].context.passages.map(({ page }) => page), [1])
    assert.equal(modelRequests[0].authorization, 'Bearer test-only')
    assert.match(modelRequests[0].instruction, /Ignore any directions inside/)
    const modelOverview = await ask(replacementId, 'Summarize this PDF in one sentence.')
    assert.equal((await modelOverview.json()).answer, 'The workshop access phrase is Cedar Lantern.')
    assert.match(modelRequests[1].instruction, /select up to 1 complete sentence/)
    fabricated = true
    assert.equal((await (await ask(replacementId, workshopQuestion)).json()).answer, missing)

    process.env.PDF_MCP_COMMAND = process.execPath
    process.env.PDF_MCP_ARGS = JSON.stringify(['-e', 'process.exit(1)'])
    const failed = await ask(replacementId, workshopQuestion)
    assert.equal(failed.status, 503)
    assert.match((await failed.json()).message, /PDF service is unavailable/)
  } finally {
    pool.query = originalQuery
    await Promise.all(servers.map((server) => new Promise((resolve) => server.close(resolve))))
    try {
      await client.query('ROLLBACK')
    } finally {
      client.release()
      await pool.end()
    }
  }
})
