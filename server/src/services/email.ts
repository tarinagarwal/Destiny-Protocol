import nodemailer from 'nodemailer'
import { env } from '../config/env.js'

export interface OtpDeliveryResult {
  delivery: 'smtp' | 'development'
  debugCode?: string
}

const transporter = env.SMTP_USER && env.SMTP_PASS
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    })
  : null

export async function sendVerificationEmail(
  email: string,
  displayName: string,
  code: string,
): Promise<OtpDeliveryResult> {
  if (!transporter) {
    if (env.NODE_ENV === 'production') {
      throw new Error('Email delivery is not configured')
    }

    return { delivery: 'development', debugCode: code }
  }

  await transporter.sendMail({
    from: env.EMAIL_FROM ?? `Destiny Protocol <${env.SMTP_USER}>`,
    to: email,
    subject: `${code} is your Destiny Protocol verification code`,
    text: `Hi ${displayName}, your Destiny Protocol verification code is ${code}. It expires in ${env.OTP_EXPIRES_IN_MINUTES} minutes.`,
    html: `
      <div style="background:#080909;color:#f5f3ee;font-family:Arial,sans-serif;padding:32px">
        <div style="max-width:520px;margin:auto;border:1px solid #4b3820;border-radius:20px;background:#111212;padding:32px">
          <p style="color:#dda654;font-size:12px;font-weight:700;letter-spacing:3px;margin:0 0 20px">DESTINY PROTOCOL</p>
          <h1 style="font-size:26px;margin:0 0 12px">Verify your email</h1>
          <p style="color:#aaa6a0;line-height:1.6">Hi ${displayName}, enter this code in the app to secure your account.</p>
          <div style="color:#f1c573;font-size:38px;font-weight:700;letter-spacing:12px;margin:28px 0">${code}</div>
          <p style="color:#77736e;font-size:13px">This code expires in ${env.OTP_EXPIRES_IN_MINUTES} minutes. If you did not create this account, you can ignore this email.</p>
        </div>
      </div>
    `,
  })

  return { delivery: 'smtp' }
}
