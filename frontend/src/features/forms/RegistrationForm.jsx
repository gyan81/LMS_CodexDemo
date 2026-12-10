import { useState } from 'react'
import axios from 'axios'
import { ArrowRight } from 'lucide-react'
import { courses } from '../catalog/courses'

export function RegistrationForm({ selectedCourse, onCourseChange, t }) {
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState(null)

  function fieldError(name) {
    if (feedback?.field === name) {
      return { 'aria-invalid': true, 'aria-describedby': 'registration-status' }
    }
  }

  async function submitRegistration(event) {
    event.preventDefault()
    if (submitting) return

    const values = new FormData(event.currentTarget)
    const fullName = values.get('fullName')
    const email = values.get('email')
    const course = courses.find((item) => item.id === values.get('course'))?.title ?? ''
    const location = values.get('location')

    setSubmitting(true)
    setFeedback(null)

    try {
      await axios.post('/api/registration', { fullName, email, course, location }, {
        timeout: 10000,
        validateStatus: (status) => status === 201,
      })
      setFeedback({ message: 'Registration saved.' })
    } catch (error) {
      const response = axios.isAxiosError(error) ? error.response : undefined

      if ((response?.status === 400 || response?.status === 409) && typeof response.data?.message === 'string') {
        setFeedback({ error: true, field: response.data.field, message: response.data.message })
      } else {
        setFeedback({ error: true, message: 'Registration is unavailable. Try again later.' })
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="preview-form" onSubmit={submitRegistration} onInput={() => setFeedback(null)}>
      <fieldset className="registration-fields" disabled={submitting}>
        <legend className="sr-only">{t('Registration details')}</legend>
        <label>
          {t('Full name')}
          <input name="fullName" autoComplete="name" required maxLength={120} pattern={String.raw`.*\S.*`} {...fieldError('fullName')} />
        </label>
        <label>
          {t('Email address')}
          <input name="email" type="email" autoComplete="email" required maxLength={254} pattern={String.raw`[^\s@]+@[^\s@]+\.[^\s@]+`} {...fieldError('email')} />
        </label>
        <div className="form-field">
          <label htmlFor="registration-course">{t('Course')}</label>
          <select id="registration-course" name="course" value={selectedCourse} required onChange={(event) => onCourseChange(event.target.value)} {...fieldError('course')}>
            <option value="">{t('Select a course')}</option>
            {courses.map((course) => <option key={course.id} value={course.id} lang="en">{course.title}</option>)}
          </select>
        </div>
        <label>
          {t('Location (optional)')}
          <textarea name="location" rows={3} maxLength={500} {...fieldError('location')} />
        </label>
        <button className="button button-dark" type="submit">
          {t(submitting ? 'Submitting…' : 'Submit')} <ArrowRight size={18} aria-hidden="true" />
        </button>
      </fieldset>
      <p className={`form-status${feedback?.error ? ' form-status-error' : ''}`} id="registration-status" role="status">
        {submitting ? t('Saving your registration…') : feedback?.message && t(feedback.message)}
      </p>
    </form>
  )
}
