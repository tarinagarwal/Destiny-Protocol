import 'dotenv/config'
import { z } from 'zod'

const optionalString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().min(1).optional(),
)

const booleanFromEnv = z.preprocess(
  (value) => {
    if (typeof value !== 'string') return value
    return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase())
  },
  z.boolean(),
)

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_ORIGIN: z
    .string()
    .default('http://localhost:5173,https://localhost,capacitor://localhost'),
  MONGODB_URI: z.string().trim().min(1).default('mongodb://127.0.0.1:27017/destiny_protocol'),
  JWT_SECRET: z
    .string()
    .min(32)
    .default('development-only-change-this-secret-before-production'),
  JWT_EXPIRES_IN_SECONDS: z.coerce.number().int().positive().default(60 * 60 * 24 * 30),
  OTP_EXPIRES_IN_MINUTES: z.coerce.number().int().min(2).max(30).default(10),
  GOOGLE_CLIENT_ID: optionalString,
  SMTP_HOST: z.string().trim().min(1).default('smtp.gmail.com'),
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_SECURE: booleanFromEnv.default(true),
  SMTP_USER: optionalString,
  SMTP_PASS: optionalString,
  EMAIL_FROM: optionalString,
  API_KEY: optionalString,
  API_SECRET: optionalString,
  SANDBOX_API_KEY: optionalString,
  SANDBOX_API_SECRET: optionalString,
  DIGILOCKER_REDIRECT_URL: z
    .string()
    .url()
    .default('https://destiny-protocol-api-526386645911.asia-south1.run.app/api/onboarding/digilocker/return'),
  DESTINY_APP_DEEP_LINK: z.string().regex(/^destiny:\/\/[a-z0-9/_-]+$/i).default('destiny://kyc/complete'),
})

export const env = envSchema.superRefine((value, context) => {
  if (value.NODE_ENV === 'production' && value.JWT_SECRET.startsWith('development-only')) {
    context.addIssue({
      code: 'custom',
      path: ['JWT_SECRET'],
      message: 'JWT_SECRET must be replaced in production',
    })
  }
}).parse(process.env)

export const clientOrigins = env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim())
export const sandboxApiKey = env.SANDBOX_API_KEY ?? env.API_KEY
export const sandboxApiSecret = env.SANDBOX_API_SECRET ?? env.API_SECRET
