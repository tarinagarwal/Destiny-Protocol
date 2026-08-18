import bcrypt from 'bcryptjs'
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { OAuth2Client } from 'google-auth-library'
import { z } from 'zod'
import { env } from '../config/env.js'
import { requireAuth } from '../middleware/auth.js'
import { User, toPublicUser } from '../models/user.js'
import { recordActivity } from '../services/activity.js'
import {
  consumeEmailVerificationOtp,
  consumeLoginOtp,
  issueEmailVerificationOtp,
  issueLoginOtp,
  reissueLoginOtp,
} from '../services/otp.js'
import { createSessionToken } from '../services/tokens.js'

export const authRouter = Router()

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
})

const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
})

authRouter.use(authLimiter)

const credentialsSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
})

const registerSchema = credentialsSchema.extend({
  displayName: z.string().trim().min(2, 'Display name is too short').max(80),
})

const verificationSchema = z.object({
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  code: z.string().regex(/^\d{6}$/, 'Enter the six-digit verification code'),
})

const loginVerificationSchema = verificationSchema.extend({
  challengeId: z.string().uuid(),
})

function sessionResponse(user: Parameters<typeof toPublicUser>[0], token: string) {
  return { token, user: toPublicUser(user) }
}

authRouter.post('/register', async (request, response) => {
  const input = registerSchema.parse(request.body)
  let user = await User.findOne({ email: input.email }).select('+passwordHash +googleSubject')
  let created = false

  if (user?.emailVerified) {
    response.status(409).json({ error: 'An account already exists for this email', code: 'EMAIL_IN_USE' })
    return
  }

  const passwordHash = await bcrypt.hash(input.password, 12)

  if (user) {
    user.displayName = input.displayName
    user.passwordHash = passwordHash
    if (!user.authProviders.includes('password')) user.authProviders.push('password')
    await user.save()
  } else {
    user = await User.create({
      email: input.email,
      displayName: input.displayName,
      passwordHash,
      authProviders: ['password'],
      emailVerified: false,
      kycStatus: 'pending',
    })
    created = true
    await recordActivity(user._id.toString(), 'account_created', 'Account created', {
      provider: 'password',
    })
  }

  const delivery = await issueEmailVerificationOtp(user._id.toString(), user.email, user.displayName)
  response.status(created ? 201 : 200).json({
    requiresVerification: true,
    email: user.email,
    ...delivery,
  })
})

authRouter.post('/verify-email', otpLimiter, async (request, response) => {
  const input = verificationSchema.parse(request.body)
  const user = await User.findOne({ email: input.email })

  if (!user) {
    response.status(400).json({ error: 'Invalid or expired verification code', code: 'INVALID_OTP' })
    return
  }

  const valid = await consumeEmailVerificationOtp(user._id.toString(), input.code)
  if (!valid) {
    response.status(400).json({ error: 'Invalid or expired verification code', code: 'INVALID_OTP' })
    return
  }

  user.emailVerified = true
  await user.save()
  await recordActivity(user._id.toString(), 'email_verified', 'Email address verified')

  const token = await createSessionToken(user._id.toString(), user.email)
  response.json(sessionResponse(user, token))
})

authRouter.post('/resend-otp', otpLimiter, async (request, response) => {
  const { email } = z.object({
    email: z.string().trim().email().transform((value) => value.toLowerCase()),
  }).parse(request.body)
  const user = await User.findOne({ email })

  if (!user || user.emailVerified) {
    response.json({ sent: true })
    return
  }

  const delivery = await issueEmailVerificationOtp(user._id.toString(), user.email, user.displayName)
  await recordActivity(user._id.toString(), 'otp_resent', 'Email verification code resent')
  response.json({ sent: true, ...delivery })
})

authRouter.post('/login', async (request, response) => {
  const input = credentialsSchema.parse(request.body)
  const user = await User.findOne({ email: input.email }).select('+passwordHash')
  const passwordMatches = user?.passwordHash
    ? await bcrypt.compare(input.password, user.passwordHash)
    : false

  if (!user || !passwordMatches) {
    response.status(401).json({ error: 'Email or password is incorrect', code: 'INVALID_CREDENTIALS' })
    return
  }

  if (!user.emailVerified) {
    const delivery = await issueEmailVerificationOtp(user._id.toString(), user.email, user.displayName)
    response.status(403).json({
      error: 'Verify your email to continue',
      code: 'EMAIL_NOT_VERIFIED',
      requiresVerification: true,
      email: user.email,
      ...delivery,
    })
    return
  }

  const delivery = await issueLoginOtp(user._id.toString(), user.email, user.displayName)
  response.json({
    requiresVerification: true,
    purpose: 'login',
    email: user.email,
    ...delivery,
  })
})

authRouter.post('/verify-login', otpLimiter, async (request, response) => {
  const input = loginVerificationSchema.parse(request.body)
  const user = await User.findOne({ email: input.email })

  if (!user || !user.emailVerified) {
    response.status(400).json({ error: 'Invalid or expired sign-in code', code: 'INVALID_OTP' })
    return
  }

  const valid = await consumeLoginOtp(user._id.toString(), input.challengeId, input.code)
  if (!valid) {
    response.status(400).json({ error: 'Invalid or expired sign-in code', code: 'INVALID_OTP' })
    return
  }

  await recordActivity(user._id.toString(), 'login_password', 'Signed in with password and email OTP')
  const token = await createSessionToken(user._id.toString(), user.email)
  response.json(sessionResponse(user, token))
})

authRouter.post('/resend-login-otp', otpLimiter, async (request, response) => {
  const input = z.object({
    email: z.string().trim().email().transform((value) => value.toLowerCase()),
    challengeId: z.string().uuid(),
  }).parse(request.body)
  const user = await User.findOne({ email: input.email })

  if (!user || !user.emailVerified) {
    response.json({ sent: true })
    return
  }

  const delivery = await reissueLoginOtp(
    user._id.toString(),
    user.email,
    user.displayName,
    input.challengeId,
  )
  response.json({ sent: true, ...delivery })
})

authRouter.post('/google', async (request, response) => {
  const { idToken } = z.object({ idToken: z.string().min(1) }).parse(request.body)

  if (!env.GOOGLE_CLIENT_ID) {
    response.status(503).json({ error: 'Google sign-in is not configured', code: 'GOOGLE_NOT_CONFIGURED' })
    return
  }

  const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID)
  let ticket

  try {
    ticket = await googleClient.verifyIdToken({ idToken, audience: env.GOOGLE_CLIENT_ID })
  } catch {
    response.status(401).json({ error: 'Google could not verify this account', code: 'INVALID_GOOGLE_TOKEN' })
    return
  }
  const payload = ticket.getPayload()

  if (!payload?.sub || !payload.email || payload.email_verified !== true) {
    response.status(401).json({ error: 'Google could not verify this account', code: 'INVALID_GOOGLE_TOKEN' })
    return
  }

  const email = payload.email.toLowerCase()
  let user = await User.findOne({
    $or: [{ googleSubject: payload.sub }, { email }],
  }).select('+googleSubject')

  if (!user) {
    user = await User.create({
      email,
      displayName: payload.name?.trim() || email.split('@')[0] || 'Destiny User',
      googleSubject: payload.sub,
      authProviders: ['google'],
      emailVerified: true,
      kycStatus: 'pending',
      avatarUrl: payload.picture ?? null,
    })
    await recordActivity(user._id.toString(), 'account_created', 'Account created', {
      provider: 'google',
    })
  } else {
    user.googleSubject = payload.sub
    user.emailVerified = true
    user.avatarUrl = payload.picture ?? user.avatarUrl
    if (!user.authProviders.includes('google')) user.authProviders.push('google')
    await user.save()
  }

  await recordActivity(user._id.toString(), 'login_google', 'Signed in with Google')
  const token = await createSessionToken(user._id.toString(), user.email)
  response.json(sessionResponse(user, token))
})

authRouter.get('/me', requireAuth, (request, response) => {
  response.json({ user: toPublicUser(request.authUser!) })
})

authRouter.post('/logout', requireAuth, async (request, response) => {
  await recordActivity(request.authUser!._id.toString(), 'logout', 'Signed out')
  response.status(204).send()
})
