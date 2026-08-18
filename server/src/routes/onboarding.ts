import { Router } from 'express'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth.js'
import { toPublicUser } from '../models/user.js'
import { recordActivity } from '../services/activity.js'

export const CURRENT_CONSENT_VERSION = 'dpdp-en-IN-1.0-2026-08-18'
export const onboardingRouter = Router()

onboardingRouter.use(requireAuth)

onboardingRouter.post('/consent', async (request, response) => {
  const { version } = z.object({
    version: z.literal(CURRENT_CONSENT_VERSION),
  }).parse(request.body)
  const user = request.authUser!

  if (user.consent?.version === version) {
    response.json({ user: toPublicUser(user) })
    return
  }

  const acceptedAt = new Date()
  user.consent = {
    version,
    acceptedAt,
    ipAddress: (request.ip || request.socket.remoteAddress || 'unknown').slice(0, 64),
    userAgent: (request.get('user-agent') || 'unknown').slice(0, 512),
  }
  await user.save()

  await recordActivity(user._id.toString(), 'consent_accepted', 'DPDP identity onboarding consent accepted', {
    version,
    acceptedAt: acceptedAt.toISOString(),
  })

  response.json({ user: toPublicUser(user) })
})
