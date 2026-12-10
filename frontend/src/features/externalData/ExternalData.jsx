import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import './ExternalData.css'

const usersEndpoint = 'https://jsonplaceholder.typicode.com/users'

export function ExternalData() {
  const [result, setResult] = useState({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const statusMessage = useRef(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadUsers() {
      try {
        const { data } = await axios.get(usersEndpoint, {
          signal: controller.signal,
          timeout: 10000,
        })
        if (!Array.isArray(data)) {
          throw new TypeError('Expected an array of users')
        }
        if (!controller.signal.aborted) {
          setResult({ status: 'loaded', users: data })
        }
      } catch {
        if (!controller.signal.aborted) {
          setResult({ status: 'error' })
        }
      }
    }

    loadUsers()
    return () => controller.abort()
  }, [attempt])

  function retry() {
    statusMessage.current.focus()
    setResult({ status: 'loading' })
    setAttempt((current) => current + 1)
  }

  let message = 'Loading users…'
  if (result.status === 'error') message = 'Unable to load users.'
  if (result.status === 'loaded') {
    const count = result.users.length
    message = count ? `${count} ${count === 1 ? 'user' : 'users'}` : 'No users found.'
  }

  return (
    <section className="external-data shell" aria-labelledby="external-data">
      <h1 id="external-data" tabIndex={-1}>External Data</h1>
      <p ref={statusMessage} className="external-data-status" role="status" tabIndex={-1}>
        {message}
      </p>
      {result.status === 'error' && (
        <button className="button button-dark" type="button" onClick={retry}>Retry</button>
      )}
      {result.users?.length > 0 && (
        <div className="users-table-scroll" role="region" aria-label="Scrollable users table" tabIndex={0}>
          <table className="users-table">
            <caption className="sr-only">External users</caption>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Username</th>
                <th scope="col">Email</th>
                <th scope="col">Phone</th>
                <th scope="col">Company</th>
              </tr>
            </thead>
            <tbody>
              {result.users.map((user) => (
                <tr key={user.id}>
                  <td>{user.name}</td>
                  <td>{user.username}</td>
                  <td>{user.email}</td>
                  <td>{user.phone}</td>
                  <td>{user.company?.name ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
