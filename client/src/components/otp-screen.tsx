import { ArrowLeft, MailCheck, ShieldCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp'
import { DestinyMark } from './destiny-mark'

interface OtpScreenProps {
  email: string
  purpose: 'verify_email' | 'login'
  busy: boolean
  error: string
  developmentCode?: string
  onBack: () => void
  onVerify: (code: string) => Promise<void>
  onResend: () => Promise<void>
}

export function OtpScreen({ email, purpose, busy, error, developmentCode, onBack, onVerify, onResend }: OtpScreenProps) {
  const [code, setCode] = useState(developmentCode ?? '')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (code.length === 6) void onVerify(code)
  }

  return (
    <main className="auth-page otp-page">
      <section className="auth-card otp-card" aria-labelledby="otp-title">
        <button className="back-button" type="button" onClick={onBack} aria-label="Back to login"><ArrowLeft /></button>
        <DestinyMark compact />
        <div className="otp-icon"><MailCheck /></div>
        <div className="auth-heading otp-heading">
          <p className="eyebrow">{purpose === 'login' ? 'Two-step sign-in' : 'Email verification'}</p>
          <h1 id="otp-title">{purpose === 'login' ? 'Confirm it’s really you' : 'Enter your secure code'}</h1>
          <p>We sent a six-digit {purpose === 'login' ? 'sign-in ' : ''}code to <strong>{email}</strong>.</p>
        </div>

        <form className="otp-form" onSubmit={submit}>
          <InputOTP maxLength={6} value={code} onChange={setCode} inputMode="numeric" autoFocus>
            <InputOTPGroup>
              {Array.from({ length: 6 }, (_, index) => <InputOTPSlot key={index} index={index} />)}
            </InputOTPGroup>
          </InputOTP>

          {developmentCode && <p className="dev-code">Development code: <strong>{developmentCode}</strong></p>}
          {error && <p className="form-error" role="alert">{error}</p>}

          <Button className="auth-submit" variant="destiny" size="lg" type="submit" disabled={busy || code.length !== 6}>
            <ShieldCheck /> {busy ? 'Verifying…' : 'Verify and continue'}
          </Button>
        </form>

        <p className="resend-copy">Didn’t receive it? <button type="button" disabled={busy} onClick={() => void onResend()}>Send another code</button></p>
      </section>
    </main>
  )
}
