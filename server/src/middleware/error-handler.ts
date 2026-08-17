import type { ErrorRequestHandler } from 'express'
import { ZodError } from 'zod'

export const errorHandler: ErrorRequestHandler = (error, request, response, _next) => {
  if (error instanceof ZodError) {
    response.status(400).json({
      error: error.issues[0]?.message ?? 'Invalid request',
      code: 'VALIDATION_ERROR',
    })
    return
  }

  request.log.error({ err: error }, 'Unhandled request error')
  response.status(500).json({ error: 'Something went wrong', code: 'INTERNAL_ERROR' })
}
