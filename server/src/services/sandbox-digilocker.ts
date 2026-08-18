import { env, sandboxApiKey, sandboxApiSecret } from '../config/env.js'

export interface SandboxEnvelope<T> {
  code: number
  data: T
  transaction_id?: string
}

interface SandboxAuthData { access_token: string }
interface SandboxSessionData { authorization_url: string; session_id: string }
interface SandboxStatusData { id: string; status: string }
interface SandboxProfileData { name?: string; date_of_birth?: string }
interface SandboxFile { url?: string; metadata?: { ContentType?: string } }
interface SandboxDocumentData { files?: SandboxFile[] }

export interface DigiLockerIdentity {
  legalName: string
  dateOfBirth: string
  address: string
  aadhaarLast4: string
}

export class DigiLockerProviderError extends Error {
  constructor(message: string, public readonly providerStatus?: number) {
    super(message)
  }
}

let cachedAccessToken: { value: string; expiresAt: number } | null = null

function apiBase() {
  return sandboxApiKey?.startsWith('key_test')
    ? 'https://test-api.sandbox.co.in'
    : 'https://api.sandbox.co.in'
}

function credentials() {
  if (!sandboxApiKey || !sandboxApiSecret) {
    throw new DigiLockerProviderError('DigiLocker verification is not configured')
  }
  return { apiKey: sandboxApiKey, apiSecret: sandboxApiSecret }
}

async function readEnvelope<T>(response: Response): Promise<SandboxEnvelope<T>> {
  const body = await response.json().catch(() => null) as SandboxEnvelope<T> | null
  if (!response.ok || !body || typeof body !== 'object' || !body.data) {
    throw new DigiLockerProviderError('DigiLocker could not process the request', response.status)
  }
  return body
}

async function accessToken() {
  if (cachedAccessToken && cachedAccessToken.expiresAt > Date.now() + 60_000) {
    return cachedAccessToken.value
  }

  const { apiKey, apiSecret } = credentials()
  let response: Response
  try {
    response = await fetch(`${apiBase()}/authenticate`, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'x-api-key': apiKey,
        'x-api-secret': apiSecret,
        'x-api-version': '1.0.0',
      },
      signal: AbortSignal.timeout(15_000),
    })
  } catch {
    throw new DigiLockerProviderError('DigiLocker is temporarily unreachable')
  }
  const envelope = await readEnvelope<SandboxAuthData>(response)
  if (!envelope.data.access_token) throw new DigiLockerProviderError('DigiLocker authentication failed')

  cachedAccessToken = {
    value: envelope.data.access_token,
    expiresAt: Date.now() + (23 * 60 * 60 * 1000),
  }
  return cachedAccessToken.value
}

export async function sandboxRequest<T>(path: string, init: RequestInit = {}) {
  const { apiKey } = credentials()
  const token = await accessToken()
  let response: Response
  try {
    response = await fetch(`${apiBase()}${path}`, {
      ...init,
      headers: {
        accept: 'application/json',
        authorization: token,
        'x-api-key': apiKey,
        'x-api-version': '1.0.0',
        ...(init.body ? { 'content-type': 'application/json' } : {}),
        ...init.headers,
      },
      signal: AbortSignal.timeout(20_000),
    })
  } catch {
    throw new DigiLockerProviderError('DigiLocker is temporarily unreachable')
  }
  return readEnvelope<T>(response)
}

export async function initiateDigiLockerSession() {
  const envelope = await sandboxRequest<SandboxSessionData>('/kyc/digilocker/sessions/init', {
    method: 'POST',
    body: JSON.stringify({
      '@entity': 'in.co.sandbox.kyc.digilocker.session.request',
      flow: 'signin',
      redirect_url: env.DIGILOCKER_REDIRECT_URL,
      doc_types: ['aadhaar'],
    }),
  })

  if (!envelope.data.session_id || !envelope.data.authorization_url) {
    throw new DigiLockerProviderError('DigiLocker did not create a verification session')
  }

  return {
    sessionId: envelope.data.session_id,
    authorizationUrl: envelope.data.authorization_url,
    transactionId: envelope.transaction_id ?? null,
  }
}

export async function getDigiLockerSessionStatus(sessionId: string) {
  const envelope = await sandboxRequest<SandboxStatusData>(
    `/kyc/digilocker/sessions/${encodeURIComponent(sessionId)}/status`,
  )
  return {
    status: envelope.data.status.toLowerCase(),
    transactionId: envelope.transaction_id ?? null,
  }
}

function decodeXml(value: string) {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_match, code: string) => String.fromCodePoint(Number(code)))
    .trim()
}

function xmlAttributes(source: string) {
  const values: Record<string, string> = {}
  for (const match of source.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/gs)) {
    const name = match[1]?.toLowerCase()
    const value = match[3]
    if (name && value !== undefined) values[name] = decodeXml(value)
  }
  return values
}

function attributesFor(xml: string, tagNames: string[]) {
  for (const tagName of tagNames) {
    const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const match = new RegExp(`<${escaped}\\b([^>]*)>`, 'i').exec(xml)
      ?? new RegExp(`<${escaped}\\b([^>]*)\\/>`, 'i').exec(xml)
    if (match?.[1]) return xmlAttributes(match[1])
  }
  return {}
}

function normaliseDate(value: string) {
  const match = /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/.exec(value.trim())
  if (!match) return value.trim().slice(0, 10)
  return `${match[3]}-${match[2]!.padStart(2, '0')}-${match[1]!.padStart(2, '0')}`
}

function compactAddress(parts: Array<string | undefined>) {
  const seen = new Set<string>()
  return parts
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
    .filter((part) => {
      const key = part.toLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .join(', ')
    .slice(0, 600)
}

export function extractIdentityFromAadhaarXml(
  xml: string,
  profile: { name?: string | undefined; dateOfBirth?: string | undefined } = {},
): DigiLockerIdentity {
  const root = attributesFor(xml, ['PrintLetterBarcodeData', 'CertificateData'])
  const offline = attributesFor(xml, ['OfflinePaperlessKyc', 'KycRes'])
  const person = { ...root, ...attributesFor(xml, ['Poi', 'POI']) }
  const residence = { ...root, ...attributesFor(xml, ['Poa', 'POA']) }
  const aadhaarAttribute = /(?:uid|aadhaar(?:_number)?)\s*=\s*["']([^"']+)["']/i.exec(xml)?.[1]
  const aadhaarSource = root.uid ?? person.uid ?? root.aadhaar ?? offline.uid ?? aadhaarAttribute ?? xml.match(/\b\d{12}\b/)?.[0] ?? ''
  const aadhaarDigits = aadhaarSource.replace(/\D/g, '')
  const referenceDigits = (offline.referenceid ?? offline.reference_id ?? '').replace(/\D/g, '')
  const legalName = (profile.name || person.name || root.name || '').trim().slice(0, 160)
  const dateOfBirth = normaliseDate(profile.dateOfBirth || person.dob || root.dob || '')
  const address = compactAddress([
    residence.co,
    residence.careof,
    residence.house,
    residence.street,
    residence.lm,
    residence.landmark,
    residence.loc,
    residence.locality,
    residence.vtc,
    residence.po,
    residence.postoffice,
    residence.subdist,
    residence.subdistrict,
    residence.dist,
    residence.state,
    residence.pc,
    residence.pincode,
    residence.country,
  ])
  const aadhaarLast4 = aadhaarDigits.length >= 4 ? aadhaarDigits.slice(-4) : referenceDigits.slice(0, 4)

  if (!legalName || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) || !address || !/^\d{4}$/.test(aadhaarLast4)) {
    throw new DigiLockerProviderError('DigiLocker returned an incomplete Aadhaar identity')
  }

  return { legalName, dateOfBirth, address, aadhaarLast4 }
}

async function fetchAadhaarXml(url: string) {
  const parsedUrl = new URL(url)
  const allowedHost = parsedUrl.hostname.endsWith('.amazonaws.com')
    || parsedUrl.hostname.endsWith('.sandbox.co.in')
  if (parsedUrl.protocol !== 'https:' || !allowedHost) {
    throw new DigiLockerProviderError('DigiLocker returned an invalid document location')
  }

  let response: Response
  try {
    response = await fetch(parsedUrl, { signal: AbortSignal.timeout(20_000) })
  } catch {
    throw new DigiLockerProviderError('DigiLocker identity document could not be reached')
  }
  if (!response.ok) throw new DigiLockerProviderError('DigiLocker identity document could not be read')
  const contentLength = Number(response.headers.get('content-length') || 0)
  if (contentLength > 1_000_000) throw new DigiLockerProviderError('DigiLocker identity document is too large')
  const xml = await response.text()
  if (xml.length > 1_000_000 || !xml.trim().startsWith('<')) {
    throw new DigiLockerProviderError('DigiLocker identity document is invalid')
  }
  return xml
}

export async function fetchDigiLockerIdentity(sessionId: string) {
  const [profileEnvelope, documentEnvelope] = await Promise.all([
    sandboxRequest<SandboxProfileData>(
      `/kyc/digilocker/sessions/${encodeURIComponent(sessionId)}/user/profile`,
    ),
    sandboxRequest<SandboxDocumentData>(
      `/kyc/digilocker/sessions/${encodeURIComponent(sessionId)}/documents/aadhaar`,
    ),
  ])
  const aadhaarFile = documentEnvelope.data.files?.find((file) =>
    file.url && (file.metadata?.ContentType?.includes('xml') || file.url.toLowerCase().includes('.xml')),
  )
  if (!aadhaarFile?.url) throw new DigiLockerProviderError('DigiLocker did not return an Aadhaar XML document')

  const xml = await fetchAadhaarXml(aadhaarFile.url)
  return extractIdentityFromAadhaarXml(xml, {
    name: profileEnvelope.data.name,
    dateOfBirth: profileEnvelope.data.date_of_birth,
  })
}
