import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import { Bot, Send, X } from 'lucide-react'
import './LmsChatbot.css'

const suggestions = ['What is this PDF for?', 'Which courses are free?']

export function LmsChatbot({ initiallyOpen, t }) {
  const [open, setOpen] = useState(initiallyOpen)
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState([])
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const launcher = useRef(null)
  const panel = useRef(null)
  const heading = useRef(null)
  const log = useRef(null)
  const request = useRef(null)
  const returnFocus = useRef(false)

  useEffect(() => () => request.current?.abort(), [])

  useEffect(() => {
    if (open) heading.current?.focus({ preventScroll: true })
    else if (returnFocus.current) launcher.current?.focus({ preventScroll: true })
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    function handleEscape(event) {
      if (event.key === 'Escape' && !event.defaultPrevented
        && (event.target === document.body || panel.current?.contains(event.target))) {
        returnFocus.current = true
        setOpen(false)
      }
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [open])

  useEffect(() => {
    const conversation = log.current
    if (conversation) conversation.scrollTop = conversation.scrollHeight
  }, [messages, pending, open])

  function close() {
    returnFocus.current = true
    setOpen(false)
  }

  async function ask(text, displayedText = text) {
    if (!text || request.current) return
    const controller = new AbortController()
    request.current = controller
    setPending(displayedText)
    setError('')
    try {
      const { data } = await axios.post('/api/lms-chat/question', { question: text }, {
        signal: controller.signal,
        timeout: 45000,
      })
      setMessages((previous) => [...previous.slice(-19), {
        id: (previous.at(-1)?.id ?? 0) + 1,
        question: displayedText,
        answer: data.answer,
        citations: data.citations,
      }])
      setQuestion((draft) => draft.trim() === text ? '' : draft)
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(failure.response?.data?.message ?? 'The chatbot couldn’t answer right now. Try again.')
      }
    } finally {
      request.current = null
      if (!controller.signal.aborted) setPending('')
    }
  }

  function submit(event) {
    event.preventDefault()
    void ask(question.trim())
  }

  return (
    <>
      <button className="lms-chat-launcher" ref={launcher} type="button" hidden={open}
        aria-label={t('Open LMS chatbot')} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Bot size={29} aria-hidden="true" />
      </button>
      {open && (
        <section className="lms-chat" role="dialog" aria-labelledby="lms-chat-title" ref={panel}>
          <header className="lms-chat-header">
            <Bot size={24} aria-hidden="true" />
            <div>
              <h2 id="lms-chat-title" ref={heading} tabIndex={-1}>{t('LMS chatbot')}</h2>
              <p>{t('Source: LMSPRD.PDF')}</p>
            </div>
            <button className="lms-chat-close" type="button" aria-label={t('Close LMS chatbot')} onClick={close}>
              <X size={22} aria-hidden="true" />
            </button>
          </header>
          <div className="lms-chat-log" role="log" aria-label={t('Conversation')} tabIndex={0} ref={log}>
            {!messages.length && (
              <div className="lms-chat-suggestions">
                <p>{t('Ask about the LMS requirements.')}</p>
                {suggestions.map((text) => (
                  <button key={text} type="button" disabled={Boolean(pending)} onClick={() => { void ask(text, t(text)) }}>{t(text)}</button>
                ))}
              </div>
            )}
            {messages.map((message) => (
              <article className="lms-chat-turn" key={message.id}>
                <p className="lms-chat-question"><strong className="sr-only">{t('You:')} </strong>{message.question}</p>
                <div className="lms-chat-answer">
                  <p><strong className="sr-only">{t('Chatbot:')} </strong>{message.answer}</p>
                  {message.citations.length > 0 && (
                    <ul aria-label={t('PDF sources')} className="lms-chat-citations">
                      {message.citations.map(({ fileName, page }) => <li key={page}>{t('{file}, page {page}', { file: fileName, page })}</li>)}
                    </ul>
                  )}
                </div>
              </article>
            ))}
            {pending && <p className="lms-chat-question"><strong className="sr-only">{t('You:')} </strong>{pending}</p>}
          </div>
          <form className="lms-chat-compose" onSubmit={submit}>
            <p className="lms-chat-status" role="status">{pending ? t('Reading the requirements…') : ''}</p>
            {error && <p className="lms-chat-error" role="alert">{t(error)}</p>}
            <label className="sr-only" htmlFor="lms-chat-question">{t('Your question')}</label>
            <input id="lms-chat-question" maxLength={500} autoComplete="off" placeholder={t('Ask a question')}
              value={question} onChange={(event) => setQuestion(event.target.value)} />
            <button type="submit" aria-label={t('Send question')} disabled={!question.trim() || Boolean(pending)}>
              <Send size={19} aria-hidden="true" />
            </button>
          </form>
        </section>
      )}
    </>
  )
}
