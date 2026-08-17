import { Router } from 'express'
import { requireAuth, requireKyc } from '../middleware/auth.js'

export const protectedAppRouter = Router()

protectedAppRouter.use(requireAuth, requireKyc)

protectedAppRouter.get('/bootstrap', (_request, response) => {
  response.json({ ready: true })
})
