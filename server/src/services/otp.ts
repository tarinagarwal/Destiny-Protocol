import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import { env } from '../config/env.js'
import { EmailOtp } from '../models/email-otp.js'
import { sendVerificationEmail } from './email.js'

function hashCode(userId: string, code: string) {
  return createHmac('sha256', env.JWT_SECRET).update(`${userId}:${code}`).digest('hex')
}

export async function issueEmailVerificationOtp(
  userId: string,
  email: string,
  displayName: string,
) {
  const code = randomInt(100_000, 1_000_000).toString()
  const expiresAt = new Date(Date.now() + env.OTP_EXPIRES_IN_MINUTES * 60_000)

  await EmailOtp.deleteMany({ userId, purpose: 'verify_email' })
  await EmailOtp.create({
    userId,
    purpose: 'verify_email',
    codeHash: hashCode(userId, code),
    expiresAt,
  })

  return sendVerificationEmail(email, displayName, code)
}

export async function consumeEmailVerificationOtp(userId: string, code: string) {
  const otp = await EmailOtp.findOne({ userId, purpose: 'verify_email' })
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

  await EmailOtp.deleteMany({ userId, purpose: 'verify_email' })
  return true
}
