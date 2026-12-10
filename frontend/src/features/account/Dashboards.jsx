import { useRef, useState } from 'react'
import { ArrowRight, BookOpen, ClipboardList } from 'lucide-react'
import { RoleSelect } from './RoleSelect'
import { accountApi, accountError, dashboardPaths, useAccountData } from './accountApi'

const roles = { student: 'Student', faculty: 'Faculty', admin: 'Admin' }
const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' })

function DataState({ request, label, onNavigate }) {
  if (request.status === 'loading') return <p role="status">Loading {label}…</p>
  if (request.status === 'signed-out') {
    return <p>Sign in to continue. <a className="account-link" href="/signin" onClick={onNavigate}>SignIn</a></p>
  }
  return (
    <div className="account-status">
      <p className="account-error" role="alert">Unable to load {label}.</p>
      <button className="button button-dark" type="button" onClick={request.retry}>Retry</button>
    </div>
  )
}

function StudentCourses({ onNavigate }) {
  const request = useAccountData('/student/courses')
  const [saved, setSaved] = useState([])
  const [selected, setSelected] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState({ message: '' })
  if (request.status !== 'ready') return <DataState request={request} label="course options" onNavigate={onNavigate} />

  const added = request.data.filter((course) => course.added || saved.includes(course.id))
  const available = request.data.filter((course) => !course.added && !saved.includes(course.id))

  async function submit(event) {
    event.preventDefault()
    if (submitting || !selected) return
    setSubmitting(true)
    setFeedback({ message: '' })
    try {
      await accountApi.post('/student/courses', { courseId: selected })
      setSaved((previous) => [...previous, selected])
      setSelected('')
      setFeedback({ message: 'Course added to your list.' })
    } catch (error) {
      setFeedback({ message: accountError(error, 'Unable to add this course. Try again.'), error: true, code: error.response?.status })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <h2>Add Course</h2>
      {available.length > 0 ? (
        <form className="preview-form account-form" onSubmit={submit} aria-describedby="course-feedback">
          <fieldset className="registration-fields" disabled={submitting}>
            <legend className="sr-only">Add a course to your list</legend>
            <div className="form-field">
              <label htmlFor="student-course-options">Course options</label>
              <select id="student-course-options" required value={selected} onChange={(event) => setSelected(event.target.value)}>
                <option value="">Choose a course</option>
                {available.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
              </select>
            </div>
            <button className="button button-dark" type="submit">{submitting ? 'Adding…' : feedback.error ? 'Retry' : 'Add to my courses'}</button>
          </fieldset>
        </form>
      ) : (
        <p role="status">{added.length ? 'You’ve added all available courses.' : 'No course options are available.'}</p>
      )}
      <p id="course-feedback" className={feedback.error ? 'account-error' : 'account-feedback'} role="status">{feedback.message}</p>
      {feedback.code === 401 && <a className="account-link" href="/signin" onClick={onNavigate}>SignIn</a>}
      <h3>My courses</h3>
      {added.length ? (
        <ul className="account-list">{added.map(({ id, title }) => <li key={id}>{title}</li>)}</ul>
      ) : <p>No courses added yet.</p>}
    </>
  )
}

function StudentAssignments({ onNavigate }) {
  const request = useAccountData('/student/assignments')
  return (
    <>
      <h2>Assignments</h2>
      {request.status !== 'ready' ? <DataState request={request} label="assignments" onNavigate={onNavigate} />
        : request.data.length === 0 ? <p role="status">No assignments have been assigned yet.</p>
          : (
            <ul className="account-list assignment-list">
              {request.data.map(({ id, title, instructions, assignedAt }) => (
                <li key={id}>
                  <h3>{title}</h3>
                  <p className="account-note">Assigned <time dateTime={assignedAt}>{dateFormat.format(new Date(assignedAt))}</time></p>
                  <p className="assignment-instructions">{instructions}</p>
                </li>
              ))}
            </ul>
          )}
    </>
  )
}

function StudentDashboard({ onNavigate }) {
  const [panel, setPanel] = useState('')
  return (
    <>
      <div className="dashboard-actions" aria-label="Student actions">
        <button className="button button-dark" type="button" aria-expanded={panel === 'courses'} aria-controls="student-panel" onClick={() => setPanel('courses')}>
          <BookOpen size={18} aria-hidden="true" /> Add Course
        </button>
        <button className="button button-accent" type="button" aria-expanded={panel === 'assignments'} aria-controls="student-panel" onClick={() => setPanel('assignments')}>
          <ClipboardList size={18} aria-hidden="true" /> See Assignment
        </button>
      </div>
      <div className="form-panel account-card" id="student-panel" hidden={!panel}>
        {panel === 'courses' && <StudentCourses onNavigate={onNavigate} />}
        {panel === 'assignments' && <StudentAssignments onNavigate={onNavigate} />}
      </div>
    </>
  )
}

function StaffForm({ admin, onNavigate }) {
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState({ message: '' })
  const [invitation, setInvitation] = useState(null)
  const assignmentAttempt = useRef(null)

  async function submit(event) {
    event.preventDefault()
    if (submitting) return
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))
    if (!admin) {
      const fields = JSON.stringify(values)
      if (assignmentAttempt.current?.fields !== fields) {
        assignmentAttempt.current = { fields, requestId: crypto.randomUUID() }
      }
      values.requestId = assignmentAttempt.current.requestId
    }
    setSubmitting(true)
    setFeedback({ message: '' })
    try {
      const { data } = await accountApi.post(admin ? '/invites' : '/faculty/assignments', values)
      if (admin) setInvitation(data)
      assignmentAttempt.current = null
      setFeedback({ message: admin ? 'Invitation created.' : 'Assignment sent.' })
      form.reset()
    } catch (error) {
      setFeedback({ message: accountError(error, 'Unable to complete the request. Try again.'), error: true, code: error.response?.status })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="form-panel account-card" aria-labelledby="staff-title">
      <h2 id="staff-title">{admin ? 'Invite a user' : 'Assign work to a student'}</h2>
      <form className="preview-form account-form" onSubmit={submit} aria-describedby="staff-feedback">
        <fieldset className="registration-fields" disabled={submitting}>
          <legend className="sr-only">{admin ? 'Invitation details' : 'Assignment details'}</legend>
          <label>
            {admin ? 'Email' : 'Student email'}
            <input name="email" type="email" required maxLength={254} />
          </label>
          {admin ? <RoleSelect /> : (
            <>
              <label>Assignment title <input name="title" required maxLength={120} /></label>
              <label>Instructions <textarea name="instructions" required rows={5} maxLength={2000} /></label>
            </>
          )}
          <button className="button button-dark" type="submit">
            {submitting ? 'Submitting…' : admin ? 'Create invitation' : 'Send assignment'} <ArrowRight size={18} aria-hidden="true" />
          </button>
        </fieldset>
      </form>
      <p id="staff-feedback" className={feedback.error ? 'account-error' : 'account-feedback'} role="status">{feedback.message}</p>
      {feedback.code === 401 && <a className="account-link" href="/signin" onClick={onNavigate}>SignIn</a>}
      {invitation && (
        <div className="invitation-details">
          <p>Share this single-use code with <strong>{invitation.email}</strong> for their {roles[invitation.role]} account. It expires in 24 hours.</p>
          <label>
            Invitation code
            <input value={invitation.code} readOnly onFocus={(event) => event.target.select()} />
          </label>
        </div>
      )}
    </section>
  )
}

export function AccountDashboard({ role, navigate, onNavigate }) {
  const session = useAccountData('/session')
  const [signingOut, setSigningOut] = useState(false)
  const [signoutError, setSignoutError] = useState('')

  async function signOut() {
    setSigningOut(true)
    setSignoutError('')
    try {
      await accountApi.post('/signout', {})
      navigate('/signin')
    } catch (error) {
      setSignoutError(accountError(error, 'Unable to sign out. Try again.'))
      setSigningOut(false)
    }
  }

  return (
    <section className="shell account-dashboard" aria-labelledby="account-title">
      <div className="account-dashboard-header">
        <div>
          <h1 id="account-title" tabIndex={-1}>{roles[role]} Dashboard</h1>
          {session.status === 'ready' && <p className="account-note">{session.data.email}</p>}
        </div>
        {session.status === 'ready' && (
          <button className="button button-dark" type="button" onClick={signOut} disabled={signingOut}>
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        )}
      </div>
      {signoutError && <p className="account-error" role="alert">{signoutError}</p>}
      {session.status !== 'ready' ? <DataState request={session} label="your account" onNavigate={onNavigate} />
        : session.data.role !== role ? (
          <p>This dashboard is for {roles[role]} accounts.{' '}
            <a className="account-link" href={dashboardPaths[session.data.role]} onClick={onNavigate}>Go to your dashboard</a>
          </p>
        ) : role === 'student' ? <StudentDashboard onNavigate={onNavigate} />
          : <StaffForm admin={role === 'admin'} onNavigate={onNavigate} />}
    </section>
  )
}
