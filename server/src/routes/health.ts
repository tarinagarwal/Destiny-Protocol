import { Router } from 'express'

export const healthRouter = Router()

healthRouter.get('/', (_request, response) => {
  response.status(200).json({
    service: 'destiny-protocol-server',
    status: 'ok',
    timestamp: new Date().toISOString(),
  })
})

