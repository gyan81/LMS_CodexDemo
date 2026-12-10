import { useState } from 'react'
import { ArrowRight } from 'lucide-react'

export function ContactForm({ t }) {
  const [validated, setValidated] = useState(false)

  function previewInquiry(event) {
    event.preventDefault()
    const message = event.currentTarget.elements.message

    if (!message.value.trim()) {
      message.setCustomValidity(t('Enter a message.'))
      message.reportValidity()
      return
    }

    setValidated(true)
  }

  function clearMessageError(event) {
    event.currentTarget.setCustomValidity('')
  }

  return (
    <form className="preview-form" onSubmit={previewInquiry} onInput={() => setValidated(false)}>
      <label>
        {t('Email address')}
        <input name="email" type="email" autoComplete="email" required maxLength={254} />
      </label>
      <label>
        {t('Your message')}
        <textarea name="message" rows={4} required maxLength={2000} onInput={clearMessageError} />
      </label>
      <button className="button button-dark" type="submit">{t('Preview inquiry')} <ArrowRight size={18} aria-hidden="true" /></button>
      <p className="form-status" role="status">{validated && t('Your inquiry passed validation. This preview did not send a message.')}</p>
    </form>
  )
}
