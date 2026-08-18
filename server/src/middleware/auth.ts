import type { NextFunction, Request, Response } from 'express'
import { User } from '../models/user.js'
import { verifySessionToken } from '../services/tokens.js'

export async function requireAuth(request: Request, response: Response, next: NextFunction) {
  const authorization = request.get('authorization')
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : null

  if (!token) {
    response.status(401).json({ error: 'Authentication required', code: 'AUTH_REQUIRED' })
    return
  }

  try {
    const { userId } = await verifySessionToken(token)
    const user = await User.findById(userId)

    if (!user) {
      response.status(401).json({ error: 'Session is no longer valid', code: 'INVALID_SESSION' })
      return
    }

    request.authUser = user
    next()
  } catch {
    response.status(401).json({ error: 'Session is no longer valid', code: 'INVALID_SESSION' })
  }
}

export function requireKyc(request: Request, response: Response, next: NextFunction) {
  if (!request.authUser) {
    response.status(401).json({ error: 'Authentication required', code: 'AUTH_REQUIRED' })
    return
  }

  if (request.authUser.kycStatus !== 'verified' || request.authUser.panStatus !== 'verified') {
    response.status(403).json({
      error: 'Complete identity verification to access Destiny Protocol',
      code: 'KYC_REQUIRED',
      kycStatus: request.authUser.kycStatus,
      panStatus: request.authUser.panStatus,
    })
    return
  }

  next()
}
