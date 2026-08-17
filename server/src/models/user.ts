import { Schema, model, type HydratedDocument } from 'mongoose'

export const kycStatuses = ['pending', 'in_progress', 'verified', 'rejected'] as const
export type KycStatus = (typeof kycStatuses)[number]
export type AuthProvider = 'password' | 'google'

export interface UserRecord {
  email: string
  displayName: string
  passwordHash: string | null
  googleSubject?: string
  authProviders: AuthProvider[]
  emailVerified: boolean
  kycStatus: KycStatus
  avatarUrl: string | null
  createdAt: Date
  updatedAt: Date
}

export type UserDocument = HydratedDocument<UserRecord>

const userSchema = new Schema<UserRecord>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    displayName: { type: String, required: true, trim: true },
    passwordHash: { type: String, default: null, select: false },
    googleSubject: { type: String, unique: true, sparse: true, select: false },
    authProviders: {
      type: [{ type: String, enum: ['password', 'google'] }],
      required: true,
      default: [],
    },
    emailVerified: { type: Boolean, required: true, default: false },
    kycStatus: { type: String, enum: kycStatuses, required: true, default: 'pending' },
    avatarUrl: { type: String, default: null },
  },
  { timestamps: true, versionKey: false },
)

export const User = model<UserRecord>('User', userSchema)

export function toPublicUser(user: UserDocument) {
  return {
    id: user._id.toString(),
    email: user.email,
    displayName: user.displayName,
    emailVerified: user.emailVerified,
    kycStatus: user.kycStatus,
    avatarUrl: user.avatarUrl,
    authProviders: user.authProviders,
    createdAt: user.createdAt.toISOString(),
  }
}
