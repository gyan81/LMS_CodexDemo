import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import test from 'node:test'
import express from 'express'
import { saveInvite } from '../src/data/accounts.js'
import { pool } from '../src/data/pool.js'
import { accountRouter } from '../src/routes/account.js'
import { newToken, tokenDigest } from '../src/services/accountSecurity.js'

test('sign-in protects roles and scopes assignments and courses to the signed-in student', async () => {
  const client = await pool.connect()
  const originalQuery = pool.query
  let server
  try {
    await client.query('BEGIN')
    pool.query = client.query.bind(client)
    const app = express()
    app.use('/api/account', accountRouter)
    server = app.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const base = `http://127.0.0.1:${server.address().port}/api/account`
    const prefix = randomUUID()
    const password = newToken()

    function request(path, { body, cookie } = {}) {
      const headers = cookie ? { Cookie: cookie } : {}
      if (body) headers['Content-Type'] = 'application/json'
      return fetch(base + path, { method: body ? 'POST' : 'GET', headers, body: JSON.stringify(body) })
    }

    async function signIn(email, role) {
      const response = await request('/signin', { body: { email, role, password } })
      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), { email: email.toLowerCase(), role })
      const cookie = response.headers.get('set-cookie')
      assert.match(cookie, /HttpOnly/)
      assert.match(cookie, /SameSite=Strict/)
      return cookie.split(';', 1)[0]
    }

    const adminEmail = `${prefix}-admin@example.test`
    const firstInvite = newToken()
    await saveInvite(adminEmail, 'admin', tokenDigest(firstInvite))
    const adminActivation = await request('/activate', { body: { email: adminEmail, password, invite: firstInvite } })
    assert.equal(adminActivation.status, 201)
    const admin = await signIn(adminEmail, 'admin')
    const options = await request('/course-options')
    assert.equal(options.status, 200)
    assert.ok((await options.json()).some(({ id }) => id === 'javascript-essentials'))

    async function inviteAndSignIn(name, role, courseId = '') {
      const email = `${prefix}-${name}@example.test`
      const invitation = await request('/invites', { cookie: admin, body: { email, role } })
      assert.equal(invitation.status, 201)
      const { code } = await invitation.json()
      const body = { name, email, password, invite: code, role, courseId, remarks: 'New profile' }
      if (name === 'student') {
        const noName = await request('/signup', { body: { ...body, name: ' ' } })
        assert.equal(noName.status, 400)
        const wrongRole = await request('/signup', { body: { ...body, role: 'admin' } })
        assert.equal(wrongRole.status, 400)
        const badCourse = await request('/signup', { body: { ...body, courseId: 'course-does-not-exist' } })
        assert.equal(badCourse.status, 400)
        assert.match((await badCourse.json()).message, /course is unavailable/)
      }
      const activation = await request('/signup', { body })
      assert.equal(activation.status, 201)
      assert.equal((await activation.json()).role, role)
      const replay = await request('/signup', { body })
      assert.equal(replay.status, 400)
      const { rows: [profile] } = await client.query(
        'SELECT full_name, preferred_course_id, remarks FROM public.lms_accounts WHERE email = $1',
        [email],
      )
      assert.deepEqual(profile, { full_name: name, preferred_course_id: courseId || null, remarks: 'New profile' })
      return { email, cookie: await signIn(email.toUpperCase(), role) }
    }

    const student = await inviteAndSignIn('student', 'student', 'javascript-essentials')
    const other = await inviteAndSignIn('other-student', 'student', 'web-development-foundations')
    const faculty = await inviteAndSignIn('faculty', 'faculty')
    const studentCourses = await request('/student/courses', { cookie: student.cookie })
    assert.deepEqual((await studentCourses.json()).filter(({ added }) => added).map(({ id }) => id), ['javascript-essentials'])

    assert.equal((await request('/signin', { body: { email: student.email, role: 'admin', password } })).status, 401)
    assert.equal((await request('/student/assignments')).status, 401)
    assert.equal((await request('/student/courses', { cookie: faculty.cookie })).status, 403)
    assert.equal((await request('/invites', { cookie: student.cookie, body: { email: other.email, role: 'admin' } })).status, 403)

    const courseId = 'react-fundamentals'
    for (let attempt = 0; attempt < 2; attempt += 1) {
      assert.equal((await request('/student/courses', { cookie: student.cookie, body: { courseId } })).status, 204)
    }
    for (const [cookie, expected] of [[student.cookie, 1], [other.cookie, 0]]) {
      const response = await request('/student/courses', { cookie })
      assert.equal(response.status, 200)
      assert.equal((await response.json()).filter((course) => course.id === courseId && course.added).length, expected)
    }

    const assignment = { email: student.email, title: 'Build a form', instructions: 'Use accessible labels.', requestId: randomUUID() }
    assert.equal((await request('/faculty/assignments', { cookie: student.cookie, body: assignment })).status, 403)
    for (let attempt = 0; attempt < 2; attempt += 1) {
      assert.equal((await request('/faculty/assignments', { cookie: faculty.cookie, body: assignment })).status, 201)
    }
    const studentAssignments = await request('/student/assignments', { cookie: student.cookie })
    assert.deepEqual((await studentAssignments.json()).map(({ title }) => title), [assignment.title])
    const otherAssignments = await request('/student/assignments', { cookie: other.cookie })
    assert.deepEqual(await otherAssignments.json(), [])

    assert.equal((await request('/signout', { cookie: student.cookie, body: {} })).status, 204)
    assert.equal((await request('/session', { cookie: student.cookie })).status, 401)
  } finally {
    pool.query = originalQuery
    if (server?.listening) {
      server.close()
      await once(server, 'close')
    }
    try {
      await client.query('ROLLBACK')
    } finally {
      client.release()
      await pool.end()
    }
  }
})
