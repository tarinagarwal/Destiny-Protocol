import { Schema, model, type Types } from 'mongoose'

export const activityActions = [
  'account_created',
  'email_verified',
  'login_password',
  'login_google',
  'otp_resent',
  'consent_accepted',
  'digilocker_started',
  'digilocker_failed',
  'identity_verified',
  'pan_verified',
  'pan_verification_failed',
  'beneficiary_added',
  'beneficiary_removed',
  'wallet_updated',
  'preferences_updated',
  'password_changed',
  'support_requested',
  'logout',
] as const

export type ActivityAction = (typeof activityActions)[number]

export interface ActivityLogRecord {
  userId: Types.ObjectId
  action: ActivityAction
  description: string
  metadata: Record<string, unknown>
  createdAt: Date
  updatedAt: Date
}

const activityLogSchema = new Schema<ActivityLogRecord>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    action: { type: String, enum: activityActions, required: true, index: true },
    description: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed, required: true, default: {} },
  },
  { timestamps: true, versionKey: false },
)

activityLogSchema.index({ userId: 1, createdAt: -1 })

export const ActivityLog = model<ActivityLogRecord>('ActivityLog', activityLogSchema)
