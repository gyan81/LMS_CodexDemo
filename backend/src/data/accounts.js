import { pool } from './pool.js'

export async function findAccount(email) {
  const { rows } = await pool.query(
    'SELECT id, email, role, password_hash FROM public.lms_accounts WHERE email = $1',
    [email],
  )
  return rows[0]
}

export async function saveInvite(email, role, digest) {
  const { rows } = await pool.query(
    `INSERT INTO public.lms_account_invites (email, role, token_hash, expires_at)
     SELECT $1::varchar, $2, $3, now() + interval '24 hours'
     WHERE NOT EXISTS (SELECT 1 FROM public.lms_accounts WHERE email = $1)
     ON CONFLICT (email) DO UPDATE SET role = excluded.role,
       token_hash = excluded.token_hash, expires_at = excluded.expires_at
     RETURNING expires_at AS "expiresAt"`,
    [email, role, digest],
  )
  return rows[0]
}

export async function activateAccount(email, digest, passwordHash, profile = {}) {
  const { role = null, name = null, courseId = null, remarks = '' } = profile
  const { rows } = await pool.query(
    `WITH chosen_course AS (
       SELECT id FROM public.lms_course_options WHERE id = $6::text FOR KEY SHARE
     ), redeemed AS (
       DELETE FROM public.lms_account_invites
       WHERE email = $1 AND token_hash = $2 AND expires_at > now()
         AND ($4::text IS NULL OR role = $4)
         AND ($6 IS NULL OR EXISTS (SELECT 1 FROM chosen_course))
       RETURNING email, role
     ), account AS (
       INSERT INTO public.lms_accounts (email, role, password_hash, full_name, preferred_course_id, remarks)
       SELECT email, role, $3, $5, $6, $7 FROM redeemed
       ON CONFLICT (email) DO NOTHING
       RETURNING id, email, role, preferred_course_id
     ), saved_course AS (
       INSERT INTO public.lms_student_courses (student_id, course_id)
       SELECT id, preferred_course_id FROM account
       WHERE role = 'student' AND preferred_course_id IS NOT NULL
     )
     SELECT account.email, account.role, course_status."courseAvailable"
     FROM (SELECT $6 IS NULL OR EXISTS (SELECT 1 FROM chosen_course) AS "courseAvailable") AS course_status
     LEFT JOIN account ON true`,
    [email, digest, passwordHash, role, name, courseId, remarks],
  )
  return rows[0]
}

export async function storeSession(accountId, digest, previousDigest, lifetimeSeconds) {
  await pool.query(
    `WITH removed AS (
       DELETE FROM public.lms_sessions WHERE token_hash = $3 OR expires_at <= now()
     )
     INSERT INTO public.lms_sessions (account_id, token_hash, expires_at)
     VALUES ($1, $2, now() + make_interval(secs => $4))`,
    [accountId, digest, previousDigest, lifetimeSeconds],
  )
}

export async function findSession(digest) {
  if (!digest) return undefined
  const { rows } = await pool.query(
    `SELECT account.id, account.email, account.role
     FROM public.lms_sessions AS session
     JOIN public.lms_accounts AS account ON account.id = session.account_id
     WHERE session.token_hash = $1 AND session.expires_at > now()`,
    [digest],
  )
  return rows[0]
}

export async function deleteSession(digest) {
  if (digest) await pool.query('DELETE FROM public.lms_sessions WHERE token_hash = $1', [digest])
}
