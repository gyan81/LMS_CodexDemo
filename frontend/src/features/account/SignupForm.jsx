import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { accountApi, accountError, useAccountData } from './accountApi'
import { RoleSelect } from './RoleSelect'

export function SignupForm() {
  const catalog = useAccountData('/course-options')
  const detailsForm = useRef(null)
  const stepHeading = useRef(null)
  const returningToDetails = useRef(false)
  const [role, setRole] = useState('')
  const [step, setStep] = useState('details')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const courses = catalog.data ?? []
  const student = role === 'student'

  useLayoutEffect(() => {
    if (step !== 'details') {
      stepHeading.current?.focus()
    } else if (returningToDetails.current) {
      detailsForm.current?.elements.namedItem('name')?.focus()
    }
  }, [step])

  function continueToInvitation(event) {
    event.preventDefault()
    if (student && courses.length === 0) return
    setError('')
    setStep('invitation')
  }

  function editDetails() {
    returningToDetails.current = true
    setError('')
    setStep('details')
  }

  async function createAccount(event) {
    event.preventDefault()
    if (pending) return
    const details = Object.fromEntries(new FormData(detailsForm.current))
    const invite = new FormData(event.currentTarget).get('invite')
    setPending(true)
    setError('')
    try {
      await accountApi.post('/signup', { ...details, invite })
      setStep('complete')
    } catch (failure) {
      setError(accountError(failure, 'Unable to create your account. Try again.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      {step !== 'complete' && (
        <div hidden={step !== 'details'}>
          <p className="signup-intro">Use the email and user type from your invitation. You’ll enter the code next.</p>
          <form ref={detailsForm} className="preview-form account-form" onSubmit={continueToInvitation}>
            <fieldset className="registration-fields signup-fields">
              <legend className="sr-only">New user details</legend>
              <label>
                Name
                <input name="name" autoComplete="name" required maxLength={120} pattern={String.raw`.*\S.*`} />
              </label>
              <label>
                Email
                <input name="email" type="email" autoComplete="username" required maxLength={254} />
              </label>
              <div className="form-field">
                <label>
                  Password
                  <input name="password" type="password" autoComplete="new-password" required minLength={15} maxLength={128} aria-describedby="password-length" />
                </label>
                <span id="password-length" className="account-note">Use at least 15 characters.</span>
              </div>
              <RoleSelect onChange={(event) => setRole(event.target.value)} />
              <div className="form-field signup-wide">
                <label htmlFor="signup-course">Course</label>
                <select id="signup-course" name="courseId" required={student} disabled={courses.length === 0}
                  aria-describedby={student ? undefined : 'signup-course-hint'}>
                  <option value="">Choose a course</option>
                  {courses.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
                </select>
                {!student && <p id="signup-course-hint" className="account-note">Optional for Faculty and Admin.</p>}
                {catalog.status === 'loading' && <p className="account-note" role="status">Loading course options…</p>}
                {['error', 'signed-out'].includes(catalog.status) && (
                  <div className="signup-course-status">
                    <p className="account-error" role="alert">Unable to load course options.</p>
                    <button className="button button-dark" type="button" onClick={catalog.retry}>Retry</button>
                  </div>
                )}
                {catalog.status === 'ready' && courses.length === 0 && <p className="account-note" role="status">No course options are available.</p>}
              </div>
              <label className="signup-wide">
                Remarks (optional)
                <textarea name="remarks" rows={3} maxLength={500} />
              </label>
              <button className="button button-dark signup-wide" type="submit" disabled={student && courses.length === 0}>
                Continue <ArrowRight size={18} aria-hidden="true" />
              </button>
            </fieldset>
          </form>
        </div>
      )}
      {step === 'invitation' && (
        <div className="signup-invitation">
          <h2 ref={stepHeading} tabIndex={-1}>Verify your invitation</h2>
          <form className="preview-form account-form" onSubmit={createAccount} aria-describedby="signup-error">
            <fieldset className="registration-fields" disabled={pending}>
              <legend className="sr-only">Invitation verification</legend>
              <label>
                Invitation code
                <input name="invite" required maxLength={43} autoComplete="off" spellCheck={false} />
              </label>
              <div className="signup-actions">
                <button className="button button-dark" type="submit">{pending ? 'Creating account…' : 'Create account'}</button>
                <button className="button button-accent" type="button" onClick={editDetails}>Back to details</button>
              </div>
            </fieldset>
          </form>
          <p id="signup-error" className="account-error" role="alert">{error}</p>
        </div>
      )}
      {step === 'complete' && (
        <div className="signup-invitation">
          <h2 ref={stepHeading} tabIndex={-1}>Account created</h2>
          <p>Continue to the Login Screen to sign in.</p>
        </div>
      )}
    </>
  )
}
