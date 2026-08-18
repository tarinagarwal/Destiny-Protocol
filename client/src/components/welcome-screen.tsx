import { ArrowRight, Check, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DestinyMark } from './destiny-mark'

interface WelcomeScreenProps {
  displayName: string
  busy: boolean
  onBegin: () => void
  onLogout: () => Promise<void>
}

function VaultIllustration() {
  return (
    <svg className="welcome-vault" viewBox="0 0 420 330" role="img" aria-label="A secured Destiny vault">
      <defs>
        <linearGradient id="vault-face" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#292823" />
          <stop offset="0.48" stopColor="#121312" />
          <stop offset="1" stopColor="#070808" />
        </linearGradient>
        <linearGradient id="vault-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f4d38a" />
          <stop offset="0.45" stopColor="#d59a45" />
          <stop offset="1" stopColor="#765024" />
        </linearGradient>
        <radialGradient id="vault-glow">
          <stop offset="0" stopColor="#e9ad54" stopOpacity=".32" />
          <stop offset="1" stopColor="#e9ad54" stopOpacity="0" />
        </radialGradient>
        <filter id="vault-shadow" x="-30%" y="-30%" width="160%" height="180%">
          <feDropShadow dx="0" dy="22" stdDeviation="18" floodColor="#000" floodOpacity=".75" />
        </filter>
      </defs>

      <ellipse cx="210" cy="170" rx="190" ry="155" fill="url(#vault-glow)" />
      <g opacity=".55" stroke="#b78139" strokeWidth="1">
        <path d="M20 94h77l25 25h46" />
        <path d="M400 102h-72l-24 24h-40" />
        <path d="M36 254h74l20-20h38" />
        <path d="M384 246h-69l-20-20h-34" />
        <circle cx="20" cy="94" r="3" fill="#dda654" />
        <circle cx="400" cy="102" r="3" fill="#dda654" />
        <circle cx="36" cy="254" r="3" fill="#dda654" />
        <circle cx="384" cy="246" r="3" fill="#dda654" />
      </g>

      <g filter="url(#vault-shadow)">
        <rect x="105" y="54" width="210" height="236" rx="28" fill="#080908" stroke="#332f27" strokeWidth="5" />
        <rect x="120" y="69" width="180" height="206" rx="20" fill="url(#vault-face)" stroke="url(#vault-gold)" strokeWidth="2" />
        <path d="M137 92h146M137 252h146" stroke="#6c512b" strokeOpacity=".5" />
        <circle cx="210" cy="169" r="64" fill="#0c0d0c" stroke="#6d522d" strokeWidth="4" />
        <circle cx="210" cy="169" r="48" fill="#171815" stroke="url(#vault-gold)" strokeWidth="2.5" />
        <circle cx="210" cy="169" r="13" fill="#090a09" stroke="#e1aa55" strokeWidth="3" />
        <g stroke="#dca552" strokeWidth="7" strokeLinecap="round">
          <path d="M210 121v24" />
          <path d="M210 193v24" />
          <path d="M162 169h24" />
          <path d="M234 169h24" />
          <path d="m176 135 17 17" />
          <path d="m227 186 17 17" />
          <path d="m244 135-17 17" />
          <path d="m193 186-17 17" />
        </g>
        <rect x="294" y="139" width="19" height="62" rx="8" fill="url(#vault-gold)" />
        <g fill="#dba654">
          <circle cx="139" cy="89" r="4" /><circle cx="281" cy="89" r="4" />
          <circle cx="139" cy="255" r="4" /><circle cx="281" cy="255" r="4" />
        </g>
      </g>
    </svg>
  )
}

const trustPoints = [
  'Identity verification happens through DigiLocker, India’s official document wallet.',
  'We keep only your legal name, date of birth, address, and masked Aadhaar details.',
  'Your full Aadhaar number is never stored by Destiny Protocol.',
  'Your verified identity becomes the secure foundation for every future property capsule.',
]

export function WelcomeScreen({ displayName, busy, onBegin, onLogout }: WelcomeScreenProps) {
  return (
    <main className="onboarding-page welcome-page">
      <header className="onboarding-topbar">
        <DestinyMark compact />
        <button type="button" className="icon-action" disabled={busy} onClick={() => void onLogout()} aria-label="Sign out">
          <LogOut />
        </button>
      </header>

      <section className="welcome-shell" aria-labelledby="welcome-title">
        <div className="welcome-art"><VaultIllustration /></div>
        <div className="welcome-content">
          <p className="eyebrow">Your legacy, verified</p>
          <h1 id="welcome-title">Welcome, {displayName.split(' ')[0]}</h1>
          <p className="welcome-lead">Before property can be protected, identity has to be beyond doubt. Destiny makes that first step private, official, and simple.</p>

          <ul className="welcome-points">
            {trustPoints.map((point) => (
              <li key={point}><span><Check /></span><p>{point}</p></li>
            ))}
          </ul>

          <div className="welcome-actions">
            <Button variant="destiny" size="lg" onClick={onBegin} disabled={busy}>
              Begin <ArrowRight />
            </Button>
            <p>No information is collected on this screen.</p>
          </div>
        </div>
      </section>
    </main>
  )
}
