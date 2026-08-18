import { Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Sparkles, UserRound } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DestinyMark } from './destiny-mark'

export type AuthMode = 'login' | 'signup'

interface AuthScreenProps {
  busy: boolean
  error: string
  onCredentials: (mode: AuthMode, values: { displayName: string; email: string; password: string }) => Promise<void>
  onGoogle: () => Promise<void>
}

export function AuthScreen({ busy, error, onCredentials, onGoogle }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('login')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void onCredentials(mode, { displayName, email, password })
  }

  return (
    <main className="auth-page">
      <div className="circuit circuit--left" aria-hidden="true" />
      <div className="circuit circuit--right" aria-hidden="true" />
      <section className="auth-card" aria-labelledby="auth-title">
        <DestinyMark />

        <div className="auth-heading">
          <p className="eyebrow">Secure inheritance begins here</p>
          <h1 id="auth-title">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
          <p>{mode === 'login' ? 'Your assets. Your intent. Protected.' : 'One verified identity for everything you protect.'}</p>
        </div>

        <div className="auth-switch" role="tablist" aria-label="Authentication mode">
          <button type="button" role="tab" aria-selected={mode === 'login'} onClick={() => setMode('login')}>Login</button>
          <button type="button" role="tab" aria-selected={mode === 'signup'} onClick={() => setMode('signup')}>Sign up</button>
        </div>

        <form className="auth-form" onSubmit={submit}>
          {mode === 'signup' && (
            <div className="field-group">
              <Label htmlFor="display-name">Display name</Label>
              <div className="input-shell">
                <UserRound aria-hidden="true" />
                <Input id="display-name" autoComplete="name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="What should we call you?" required />
              </div>
            </div>
          )}

          <div className="field-group">
            <Label htmlFor="email">Email address</Label>
            <div className="input-shell">
              <Mail aria-hidden="true" />
              <Input id="email" type="email" autoCapitalize="none" autoCorrect="off" autoComplete="email" inputMode="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required />
            </div>
          </div>

          <div className="field-group">
            <Label htmlFor="password">Password</Label>
            <div className="input-shell">
              <LockKeyhole aria-hidden="true" />
              <Input id="password" type={showPassword ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Minimum 8 characters" minLength={8} maxLength={72} required />
              <button className="password-toggle" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </div>

          {error && <p className="form-error" role="alert">{error}</p>}

          <Button className="auth-submit" variant="destiny" size="lg" type="submit" disabled={busy}>
            <ShieldCheck aria-hidden="true" />
            {busy ? 'Securing…' : mode === 'login' ? 'Login securely' : 'Create secure account'}
          </Button>
        </form>

        <div className="or-divider"><span>or</span></div>

        <Button className="google-button" variant="outline" size="lg" onClick={() => void onGoogle()} disabled={busy}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.4-.18-2.06H12v3.9h5.38a4.6 4.6 0 0 1-2 3.02v2.53h3.24c1.9-1.75 2.98-4.32 2.98-7.39Z" />
            <path fill="#34A853" d="M12 22c2.7 0 4.98-.9 6.63-2.42l-3.25-2.53c-.9.61-2.05.97-3.38.97-2.61 0-4.82-1.76-5.61-4.13H3.04v2.61A10 10 0 0 0 12 22Z" />
            <path fill="#FBBC05" d="M6.39 13.89A6.02 6.02 0 0 1 6.08 12c0-.66.11-1.3.31-1.89V7.5H3.04A10 10 0 0 0 2 12c0 1.61.39 3.14 1.04 4.5l3.35-2.61Z" />
            <path fill="#EA4335" d="M12 5.98c1.47 0 2.79.5 3.82 1.5l2.88-2.87A9.64 9.64 0 0 0 12 2a10 10 0 0 0-8.96 5.5l3.35 2.61C7.18 7.74 9.39 5.98 12 5.98Z" />
          </svg>
          Continue with Google
        </Button>

        <div className="trust-strip">
          <span><ShieldCheck /> Encrypted</span>
          <span><Sparkles /> Verified identity</span>
        </div>
      </section>
    </main>
  )
}
