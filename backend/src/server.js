import express from 'express'
import { accountRouter } from './routes/account.js'
import { registrationRouter } from './routes/registration.js'
import { dashboardRouter } from './routes/dashboard.js'
import { lmsChatRouter } from './routes/lmsChat.js'
import { homepageLanguageRouter } from './routes/homepageLanguage.js'

const app = express()
const host = '127.0.0.1'
const port = Number(process.env.PORT ?? 3001)

app.disable('x-powered-by')
app.use('/api/account', accountRouter)
app.use('/api', registrationRouter)
app.use('/api/dashboard', dashboardRouter)
app.use('/api/lms-chat', lmsChatRouter)
app.use('/api/homepage', homepageLanguageRouter)

// Express identifies error handlers by their four parameters.
app.use((error, _request, response, next) => {
  if (response.headersSent) return next(error)

  if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large') {
    return response.status(400).json({ message: 'Send a valid registration request.' })
  }

  console.error('Registration request failed.')
  return response.status(500).json({ message: 'Registration is unavailable. Try again later.' })
})

app.listen(port, host, () => {
  console.log(`Registration API listening at http://${host}:${port}`)
})
