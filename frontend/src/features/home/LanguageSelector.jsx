import { useRef } from 'react'
import './LanguageSelector.css'

export function LanguageSelector({ translation }) {
  const { language, requested, failed, pending, select, t } = translation
  const control = useRef(null)
  return (
    <div className="homepage-language">
      <label htmlFor="homepage-language">{t('Select Language')}</label>
      <select id="homepage-language" ref={control} value={failed ? language : requested}
        aria-describedby="homepage-language-status" onChange={(event) => select(event.target.value)}>
        <option value="en" lang="en">English</option>
        <option value="hi" lang="hi">हिन्दी — Hindi</option>
        <option value="kn" lang="kn">ಕನ್ನಡ — Kannada</option>
      </select>
      <p id="homepage-language-status" role="status">{failed
        ? t('Translation is temporarily unavailable. Retry to switch languages.')
        : pending ? t('Loading translation…') : ''}</p>
      {failed && (
        <button type="button" onClick={() => {
          control.current.focus()
          select(requested)
        }}>{t('Retry')}</button>
      )}
    </div>
  )
}
