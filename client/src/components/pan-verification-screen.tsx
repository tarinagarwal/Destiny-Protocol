import { ArrowRight, CalendarDays, Check, CreditCard, Fingerprint, LockKeyhole, LogOut, ShieldCheck, UserRoundCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { VerifiedIdentity } from '@/services/api'
import { DestinyMark } from './destiny-mark'

interface PanVerificationScreenProps {
  identity: VerifiedIdentity
  busy: boolean
  error: string
  onVerify: (pan: string) => Promise<void>
  onLogout: () => Promise<void>
}

function formatBirthDate(value: string) {
  const [year, month, day] = value.split('-')
  return year && month && day ? `${day}/${month}/${year}` : value
}

function PanCardArtwork() {
  return (
    <svg className="pan-artwork" viewBox="0 0 420 280" role="img" aria-label="A PAN card being matched to a verified identity">
      <defs>
        <linearGradient id="panCard" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#252623" /><stop offset="1" stopColor="#0b0c0c" /></linearGradient>
        <linearGradient id="panGold" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f3d58d" /><stop offset=".5" stopColor="#d69b45" /><stop offset="1" stopColor="#774a1f" /></linearGradient>
        <filter id="panShadow" x="-30%" y="-40%" width="160%" height="180%"><feDropShadow dx="0" dy="16" stdDeviation="16" floodColor="#000" floodOpacity=".55" /></filter>
      </defs>
      <ellipse cx="211" cy="233" rx="142" ry="30" fill="#d79a45" opacity=".08" />
      <g className="pan-card-svg" filter="url(#panShadow)">
        <rect x="48" y="55" width="260" height="166" rx="22" fill="url(#panCard)" stroke="#755329" strokeWidth="2" />
        <path d="M49 91c63-36 181-37 258 2V55H49z" fill="url(#panGold)" opacity=".1" />
        <text x="72" y="84" fill="#d6a656" fontFamily="system-ui" fontSize="11" fontWeight="700" letterSpacing="2">INCOME TAX DEPARTMENT</text>
        <circle cx="100" cy="134" r="26" fill="#d8a34e" opacity=".1" stroke="#946a35" />
        <path d="M89 132c2-14 20-16 23-1m-31 27c9-14 31-14 39 0" fill="none" stroke="#e2b460" strokeLinecap="round" strokeWidth="3" />
        <path d="M143 119h124M143 139h89M73 188h192" stroke="#625f58" strokeLinecap="round" strokeWidth="7" />
        <path d="M73 188h112" stroke="url(#panGold)" strokeLinecap="round" strokeWidth="7" />
        <text x="142" y="166" fill="#c8a15f" fontFamily="ui-monospace,monospace" fontSize="15" letterSpacing="3">ABCDE••••F</text>
      </g>
      <g className="pan-match-seal">
        <circle cx="322" cy="151" r="56" fill="#10110f" stroke="url(#panGold)" strokeWidth="3" />
        <circle cx="322" cy="151" r="43" fill="none" stroke="#9c7137" strokeDasharray="3 7" />
        <path d="M322 120l26 10v20c0 19-10 31-26 39-16-8-26-20-26-39v-20z" fill="#dca34e" fillOpacity=".1" stroke="#d8a650" strokeWidth="2" />
        <path className="pan-check-path" d="m307 152 10 10 22-26" fill="none" stroke="#f0c774" strokeLinecap="round" strokeLinejoin="round" strokeWidth="6" />
      </g>
      <path className="pan-link-line" d="M271 151h-21" stroke="#ce9342" strokeDasharray="4 5" strokeWidth="2" />
    </svg>
  )
}

export function PanVerificationScreen({ identity, busy, error, onVerify, onLogout }: PanVerificationScreenProps) {
  const [pan, setPan] = useState('')
  const [consent, setConsent] = useState(false)
  const normalizedPan = pan.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10)
  const valid = /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(normalizedPan)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (valid && consent && !busy) void onVerify(normalizedPan)
  }

  return (
    <main className="onboarding-page pan-page">
      <header className="onboarding-header">
        <DestinyMark compact />
        <span className="onboarding-screen-step">Final check</span>
        <button type="button" onClick={() => void onLogout()} disabled={busy} aria-label="Sign out"><LogOut /></button>
      </header>

      <section className="pan-layout" aria-labelledby="pan-title">
        <div className="pan-art"><PanCardArtwork /></div>
        <div className="pan-copy">
          <div className="pan-gate-badge"><LockKeyhole /><span>Destiny remains locked</span></div>
          <p className="eyebrow">PAN verification</p>
          <h1 id="pan-title">One final match.</h1>
          <p className="pan-lede">Your Aadhaar identity is verified. Now we’ll confirm that your PAN belongs to the same legal name and birth date before unlocking Destiny.</p>

          <div className="pan-identity-proof">
            <div><span><UserRoundCheck /></span><p><small>Verified legal name</small><strong>{identity.legalName}</strong></p><Check /></div>
            <div><span><CalendarDays /></span><p><small>Verified birth date</small><strong>{formatBirthDate(identity.dateOfBirth)}</strong></p><Check /></div>
          </div>

          <form className="pan-form" onSubmit={submit}>
            <div className="field-group">
              <Label htmlFor="pan-number">Permanent Account Number</Label>
              <div className="input-shell pan-input-shell">
                <CreditCard />
                <Input id="pan-number" value={normalizedPan} onChange={(event) => setPan(event.target.value)} placeholder="ABCDE1234F" autoCapitalize="characters" autoCorrect="off" spellCheck={false} inputMode="text" maxLength={10} disabled={busy} />
                {valid && <span className="pan-valid"><Check /></span>}
              </div>
              <p className="field-hint">We send this directly to the PAN verification provider and retain only a masked form.</p>
            </div>

            <label className="consent-check pan-consent">
              <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} disabled={busy} />
              <span className="check-box"><span>✓</span></span>
              <span>I consent to verifying this PAN against my DigiLocker-confirmed name and date of birth.</span>
            </label>

            {error && <p className="form-error" role="alert">{error}</p>}
            <Button variant="destiny" size="lg" className="pan-submit" disabled={!valid || !consent || busy}>
              {busy ? <><Fingerprint className="pan-button-pulse" /> Matching official records…</> : <><ShieldCheck /> Verify PAN and unlock <ArrowRight /></>}
            </Button>
          </form>
          <p className="pan-security-note"><LockKeyhole /> Full PAN is not stored after verification.</p>
        </div>
      </section>
    </main>
  )
}
