import { DigiLockerProviderError, sandboxRequest } from './sandbox-digilocker.js'

interface PanVerificationData {
  pan?: string
  category?: string
  status?: string
  remarks?: string | null
  name_as_per_pan_match?: boolean
  date_of_birth_match?: boolean
  aadhaar_seeding_status?: string
}

export interface PanVerificationResult {
  status: string
  category: string
  nameMatch: boolean
  dateOfBirthMatch: boolean
  aadhaarSeedingStatus: string
  remarks: string | null
  transactionId: string | null
}

function panDate(dateOfBirth: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOfBirth)
  if (!match) throw new DigiLockerProviderError('Verified birth date is not valid for PAN verification')
  return `${match[3]}/${match[2]}/${match[1]}`
}

export async function verifyPanDetails(input: {
  pan: string
  legalName: string
  dateOfBirth: string
}): Promise<PanVerificationResult> {
  const envelope = await sandboxRequest<PanVerificationData>('/kyc/pan/verify', {
    method: 'POST',
    body: JSON.stringify({
      '@entity': 'in.co.sandbox.kyc.pan_verification.request',
      pan: input.pan,
      name_as_per_pan: input.legalName,
      date_of_birth: panDate(input.dateOfBirth),
      consent: 'Y',
      reason: 'Identity verification for Destiny Protocol onboarding',
    }),
  })

  return {
    status: (envelope.data.status || 'unknown').toLowerCase(),
    category: (envelope.data.category || 'unknown').toLowerCase(),
    nameMatch: envelope.data.name_as_per_pan_match === true,
    dateOfBirthMatch: envelope.data.date_of_birth_match === true,
    aadhaarSeedingStatus: (envelope.data.aadhaar_seeding_status || 'unknown').toLowerCase(),
    remarks: envelope.data.remarks || null,
    transactionId: envelope.transaction_id ?? null,
  }
}
