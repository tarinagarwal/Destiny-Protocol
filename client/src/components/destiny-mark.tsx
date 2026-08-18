import { cn } from '@/lib/utils'

interface DestinyMarkProps {
  className?: string
  compact?: boolean
}

export function DestinyMark({ className, compact = false }: DestinyMarkProps) {
  return (
    <div className={cn('brand-lockup', compact && 'brand-lockup--compact', className)} aria-label="Destiny Protocol">
      <svg className="brand-mark" viewBox="0 0 96 96" role="img" aria-hidden="true">
        <defs>
          <linearGradient id="destiny-gold" x1="12" y1="10" x2="84" y2="88" gradientUnits="userSpaceOnUse">
            <stop stopColor="#F5D28F" />
            <stop offset="0.42" stopColor="#D79A45" />
            <stop offset="1" stopColor="#7F5426" />
          </linearGradient>
          <filter id="destiny-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <path d="M48 5 83 25v46L48 91 13 71V25L48 5Z" fill="#0B0C0C" stroke="url(#destiny-gold)" strokeWidth="2" />
        <path d="M48 13 75 29v36L48 82 21 65V29L48 13Z" fill="none" stroke="url(#destiny-gold)" strokeOpacity=".72" />
        <path d="M48 20 69 32v31L48 75 27 63V32L48 20Z" fill="#111212" stroke="#9B6C32" strokeWidth="1.5" />
        <rect x="35" y="34" width="26" height="30" rx="4" fill="#090A0A" stroke="url(#destiny-gold)" strokeWidth="2" />
        <circle cx="48" cy="49" r="7" fill="none" stroke="#E8B861" strokeWidth="2" filter="url(#destiny-glow)" />
        <path d="M48 42v14m-6-7h12" stroke="#E8B861" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M35 38h-3v22h3M61 38h3v22h-3" stroke="#8A602E" strokeWidth="1.5" />
      </svg>
      <div className="brand-type">
        <span>DESTINY</span>
        <small>PROTOCOL</small>
      </div>
    </div>
  )
}
