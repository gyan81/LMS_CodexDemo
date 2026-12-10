import { useState } from 'react'
import { Aperture } from 'lucide-react'

export function PhotoReveal({ className = '', label, children, t }) {
  const [showColor, setShowColor] = useState(false)

  return (
    <button
      type="button"
      className={`photo-reveal ${className}`}
      aria-label={t('Color view of {subject}', { subject: label })}
      aria-pressed={showColor}
      onClick={() => setShowColor((current) => !current)}
    >
      <span className="photo-image">{children}</span>
      <span className="photo-icon"><Aperture size={17} aria-hidden="true" /></span>
    </button>
  )
}
