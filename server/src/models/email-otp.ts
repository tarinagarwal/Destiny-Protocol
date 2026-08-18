import { Schema, model, type Types } from 'mongoose'

export interface EmailOtpRecord {
  userId: Types.ObjectId
  purpose: 'verify_email' | 'login'
  challengeId?: string
  codeHash: string
  attempts: number
  expiresAt: Date
  createdAt: Date
  updatedAt: Date
}

const emailOtpSchema = new Schema<EmailOtpRecord>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    purpose: { type: String, enum: ['verify_email', 'login'], required: true },
    challengeId: { type: String, index: true },
    codeHash: { type: String, required: true, select: false },
    attempts: { type: Number, required: true, default: 0 },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true, versionKey: false },
)

emailOtpSchema.index({ userId: 1, purpose: 1, createdAt: -1 })

export const EmailOtp = model<EmailOtpRecord>('EmailOtp', emailOtpSchema)
