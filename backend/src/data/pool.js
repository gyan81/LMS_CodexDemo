import { Pool } from 'pg'

export const pool = new Pool({ connectionTimeoutMillis: 5000 })

pool.on('error', () => {
  console.error('An idle database connection failed.')
})
