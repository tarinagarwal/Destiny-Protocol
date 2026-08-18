import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { pinoHttp } from 'pino-http'
import { clientOrigins } from './config/env.js'
import { errorHandler } from './middleware/error-handler.js'
import { authRouter } from './routes/auth.js'
import { healthRouter } from './routes/health.js'
import { onboardingRouter } from './routes/onboarding.js'
import { protectedAppRouter } from './routes/protected-app.js'

export const app = express()

app.disable('x-powered-by')
app.set('trust proxy', 1)
app.use(helmet())
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || clientOrigins.includes(origin)) {
        callback(null, true)
        return
      }
      callback(new Error('Origin not allowed by CORS'))
    },
    credentials: true,
  }),
)
app.use(express.json({ limit: '1mb' }))
app.use(
  pinoHttp({
    redact: ['req.headers.authorization', 'req.headers.cookie'],
  }),
)

app.use('/api/health', healthRouter)
app.use('/api/auth', authRouter)
app.use('/api/onboarding', onboardingRouter)
app.use('/api/app', protectedAppRouter)

app.use((_request, response) => {
  response.status(404).json({ error: 'Route not found' })
})

app.use(errorHandler)
