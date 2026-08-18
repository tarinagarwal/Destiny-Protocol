import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto'
import { env } from '../config/env.js'
import { EmailOtp } from '../models/email-otp.js'
import { sendOtpEmail } from './email.js'

type OtpPurpose = 'verify_email' | 'login'

function hashCode(userId: string, code: string) {
  return createHmac('sha256', env.JWT_SECRET).update(`${userId}:${code}`).digest('hex')
}

async function issueOtp(
  userId: string,
  email: string,
  displayName: string,
  purpose: OtpPurpose,
  challengeId?: string,
) {
  const code = randomInt(100_000, 1_000_000).toString()
  const expiresAt = new Date(Date.now() + env.OTP_EXPIRES_IN_MINUTES * 60_000)

  await EmailOtp.deleteMany({ userId, purpose })
  await EmailOtp.create({
    userId,
    purpose,
    ...(challengeId ? { challengeId } : {}),
    codeHash: hashCode(userId, code),
    expiresAt,
  })

  return sendOtpEmail(email, displayName, code, purpose)
}

async function consumeOtp(userId: string, purpose: OtpPurpose, code: string, challengeId?: string) {
  const otp = await EmailOtp.findOne({ userId, purpose, ...(challengeId ? { challengeId } : {}) })
    .sort({ createdAt: -1 })
    .select('+codeHash')

  if (!otp || otp.expiresAt.getTime() <= Date.now() || otp.attempts >= 5) {
    return false
  }

  const actual = Buffer.from(otp.codeHash, 'hex')
  const expected = Buffer.from(hashCode(userId, code), 'hex')
  const matches = actual.length === expected.length && timingSafeEqual(actual, expected)

  if (!matches) {
    otp.attempts += 1
    await otp.save()
    return false
  }

  await EmailOtp.deleteMany({ userId, purpose })
  return true
}

export function issueEmailVerificationOtp(userId: string, email: string, displayName: string) {
  return issueOtp(userId, email, displayName, 'verify_email')
}

export function consumeEmailVerificationOtp(userId: string, code: string) {
  return consumeOtp(userId, 'verify_email', code)
}

export async function issueLoginOtp(userId: string, email: string, displayName: string) {
  const challengeId = randomUUID()
  const delivery = await issueOtp(userId, email, displayName, 'login', challengeId)
  return { challengeId, ...delivery }
}

export function consumeLoginOtp(userId: string, challengeId: string, code: string) {
  return consumeOtp(userId, 'login', code, challengeId)
}

export async function reissueLoginOtp(
  userId: string,
  email: string,
  displayName: string,
  challengeId: string,
) {
  const activeChallenge = await EmailOtp.exists({
    userId,
    purpose: 'login',
    challengeId,
    expiresAt: { $gt: new Date() },
  })

  if (!activeChallenge) return null
  return issueOtp(userId, email, displayName, 'login', challengeId)
}
