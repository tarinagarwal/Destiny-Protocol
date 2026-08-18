export type KycStatus = 'pending' | 'in_progress' | 'verified' | 'rejected'

export interface VerifiedIdentity {
  legalName: string
  dateOfBirth: string
  address: string
  aadhaarLast4: string
  verifiedAt: string
}

export type PanStatus = 'pending' | 'verified' | 'rejected'

export interface PanVerification {
  maskedPan: string
  category: string
  nameMatch: boolean
  dateOfBirthMatch: boolean
  aadhaarSeedingStatus: string
  verifiedAt: string
}

export interface AuthUser {
  id: string
  email: string
  displayName: string
  emailVerified: boolean
  kycStatus: KycStatus
  avatarUrl: string | null
  authProviders: Array<'password' | 'google'>
  consent: { version: string; acceptedAt: string } | null
  verifiedIdentity: VerifiedIdentity | null
  panStatus: PanStatus
  panVerification: PanVerification | null
  walletAddress: string | null
  preferences: {
    language: 'en' | 'hi'
    notifications: {
      security: boolean
      verification: boolean
      activity: boolean
    }
  }
  createdAt: string
}

export type PropertyStatus = 'verified' | 'verifying'

export interface PropertyRecord {
  id: string
  title: string
  location: string
  status: PropertyStatus
  parcelId: string | null
  area: string | null
  classification: string | null
  verificationNote: string | null
  createdAt: string
  updatedAt: string
}

export type BeneficiaryRelationship = 'spouse' | 'child' | 'parent' | 'trustee'

export interface BeneficiaryRecord {
  id: string
  name: string
  relationship: BeneficiaryRelationship
  walletAddress: string | null
  email: string | null
  createdAt: string
  updatedAt: string
}

export interface ActivityItem {
  id: string
  action: string
  description: string
  createdAt: string
}

export interface NotificationItem {
  id: string
  title: string
  message: string
  createdAt: string
  type: 'verification'
}

export interface AppBootstrap {
  user: AuthUser
  portfolio: {
    total: number
    verified: number
    verifying: number
    protectionScore: number
    capacity: number
  }
  properties: PropertyRecord[]
  beneficiaries: BeneficiaryRecord[]
  activities: ActivityItem[]
  notifications: NotificationItem[]
}

export interface SessionResponse {
  token: string
  user: AuthUser
}

export interface VerificationResponse {
  requiresVerification: true
  purpose?: 'verify_email' | 'login'
  email: string
  challengeId?: string
  delivery?: 'smtp' | 'development'
  debugCode?: string
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public readonly details: Record<string, unknown> = {},
  ) {
    super(message)
  }
}

const defaultApiBase = import.meta.env.DEV
  ? 'http://localhost:4000/api'
  : 'https://destiny-protocol-api-526386645911.asia-south1.run.app/api'

const apiBase = (import.meta.env.VITE_API_URL || defaultApiBase).replace(/\/$/, '')

async function apiRequest<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })

  if (response.status === 204) return undefined as T

  const data = await response.json().catch(() => ({})) as Record<string, unknown>
  if (!response.ok) {
    throw new ApiError(
      typeof data.error === 'string' ? data.error : 'Request failed',
      response.status,
      typeof data.code === 'string' ? data.code : undefined,
      data,
    )
  }

  return data as T
}

export const authApi = {
  register(input: { displayName: string; email: string; password: string }) {
    return apiRequest<VerificationResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  login(input: { email: string; password: string }) {
    return apiRequest<VerificationResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  verifyEmail(input: { email: string; code: string }) {
    return apiRequest<SessionResponse>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  verifyLogin(input: { email: string; challengeId: string; code: string }) {
    return apiRequest<SessionResponse>('/auth/verify-login', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  resendOtp(email: string) {
    return apiRequest<{ sent: true; debugCode?: string }>('/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify({ email }),
    })
  },
  resendLoginOtp(email: string, challengeId: string) {
    return apiRequest<{ sent: true; debugCode?: string }>('/auth/resend-login-otp', {
      method: 'POST',
      body: JSON.stringify({ email, challengeId }),
    })
  },
  google(idToken: string) {
    return apiRequest<SessionResponse>('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    })
  },
  me(token: string) {
    return apiRequest<{ user: AuthUser }>('/auth/me', {}, token)
  },
  logout(token: string) {
    return apiRequest<void>('/auth/logout', { method: 'POST' }, token)
  },
}

export const CONSENT_VERSION = 'dpdp-en-IN-1.0-2026-08-18'

export const onboardingApi = {
  acceptConsent(token: string) {
    return apiRequest<{ user: AuthUser }>('/onboarding/consent', {
      method: 'POST',
      body: JSON.stringify({ version: CONSENT_VERSION }),
    }, token)
  },
  startDigiLocker(token: string) {
    return apiRequest<{
      status: 'created' | 'verified'
      authorizationUrl?: string
      user: AuthUser
    }>('/onboarding/digilocker/session', { method: 'POST' }, token)
  },
  checkDigiLocker(token: string) {
    return apiRequest<{
      status: 'idle' | 'processing' | 'failed' | 'verified'
      retryable?: boolean
      user: AuthUser
    }>('/onboarding/digilocker/status', {}, token)
  },
  verifyPan(token: string, pan: string) {
    return apiRequest<{ status: 'verified'; user: AuthUser }>('/onboarding/pan/verify', {
      method: 'POST',
      body: JSON.stringify({ pan, consent: true }),
    }, token)
  },
}

export const appApi = {
  bootstrap(token: string) {
    return apiRequest<AppBootstrap>('/app/bootstrap', {}, token)
  },
  property(token: string, propertyId: string) {
    return apiRequest<{ property: PropertyRecord }>(`/app/properties/${propertyId}`, {}, token)
  },
  addBeneficiary(token: string, input: {
    name: string
    relationship: BeneficiaryRelationship
    walletAddress?: string
    email?: string
  }) {
    return apiRequest<{ beneficiary: BeneficiaryRecord }>('/app/beneficiaries', {
      method: 'POST', body: JSON.stringify(input),
    }, token)
  },
  removeBeneficiary(token: string, beneficiaryId: string) {
    return apiRequest<void>(`/app/beneficiaries/${beneficiaryId}`, { method: 'DELETE' }, token)
  },
  updatePreferences(token: string, input: {
    language?: 'en' | 'hi'
    notifications?: Partial<AuthUser['preferences']['notifications']>
  }) {
    return apiRequest<{ user: AuthUser }>('/app/preferences', {
      method: 'PATCH', body: JSON.stringify(input),
    }, token)
  },
  updateWallet(token: string, walletAddress: string | null) {
    return apiRequest<{ user: AuthUser }>('/app/wallet', {
      method: 'PUT', body: JSON.stringify({ walletAddress }),
    }, token)
  },
  changePassword(token: string, currentPassword: string, newPassword: string) {
    return apiRequest<void>('/app/password', {
      method: 'PUT', body: JSON.stringify({ currentPassword, newPassword }),
    }, token)
  },
  submitSupport(token: string, subject: string, message: string) {
    return apiRequest<{ requestId: string; status: 'open' }>('/app/support', {
      method: 'POST', body: JSON.stringify({ subject, message }),
    }, token)
  },
}
