import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import './EnrollmentDashboard.css'

const countFormat = new Intl.NumberFormat('en-IN')

function isCountList(entries) {
  return Array.isArray(entries) && entries.every((entry) => typeof entry?.name === 'string'
    && Number.isSafeInteger(entry.count) && entry.count > 0)
}

function EnrollmentChart({ entries, title, category }) {
  const chartId = `enrollment-by-${category}`
  const highestCount = entries[0]?.count

  return (
    <section className={`enrollment-chart enrollment-chart-${category}`} aria-labelledby={chartId}>
      <h2 id={chartId}>{title}</h2>
      <ol className="enrollment-bars">
        {entries.map(({ name, count }) => (
          <li className={`enrollment-bar-row${count === highestCount ? ' enrollment-bar-leader' : ''}`} key={name}>
            <div className="enrollment-bar-label">
              <span>{name}</span>
              {count === highestCount && <span className="enrollment-rank">Top</span>}
            </div>
            <div className="enrollment-bar-track">
              <div className="enrollment-bar-fill" aria-hidden="true" style={{ width: `${count / highestCount * 100}%` }} />
              <span className="enrollment-bar-count">{countFormat.format(count)}</span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

export function EnrollmentDashboard() {
  const [result, setResult] = useState({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const heading = useRef(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadCounts() {
      try {
        const { data } = await axios.get('/api/dashboard/admissions', { signal: controller.signal, timeout: 10000 })
        if (!isCountList(data?.byCourse) || !isCountList(data?.byLocation)) {
          throw new TypeError('Invalid enrollment counts')
        }
        if (!controller.signal.aborted) {
          setResult({ status: 'loaded', byCourse: data.byCourse, byLocation: data.byLocation })
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          const timedOut = axios.isAxiosError(error) && (error.code === 'ECONNABORTED' || error.response?.status === 504)
          setResult({ status: 'error', timedOut })
        }
      }
    }

    loadCounts()
    return () => controller.abort()
  }, [attempt])

  function retry() {
    heading.current.focus()
    setResult({ status: 'loading' })
    setAttempt((current) => current + 1)
  }

  const hasCounts = Boolean(result.byCourse?.length || result.byLocation?.length)
  let message = 'Loading enrollment counts…'
  if (result.status === 'error') {
    message = result.timedOut
      ? 'Enrollment counts took too long to load. Select Retry to try again.'
      : 'Enrollment counts are temporarily unavailable. Select Retry to try again.'
  }
  if (result.status === 'loaded') message = hasCounts ? 'Enrollment charts loaded.' : 'No course registrations yet.'

  return (
    <section className="enrollment-dashboard shell" aria-labelledby="dashboard-title">
      <header className="enrollment-dashboard-heading">
        <h1 id="dashboard-title" ref={heading} tabIndex={-1}>Course Enrollment Dashboard</h1>
        <p>See how completed course registrations are distributed across courses and locations.</p>
      </header>
      <p className={hasCounts ? 'sr-only' : 'enrollment-status'} role="status">{message}</p>
      {result.status === 'error' && (
        <button className="button button-dark" type="button" onClick={retry}>Retry</button>
      )}
      {hasCounts && (
        <div className="enrollment-charts">
          <EnrollmentChart entries={result.byCourse} title="Enrollment by Course" category="course" />
          <EnrollmentChart entries={result.byLocation} title="Enrollment by Location" category="location" />
        </div>
      )}
    </section>
  )
}
