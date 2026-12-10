import { useEffect, useState } from 'react'
import axios from 'axios'

const preferenceKey = 'fieldwork.homepageLanguage'
const english = { language: 'en', messages: {} }

function preferredLanguage() {
  try {
    const stored = localStorage.getItem(preferenceKey)
    if (stored === 'hi' || stored === 'kn') return stored
  } catch {
    // The homepage remains usable if storage is disabled.
  }
  return 'en'
}

function savePreference(language) {
  try { localStorage.setItem(preferenceKey, language) } catch { /* Storage is optional. */ }
}

export function useHomepageLanguage(active) {
  const [request, setRequest] = useState(() => ({ language: preferredLanguage() }))
  const [displayed, setDisplayed] = useState(english)
  const [failedRequest, setFailedRequest] = useState(null)

  useEffect(() => {
    if (!active || request.language === 'en' || request.language === displayed.language) return
    const controller = new AbortController()
    async function load() {
      try {
        const { data } = await axios.get(`/api/homepage/translations/${request.language}`, {
          signal: controller.signal, timeout: 10000,
        })
        if (data?.language !== request.language || !data.version || !data.messages
          || typeof data.messages !== 'object' || Array.isArray(data.messages)
          || Object.keys(data.messages).length === 0) throw new Error('Invalid translation response.')
        if (controller.signal.aborted) return
        setDisplayed(data)
        savePreference(data.language)
      } catch {
        if (!controller.signal.aborted) setFailedRequest(request)
      }
    }
    void load()
    return () => controller.abort()
  }, [active, displayed.language, request])

  const { language, messages } = active ? displayed : english
  const failed = request === failedRequest

  function select(language) {
    setRequest({ language })
    if (language === 'en') {
      setDisplayed(english)
      savePreference('en')
    }
  }

  function t(source, values = {}) {
    const message = Object.hasOwn(messages, source) ? messages[source] : source
    return message.replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match)
  }

  return { language, requested: request.language, failed, pending: !failed && request.language !== language, select, t }
}
