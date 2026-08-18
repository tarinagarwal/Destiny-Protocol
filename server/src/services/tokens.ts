import { SignJWT, jwtVerify } from 'jose'
import { env } from '../config/env.js'

const secret = new TextEncoder().encode(env.JWT_SECRET)
const issuer = 'destiny-protocol-api'
const audience = 'destiny-protocol-app'

export async function createSessionToken(userId: string, email: string) {
  return new SignJWT({ email, tokenType: 'access' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(issuer)
    .setAudience(audience)
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + env.JWT_EXPIRES_IN_SECONDS)
    .sign(secret)
}

export async function verifySessionToken(token: string) {
  const { payload } = await jwtVerify(token, secret, { issuer, audience })

  if (!payload.sub || payload.tokenType !== 'access') {
    throw new Error('Invalid session token')
  }

  return { userId: payload.sub }
}
