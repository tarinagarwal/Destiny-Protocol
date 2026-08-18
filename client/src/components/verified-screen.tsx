import { ArrowRight, Check, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { VerifiedIdentity } from '@/services/api'
import { DestinyMark } from './destiny-mark'

interface VerifiedScreenProps {
  identity: VerifiedIdentity
  onContinue: () => void
}

function GoldVerificationSeal() {
  return (
    <div className="verified-seal-wrap" aria-hidden="true">
      <span className="seal-spark seal-spark--one" /><span className="seal-spark seal-spark--two" /><span className="seal-spark seal-spark--three" />
      <svg className="verified-seal" viewBox="0 0 240 240">
        <defs>
          <linearGradient id="sealGold" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff0b5" /><stop offset=".32" stopColor="#f0c76e" /><stop offset=".7" stopColor="#c48232" /><stop offset="1" stopColor="#71451b" /></linearGradient>
          <radialGradient id="sealFace"><stop stopColor="#302416" /><stop offset=".7" stopColor="#15120d" /><stop offset="1" stopColor="#090a09" /></radialGradient>
          <filter id="sealGlow" x="-60%" y="-60%" width="220%" height="220%"><feDropShadow dx="0" dy="0" stdDeviation="11" floodColor="#dfa84e" floodOpacity=".42" /><feDropShadow dx="0" dy="18" stdDeviation="15" floodColor="#000" floodOpacity=".55" /></filter>
        </defs>
        <g className="seal-rays" fill="url(#sealGold)">
          {Array.from({ length: 20 }, (_, index) => <path key={index} d="M116 14l4-10 4 10-4 15z" transform={`rotate(${index * 18} 120 120)`} />)}
        </g>
        <circle cx="120" cy="120" r="90" fill="url(#sealFace)" stroke="url(#sealGold)" strokeWidth="5" filter="url(#sealGlow)" />
        <circle className="seal-dash-ring" cx="120" cy="120" r="76" fill="none" stroke="#e8b95e" strokeDasharray="2 8" strokeLinecap="round" strokeWidth="2" opacity=".62" />
        <circle cx="120" cy="120" r="62" fill="#d9a248" fillOpacity=".07" stroke="#8a602d" />
        <path className="seal-shield" d="M120 73l37 14v28c0 27-15 45-37 56-22-11-37-29-37-56V87z" fill="url(#sealGold)" fillOpacity=".13" stroke="url(#sealGold)" strokeWidth="3" />
        <path className="seal-check" d="m99 121 14 14 30-35" fill="none" stroke="url(#sealGold)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="9" />
      </svg>
    </div>
  )
}

export function VerifiedScreen({ identity, onContinue }: VerifiedScreenProps) {
  return (
    <main className="verified-page">
      <div className="verified-ambient verified-ambient--one" /><div className="verified-ambient verified-ambient--two" />
      <header className="verified-brand"><DestinyMark compact /></header>
      <section className="verified-content" aria-labelledby="verified-title">
        <GoldVerificationSeal />
        <p className="eyebrow">Identity secured</p>
        <h1 id="verified-title">You’re verified.</h1>
        <p className="verified-lede">Your identity now carries the certainty your legacy deserves.</p>
        <div className="verified-identity-card">
          <span className="verified-avatar"><ShieldCheck /></span>
          <div><small>Verified name</small><strong>{identity.legalName}</strong></div>
          <span className="verified-check"><Check /></span>
          <div className="verified-aadhaar"><small>Aadhaar</small><strong>•••• •••• {identity.aadhaarLast4}</strong></div>
        </div>
        <Button variant="destiny" size="lg" className="verified-continue" onClick={onContinue}>Enter Destiny <ArrowRight /></Button>
        <p className="verified-note">Nothing new is collected when you continue.</p>
      </section>
    </main>
  )
}
