import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { accountApi, accountError, dashboardPaths } from './accountApi'
import { RoleSelect } from './RoleSelect'
import { SignupForm } from './SignupForm'

function SignInForm({ navigate }) {
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState({ message: '' })

  async function submit(event) {
    event.preventDefault()
    if (pending) return
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setPending(true)
    setFeedback({ message: '' })
    try {
      const { data } = await accountApi.post('/signin', values)
      navigate(dashboardPaths[data.role])
    } catch (error) {
      setFeedback({ message: accountError(error, 'Unable to complete your request. Try again.'), error: true })
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <form className="preview-form account-form" onSubmit={submit} aria-describedby="account-feedback">
        <fieldset className="registration-fields" disabled={pending}>
          <legend className="sr-only">Sign-in details</legend>
          <label>
            Email
            <input name="email" type="email" autoComplete="username" required maxLength={254} />
          </label>
          <label>
            Password
            <input name="password" type="password" autoComplete="current-password" required maxLength={128} />
          </label>
          <RoleSelect />
          <button className="button button-dark" type="submit">
            {pending ? 'Submitting…' : 'Submit'} <ArrowRight size={18} aria-hidden="true" />
          </button>
        </fieldset>
      </form>
      <p id="account-feedback" className={feedback.error ? 'account-error' : 'account-feedback'} role="status">{feedback.message}</p>
    </>
  )
}

export function AccountForm({ activating, navigate, onNavigate }) {
  return (
    <section className={activating ? 'shell account-layout account-layout-signup' : 'shell account-layout'} aria-labelledby="account-title">
      <div className="form-panel account-card">
        <h1 id="account-title" tabIndex={-1}>{activating ? 'Create your account' : 'Login Screen'}</h1>
        {activating ? <SignupForm /> : <SignInForm navigate={navigate} />}
        {activating ? (
          <p><a className="account-link" href="/signin" onClick={onNavigate}>Go to the Login Screen</a></p>
        ) : (
          <p>New User: <a className="account-link" href="/signin/new" onClick={onNavigate} aria-label="SignIn to create your account">SignIn</a></p>
        )}
      </div>
      <img className="account-photo" src={`${import.meta.env.BASE_URL}images/learner.jpg`} alt="" width="1536" height="1024" loading="lazy" decoding="async" />
    </section>
  )
}
