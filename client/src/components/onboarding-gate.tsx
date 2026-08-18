import { App as CapacitorApp } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { ArrowRight, Check, FileKey2, Fingerprint, LockKeyhole, LogOut, RefreshCw, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { AuthUser } from '@/services/api'
import { DestinyMark } from './destiny-mark'

type VerificationStatus = 'idle' | 'processing' | 'failed' | 'verified'
type UiPhase = 'ready' | 'opening' | 'waiting' | 'checking' | 'failed'

interface OnboardingGateProps {
  user: AuthUser
  busy: boolean
  error: string
  onStart: () => Promise<{ status: 'created' | 'verified'; authorizationUrl?: string }>
  onCheck: () => Promise<VerificationStatus>
  onLogout: () => Promise<void>
}

function IdentityVaultGraphic({ active }: { active: boolean }) {
  return (
    <svg className={`digilocker-graphic${active ? ' digilocker-graphic--active' : ''}`} viewBox="0 0 420 300" role="img" aria-label="A protected identity moving into the Destiny vault">
      <defs>
        <linearGradient id="kycGold" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#f5d994" /><stop offset=".45" stopColor="#d79a45" /><stop offset="1" stopColor="#785024" />
        </linearGradient>
        <linearGradient id="kycPanel" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#20211f" /><stop offset="1" stopColor="#0b0c0c" />
        </linearGradient>
        <radialGradient id="kycGlow">
          <stop stopColor="#dca353" stopOpacity=".34" /><stop offset="1" stopColor="#dca353" stopOpacity="0" />
        </radialGradient>
        <filter id="kycShadow" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="12" stdDeviation="13" floodColor="#000" floodOpacity=".5" /></filter>
      </defs>
      <ellipse cx="210" cy="251" rx="151" ry="36" fill="url(#kycGlow)" />
      <g className="identity-card" filter="url(#kycShadow)">
        <rect x="48" y="69" width="174" height="126" rx="20" fill="url(#kycPanel)" stroke="#6f522d" />
        <path d="M48 93c44-25 115-31 174-7v-17H48z" fill="url(#kycGold)" opacity=".12" />
        <circle cx="91" cy="119" r="20" fill="#dba14f" fillOpacity=".1" stroke="#b27b39" />
        <path d="M82 119c3-12 15-13 18-1m-22 20c6-10 24-10 29 0" fill="none" stroke="#e7b764" strokeLinecap="round" strokeWidth="3" />
        <path d="M126 108h65M126 124h48M77 164h111" stroke="#716b61" strokeLinecap="round" strokeWidth="6" />
        <path d="M77 164h52" stroke="url(#kycGold)" strokeLinecap="round" strokeWidth="6" />
        <circle cx="194" cy="171" r="8" fill="#ff9b43" /><circle cx="203" cy="171" r="8" fill="#fff" /><circle cx="212" cy="171" r="8" fill="#65b96a" />
      </g>
      <g className="identity-path">
        <path d="M224 132C260 132 265 151 292 151" fill="none" stroke="#8b642f" strokeDasharray="5 8" strokeLinecap="round" strokeWidth="2" />
        <circle cx="246" cy="137" r="3" fill="#efc575" /><circle cx="270" cy="147" r="3" fill="#efc575" />
      </g>
      <g className="identity-vault" filter="url(#kycShadow)">
        <path d="M282 78h82c15 0 27 12 27 27v99c0 15-12 27-27 27h-82c-15 0-27-12-27-27v-99c0-15 12-27 27-27z" fill="url(#kycPanel)" stroke="#6e502c" strokeWidth="2" />
        <path d="M277 97h92v113h-92z" fill="#0c0d0d" stroke="#34312c" />
        <circle cx="323" cy="153" r="27" fill="#121312" stroke="url(#kycGold)" strokeWidth="4" />
        <circle cx="323" cy="153" r="10" fill="#d89d49" fillOpacity=".13" stroke="#c28940" />
        <path d="M323 134v12m0 14v12m-19-19h12m14 0h12" stroke="#e8ba69" strokeLinecap="round" strokeWidth="3" />
        <rect x="381" y="128" width="7" height="49" rx="3.5" fill="url(#kycGold)" />
      </g>
      <g className="identity-shield">
        <path d="M214 44l20 8v15c0 15-8 25-20 31-12-6-20-16-20-31V52z" fill="#111312" stroke="url(#kycGold)" strokeWidth="2" />
        <path d="m205 68 6 6 13-15" fill="none" stroke="#efc675" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" />
      </g>
    </svg>
  )
}

export function OnboardingGate({ user, busy, error, onStart, onCheck, onLogout }: OnboardingGateProps) {
  const [phase, setPhase] = useState<UiPhase>(user.kycStatus === 'in_progress' ? 'waiting' : 'ready')
  const checkingRef = useRef(false)

  const checkStatus = useCallback(async (showChecking = false) => {
    if (checkingRef.current) return
    checkingRef.current = true
    if (showChecking) setPhase('checking')
    try {
      const status = await onCheck()
      if (status === 'failed') setPhase('failed')
      else if (status !== 'verified') setPhase('waiting')
    } catch {
      setPhase('failed')
    } finally {
      checkingRef.current = false
    }
  }, [onCheck])

  useEffect(() => {
    const appUrlListener = CapacitorApp.addListener('appUrlOpen', ({ url }) => {
      if (!url.startsWith('destiny://kyc/complete')) return
      void Browser.close().catch(() => undefined)
      void checkStatus(true)
    })
    const browserListener = Browser.addListener('browserFinished', () => void checkStatus(true))
    return () => {
      void appUrlListener.then((listener) => listener.remove())
      void browserListener.then((listener) => listener.remove())
    }
  }, [checkStatus])

  useEffect(() => {
    if (phase !== 'waiting') return
    const timer = window.setInterval(() => void checkStatus(false), 4_000)
    return () => window.clearInterval(timer)
  }, [checkStatus, phase])

  useEffect(() => {
    if (user.kycStatus === 'in_progress') void checkStatus(false)
  }, [checkStatus, user.kycStatus])

  const beginVerification = async () => {
    setPhase('opening')
    try {
      const result = await onStart()
      if (result.status === 'verified') return
      if (!result.authorizationUrl) throw new Error('DigiLocker did not return an authorization link.')
      await Browser.open({ url: result.authorizationUrl, presentationStyle: 'popover', toolbarColor: '#080909' })
      setPhase('waiting')
    } catch {
      setPhase('failed')
    }
  }

  const isWaiting = phase === 'opening' || phase === 'waiting' || phase === 'checking'

  return (
    <main className="onboarding-page digilocker-page">
      <header className="onboarding-header">
        <DestinyMark compact />
        <span className="onboarding-screen-step">3 of 3</span>
        <button type="button" onClick={() => void onLogout()} disabled={busy} aria-label="Sign out"><LogOut /></button>
      </header>

      <section className="digilocker-layout" aria-labelledby="onboarding-title">
        <div className="digilocker-art"><IdentityVaultGraphic active={isWaiting} /></div>
        <div className="digilocker-copy">
          <div className="digilocker-provider"><span className="india-dots"><i /><i /><i /></span><strong>DigiLocker</strong><small>Government-issued identity</small></div>
          <p className="eyebrow">Identity verification</p>
          <h1 id="onboarding-title">Prove it once.<br />Protect it forever.</h1>
          <p className="onboarding-lede">DigiLocker securely confirms your official identity. You authenticate there and choose whether to share your Aadhaar document with Destiny.</p>

          <div className="kyc-privacy-card">
            <div><span><Fingerprint /></span><p><strong>You stay in control</strong><small>DigiLocker handles its own OTP and asks for your consent.</small></p></div>
            <div><span><FileKey2 /></span><p><strong>Only the minimum survives</strong><small>Name, birth date, address and the last four Aadhaar digits.</small></p></div>
            <div><span><LockKeyhole /></span><p><strong>No Aadhaar file retained</strong><small>The source document is read for verification and immediately discarded.</small></p></div>
          </div>

          {isWaiting && (
            <div className="verification-progress" role="status" aria-live="polite">
              <span className="verification-spinner"><ShieldCheck /></span>
              <div><strong>{phase === 'opening' ? 'Opening DigiLocker…' : phase === 'checking' ? 'Confirming your identity…' : 'Waiting for DigiLocker'}</strong><small>Finish the secure consent flow, then return to Destiny.</small></div>
            </div>
          )}

          {(error || phase === 'failed') && !isWaiting && <p className="form-error" role="alert">{error || 'Verification was not completed. Your Destiny account is unchanged.'}</p>}

          {!isWaiting && (
            <Button variant="destiny" size="lg" className="digilocker-button" disabled={busy} onClick={() => void beginVerification()}>
              {phase === 'failed' ? <RefreshCw /> : <ShieldCheck />}
              {busy ? 'Creating secure session…' : phase === 'failed' ? 'Try DigiLocker again' : 'Continue with DigiLocker'}
              {!busy && phase !== 'failed' && <ArrowRight />}
            </Button>
          )}

          {isWaiting && <button className="check-status-button" type="button" disabled={busy} onClick={() => void checkStatus(true)}><RefreshCw /> Check verification status</button>}
          <p className="digilocker-footnote"><Check /> Secured by consent, encrypted transport and Destiny audit logs.</p>
        </div>
      </section>
    </main>
  )
}
