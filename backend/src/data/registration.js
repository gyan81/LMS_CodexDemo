import { pool } from './pool.js'

export async function insertRegistration({ fullName, email, course, location }) {
  const result = await pool.query(
    `INSERT INTO public.registration (full_name, email, course, location)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO NOTHING`,
    [fullName, email, course, location],
  )

  return result.rowCount === 1
}
