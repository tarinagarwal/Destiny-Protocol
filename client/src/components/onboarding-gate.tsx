import { Check, Fingerprint, LockKeyhole, LogOut, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { AuthUser } from '@/services/api'
import { DestinyMark } from './destiny-mark'

interface OnboardingGateProps {
  user: AuthUser
  busy: boolean
  onLogout: () => Promise<void>
}

export function OnboardingGate({ user, busy, onLogout }: OnboardingGateProps) {
  return (
    <main className="onboarding-page">
      <header className="onboarding-header">
        <DestinyMark compact />
        <button type="button" onClick={() => void onLogout()} disabled={busy} aria-label="Sign out"><LogOut /></button>
      </header>

      <section className="onboarding-card" aria-labelledby="onboarding-title">
        <div className="identity-orbit" aria-hidden="true">
          <span className="orbit orbit--one" /><span className="orbit orbit--two" />
          <Fingerprint />
        </div>
        <p className="eyebrow">Consent recorded</p>
        <h1 id="onboarding-title">Continue with DigiLocker.</h1>
        <p className="onboarding-lede">Welcome, {user.displayName}. Your privacy choice is saved. DigiLocker is the next step for verifying your official identity.</p>

        <div className="onboarding-steps">
          <div className="onboarding-step onboarding-step--done">
            <span><Check /></span><div><strong>Account and consent secured</strong><small>Email verified and DPDP consent recorded</small></div>
          </div>
          <div className="onboarding-line" />
          <div className="onboarding-step onboarding-step--active">
            <span><ShieldCheck /></span><div><strong>DigiLocker verification</strong><small>Official identity and masked Aadhaar details</small></div>
          </div>
          <div className="onboarding-line onboarding-line--muted" />
          <div className="onboarding-step">
            <span><LockKeyhole /></span><div><strong>Destiny unlocked</strong><small>Vaults remain locked until KYC is complete</small></div>
          </div>
        </div>

        <Button variant="destiny" size="lg" className="auth-submit" disabled>
          Continue to DigiLocker
        </Button>
        <p className="next-step-note">DigiLocker connection is the next build step.</p>
      </section>
    </main>
  )
}
