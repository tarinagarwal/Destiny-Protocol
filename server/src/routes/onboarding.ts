import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { env } from '../config/env.js'
import { requireAuth } from '../middleware/auth.js'
import { toPublicUser, User } from '../models/user.js'
import { recordActivity } from '../services/activity.js'
import {
  DigiLockerProviderError,
  fetchDigiLockerIdentity,
  getDigiLockerSessionStatus,
  initiateDigiLockerSession,
} from '../services/sandbox-digilocker.js'
import { verifyPanDetails } from '../services/sandbox-pan.js'

export const CURRENT_CONSENT_VERSION = 'dpdp-en-IN-1.0-2026-08-18'
export const onboardingRouter = Router()
const digilockerStartLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
})
const panVerificationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
})

onboardingRouter.get('/digilocker/return', (_request, response) => {
  const deepLink = JSON.stringify(env.DESTINY_APP_DEEP_LINK)
  response
    .set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'")
    .type('html')
    .send(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Return to Destiny</title><style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#080909;color:#f3f0e9;font:16px system-ui;text-align:center}main{padding:32px}.seal{width:74px;height:74px;margin:auto;border:1px solid #dda654;border-radius:50%;display:grid;place-items:center;color:#dda654;box-shadow:0 0 36px #dda65433}a{display:inline-block;margin-top:24px;padding:14px 22px;border-radius:12px;color:#160f08;background:linear-gradient(115deg,#a76b28,#e9b660 45%,#b87930);font-weight:700;text-decoration:none}p{color:#aaa69e;line-height:1.6}</style><main><div class="seal">&#10003;</div><h1>Verification received</h1><p>Return to Destiny Protocol to finish securing your identity.</p><a id="return" href=${deepLink}>Return to Destiny</a></main><script>setTimeout(()=>location.replace(${deepLink}),350)</script></html>`)
})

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

onboardingRouter.post('/digilocker/session', digilockerStartLimiter, async (request, response) => {
  const user = request.authUser!
  if (!user.consent) {
    response.status(403).json({ error: 'Accept the privacy notice before identity verification', code: 'CONSENT_REQUIRED' })
    return
  }
  if (user.kycStatus === 'verified') {
    response.json({ status: 'verified', user: toPublicUser(user) })
    return
  }

  try {
    const session = await initiateDigiLockerSession()
    const startedAt = new Date()
    user.kycStatus = 'in_progress'
    user.digilockerSession = {
      provider: 'sandbox_digilocker',
      sessionId: session.sessionId,
      providerStatus: 'created',
      transactionId: session.transactionId,
      startedAt,
      lastCheckedAt: null,
    }
    await user.save()
    await recordActivity(user._id.toString(), 'digilocker_started', 'DigiLocker identity verification started', {
      provider: 'sandbox_digilocker',
      startedAt: startedAt.toISOString(),
    })
    response.status(201).json({
      status: 'created',
      authorizationUrl: session.authorizationUrl,
      user: toPublicUser(user),
    })
  } catch (error) {
    if (error instanceof DigiLockerProviderError) {
      response.status(503).json({ error: error.message, code: 'DIGILOCKER_UNAVAILABLE' })
      return
    }
    throw error
  }
})

onboardingRouter.get('/digilocker/status', async (request, response) => {
  const user = request.authUser!
  if (user.kycStatus === 'verified' && user.verifiedIdentity) {
    response.json({ status: 'verified', user: toPublicUser(user) })
    return
  }
  const session = user.digilockerSession
  if (!session) {
    response.json({ status: 'idle', user: toPublicUser(user) })
    return
  }

  try {
    const provider = await getDigiLockerSessionStatus(session.sessionId)
    const previousStatus = session.providerStatus
    session.providerStatus = provider.status.slice(0, 80)
    session.lastCheckedAt = new Date()
    if (provider.transactionId) session.transactionId = provider.transactionId

    const failedStatuses = new Set(['failed', 'expired', 'rejected', 'cancelled', 'canceled'])
    if (failedStatuses.has(provider.status)) {
      user.kycStatus = 'pending'
      await user.save()
      if (previousStatus !== provider.status) {
        await recordActivity(user._id.toString(), 'digilocker_failed', 'DigiLocker identity verification did not complete', {
          provider: 'sandbox_digilocker',
          status: provider.status,
        })
      }
      response.json({ status: 'failed', retryable: true, user: toPublicUser(user) })
      return
    }

    if (!['succeeded', 'success', 'completed'].includes(provider.status)) {
      await user.save()
      response.json({ status: 'processing', user: toPublicUser(user) })
      return
    }

    const identity = await fetchDigiLockerIdentity(session.sessionId)
    const verifiedAt = new Date()
    const updatedUser = await User.findOneAndUpdate(
      { _id: user._id, kycStatus: { $ne: 'verified' } },
      {
        $set: {
          kycStatus: 'in_progress',
          verifiedIdentity: {
            ...identity,
            provider: 'sandbox_digilocker',
            verifiedAt,
          },
          'digilockerSession.providerStatus': provider.status,
          'digilockerSession.lastCheckedAt': verifiedAt,
        },
      },
      { new: true },
    )
    const finalUser = updatedUser ?? await User.findById(user._id)
    if (!finalUser) throw new Error('Verified user was not found')
    if (updatedUser) {
      await recordActivity(user._id.toString(), 'identity_verified', 'Identity verified through DigiLocker', {
        provider: 'sandbox_digilocker',
        verifiedAt: verifiedAt.toISOString(),
      })
    }
    response.json({ status: 'verified', user: toPublicUser(finalUser) })
  } catch (error) {
    if (error instanceof DigiLockerProviderError) {
      response.status(502).json({ error: error.message, code: 'DIGILOCKER_CHECK_FAILED' })
      return
    }
    throw error
  }
})

onboardingRouter.post('/pan/verify', panVerificationLimiter, async (request, response) => {
  const { pan, consent } = z.object({
    pan: z.string().trim().toUpperCase().regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'Enter a valid PAN'),
    consent: z.literal(true, 'PAN verification consent is required'),
  }).parse(request.body)
  const user = request.authUser!

  if (!user.verifiedIdentity) {
    response.status(403).json({ error: 'Complete DigiLocker verification before PAN verification', code: 'IDENTITY_REQUIRED' })
    return
  }
  if (user.panStatus === 'verified' && user.panVerification) {
    response.json({ status: 'verified', user: toPublicUser(user) })
    return
  }

  try {
    const result = await verifyPanDetails({
      pan,
      legalName: user.verifiedIdentity.legalName,
      dateOfBirth: user.verifiedIdentity.dateOfBirth,
    })
    const accepted = result.status === 'valid'
      && result.category === 'individual'
      && result.nameMatch
      && result.dateOfBirthMatch

    if (!accepted) {
      user.panStatus = 'rejected'
      user.kycStatus = 'in_progress'
      await user.save()
      await recordActivity(user._id.toString(), 'pan_verification_failed', 'PAN verification did not match verified identity', {
        status: result.status,
        category: result.category,
        nameMatch: result.nameMatch,
        dateOfBirthMatch: result.dateOfBirthMatch,
      })
      response.status(422).json({
        error: 'PAN could not be matched to your verified name and date of birth',
        code: 'PAN_MISMATCH',
        match: { name: result.nameMatch, dateOfBirth: result.dateOfBirthMatch },
      })
      return
    }

    const verifiedAt = new Date()
    user.panStatus = 'verified'
    user.kycStatus = 'verified'
    user.panVerification = {
      maskedPan: `${pan.slice(0, 5)}••••${pan.slice(-1)}`,
      category: result.category,
      nameMatch: result.nameMatch,
      dateOfBirthMatch: result.dateOfBirthMatch,
      aadhaarSeedingStatus: result.aadhaarSeedingStatus,
      transactionId: result.transactionId,
      verifiedAt,
    }
    await user.save()
    await recordActivity(user._id.toString(), 'pan_verified', 'PAN verified against official records', {
      verifiedAt: verifiedAt.toISOString(),
      aadhaarSeedingStatus: result.aadhaarSeedingStatus,
    })
    response.json({ status: 'verified', user: toPublicUser(user) })
  } catch (error) {
    if (error instanceof DigiLockerProviderError) {
      response.status(503).json({ error: error.message, code: 'PAN_PROVIDER_UNAVAILABLE' })
      return
    }
    throw error
  }
})
