import { ArrowLeft, ArrowRight, FileCheck2, LockKeyhole, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { CONSENT_VERSION } from '@/services/api'
import { DestinyMark } from './destiny-mark'

interface ConsentScreenProps {
  busy: boolean
  error: string
  onBack: () => void
  onAccept: () => Promise<void>
}

export function ConsentScreen({ busy, error, onBack, onAccept }: ConsentScreenProps) {
  const [accepted, setAccepted] = useState(false)

  return (
    <main className="consent-page">
      <header className="consent-topbar">
        <button type="button" className="back-button consent-back" onClick={onBack} disabled={busy} aria-label="Back to welcome">
          <ArrowLeft />
        </button>
        <DestinyMark compact />
        <span className="consent-step">2 of 3</span>
      </header>

      <article className="consent-document" aria-labelledby="consent-title">
        <div className="consent-heading">
          <div className="consent-icon"><FileCheck2 /></div>
          <div>
            <p className="eyebrow">Privacy & consent</p>
            <h1 id="consent-title">Your data. Your decision.</h1>
          </div>
        </div>
        <p className="consent-intro">This notice explains the personal data Destiny Protocol will process during identity verification, why it is needed, and the choices available to you.</p>

        <div className="consent-summary">
          <span><ShieldCheck /></span>
          <p><strong>The short version:</strong> DigiLocker confirms your identity. Destiny stores only the details needed for the service, including masked Aadhaar information—not your full Aadhaar number.</p>
        </div>

        <div className="legal-copy">
          <section>
            <h2>1. Who is requesting your consent</h2>
            <p>Destiny Protocol acts as the Data Fiduciary for the information described in this notice. Privacy questions, withdrawal requests, or grievances can be sent to <a href="mailto:tarinagarwal@gmail.com">tarinagarwal@gmail.com</a>.</p>
          </section>

          <section>
            <h2>2. Information we collect</h2>
            <p>When you begin identity verification, we may receive your legal name, date of birth, address, profile photograph, and masked Aadhaar details from DigiLocker. We retain only the last four digits of Aadhaar and never intentionally store the complete Aadhaar number.</p>
            <p>We may also process your PAN number, the name shown on PAN, the verification result, account email, display name, and technical evidence such as the date and time of consent, IP address, device user-agent string, and this notice version.</p>
          </section>

          <section>
            <h2>3. Why we process it</h2>
            <p>We use this information to verify that one real person controls the account, compare the identity shown across official records, prevent impersonation and fraud, satisfy applicable identity and property compliance requirements, and connect verified property records and beneficiary instructions to the correct person.</p>
            <p>We do not ask for access to contacts, messages, photos, or unrelated device information for identity verification.</p>
          </section>

          <section>
            <h2>4. Sources and service providers</h2>
            <p>Identity information may come from DigiLocker, PAN verification providers, and government systems you deliberately connect. Infrastructure and security providers may process limited data only to operate, protect, and monitor Destiny Protocol. We do not sell personal data or use it for third-party advertising.</p>
          </section>

          <section>
            <h2>5. Storage, security, and retention</h2>
            <p>Records are protected using access controls, encryption in transit, secured application storage, and activity logging. We retain information while it is needed to provide Destiny Protocol, establish your recorded instructions, prevent fraud, or meet a legal obligation. Information eligible for erasure will be removed when the purpose ends or consent is withdrawn, unless law requires continued retention.</p>
          </section>

          <section>
            <h2>6. Your rights</h2>
            <p>You may request a summary of personal data being processed and relevant sharing, ask us to correct, complete, or update inaccurate information, and request erasure where retention is not otherwise required. You may raise a grievance and nominate another person to exercise your rights in the circumstances allowed by law.</p>
            <p>You may withdraw consent at any time with comparable ease. Withdrawal does not invalidate processing already carried out, and it may prevent Destiny from completing identity verification or providing features that require verified identity. After using our grievance process, you may approach the Data Protection Board of India in the manner provided by law.</p>
          </section>

          <section>
            <h2>7. Your confirmation</h2>
            <p>By accepting below, you confirm that you are at least 18 years old, have read this notice, and freely agree to the processing described here for identity verification and operation of Destiny Protocol. Your choice is recorded with the evidence described above.</p>
          </section>
        </div>

        <div className="consent-security"><LockKeyhole /><span>Consent evidence is time-stamped and audit logged.</span></div>

        <label className="consent-check">
          <input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} />
          <span className="check-box" aria-hidden="true"><span>✓</span></span>
          <span>I have read this notice and consent to the processing described above.</span>
        </label>

        {error && <p className="form-error consent-error" role="alert">{error}</p>}

        <Button className="consent-continue" variant="destiny" size="lg" disabled={!accepted || busy} onClick={() => void onAccept()}>
          {busy ? 'Recording consent…' : 'Accept and continue'} {!busy && <ArrowRight />}
        </Button>
        <p className="consent-version">Notice version {CONSENT_VERSION}</p>
      </article>
    </main>
  )
}
