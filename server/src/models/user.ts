import { Schema, model, type HydratedDocument } from 'mongoose'

export const kycStatuses = ['pending', 'in_progress', 'verified', 'rejected'] as const
export type KycStatus = (typeof kycStatuses)[number]
export type AuthProvider = 'password' | 'google'
export const panStatuses = ['pending', 'verified', 'rejected'] as const
export type PanStatus = (typeof panStatuses)[number]

export interface ConsentEvidence {
  version: string
  acceptedAt: Date
  ipAddress: string
  userAgent: string
}

export interface DigiLockerSessionEvidence {
  provider: 'sandbox_digilocker'
  sessionId: string
  providerStatus: string
  transactionId: string | null
  startedAt: Date
  lastCheckedAt: Date | null
}

export interface VerifiedIdentity {
  legalName: string
  dateOfBirth: string
  address: string
  aadhaarLast4: string
  provider: 'sandbox_digilocker'
  verifiedAt: Date
}

export interface PanVerificationEvidence {
  maskedPan: string
  category: string
  nameMatch: boolean
  dateOfBirthMatch: boolean
  aadhaarSeedingStatus: string
  transactionId: string | null
  verifiedAt: Date
}

export interface UserPreferences {
  language: 'en' | 'hi'
  notifications: { security: boolean; verification: boolean; activity: boolean }
}

export interface UserRecord {
  email: string
  displayName: string
  passwordHash: string | null
  googleSubject?: string
  authProviders: AuthProvider[]
  emailVerified: boolean
  kycStatus: KycStatus
  avatarUrl: string | null
  consent: ConsentEvidence | null
  digilockerSession: DigiLockerSessionEvidence | null
  verifiedIdentity: VerifiedIdentity | null
  panStatus: PanStatus
  panVerification: PanVerificationEvidence | null
  walletAddress: string | null
  preferences: UserPreferences
  createdAt: Date
  updatedAt: Date
}

export type UserDocument = HydratedDocument<UserRecord>

const consentEvidenceSchema = new Schema<ConsentEvidence>(
  {
    version: { type: String, required: true },
    acceptedAt: { type: Date, required: true },
    ipAddress: { type: String, required: true },
    userAgent: { type: String, required: true },
  },
  { _id: false, versionKey: false },
)

const digilockerSessionSchema = new Schema<DigiLockerSessionEvidence>(
  {
    provider: { type: String, enum: ['sandbox_digilocker'], required: true },
    sessionId: { type: String, required: true },
    providerStatus: { type: String, required: true },
    transactionId: { type: String, default: null },
    startedAt: { type: Date, required: true },
    lastCheckedAt: { type: Date, default: null },
  },
  { _id: false, versionKey: false },
)

const verifiedIdentitySchema = new Schema<VerifiedIdentity>(
  {
    legalName: { type: String, required: true, trim: true, maxlength: 160 },
    dateOfBirth: { type: String, required: true, maxlength: 10 },
    address: { type: String, required: true, trim: true, maxlength: 600 },
    aadhaarLast4: { type: String, required: true, match: /^\d{4}$/ },
    provider: { type: String, enum: ['sandbox_digilocker'], required: true },
    verifiedAt: { type: Date, required: true },
  },
  { _id: false, versionKey: false },
)

const panVerificationSchema = new Schema<PanVerificationEvidence>(
  {
    maskedPan: { type: String, required: true, maxlength: 10 },
    category: { type: String, required: true, maxlength: 40 },
    nameMatch: { type: Boolean, required: true },
    dateOfBirthMatch: { type: Boolean, required: true },
    aadhaarSeedingStatus: { type: String, required: true, maxlength: 20 },
    transactionId: { type: String, default: null, maxlength: 100 },
    verifiedAt: { type: Date, required: true },
  },
  { _id: false, versionKey: false },
)

const userPreferencesSchema = new Schema<UserPreferences>(
  {
    language: { type: String, enum: ['en', 'hi'], required: true, default: 'en' },
    notifications: {
      security: { type: Boolean, required: true, default: true },
      verification: { type: Boolean, required: true, default: true },
      activity: { type: Boolean, required: true, default: true },
    },
  },
  { _id: false, versionKey: false },
)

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
    consent: { type: consentEvidenceSchema, default: null },
    digilockerSession: { type: digilockerSessionSchema, default: null },
    verifiedIdentity: { type: verifiedIdentitySchema, default: null },
    panStatus: { type: String, enum: panStatuses, required: true, default: 'pending' },
    panVerification: { type: panVerificationSchema, default: null },
    walletAddress: { type: String, default: null, trim: true, maxlength: 128 },
    preferences: { type: userPreferencesSchema, default: () => ({}) },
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
    consent: user.consent
      ? {
          version: user.consent.version,
          acceptedAt: user.consent.acceptedAt.toISOString(),
        }
      : null,
    verifiedIdentity: user.verifiedIdentity
      ? {
          legalName: user.verifiedIdentity.legalName,
          dateOfBirth: user.verifiedIdentity.dateOfBirth,
          address: user.verifiedIdentity.address,
          aadhaarLast4: user.verifiedIdentity.aadhaarLast4,
          verifiedAt: user.verifiedIdentity.verifiedAt.toISOString(),
        }
      : null,
    panStatus: user.panStatus ?? 'pending',
    panVerification: user.panVerification
      ? {
          maskedPan: user.panVerification.maskedPan,
          category: user.panVerification.category,
          nameMatch: user.panVerification.nameMatch,
          dateOfBirthMatch: user.panVerification.dateOfBirthMatch,
          aadhaarSeedingStatus: user.panVerification.aadhaarSeedingStatus,
          verifiedAt: user.panVerification.verifiedAt.toISOString(),
        }
      : null,
    walletAddress: user.walletAddress ?? null,
    preferences: {
      language: user.preferences?.language ?? 'en',
      notifications: {
        security: user.preferences?.notifications?.security ?? true,
        verification: user.preferences?.notifications?.verification ?? true,
        activity: user.preferences?.notifications?.activity ?? true,
      },
    },
    createdAt: user.createdAt.toISOString(),
  }
}
