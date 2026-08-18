import { OTPInput, OTPInputContext } from 'input-otp'
import { Minus } from 'lucide-react'
import { useContext, type ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function InputOTP({ className, containerClassName, ...props }: ComponentProps<typeof OTPInput>) {
  return (
    <OTPInput
      data-slot="input-otp"
      containerClassName={cn('flex items-center justify-center gap-2', containerClassName)}
      className={cn('disabled:cursor-not-allowed', className)}
      {...props}
    />
  )
}

export function InputOTPGroup({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('flex items-center gap-2', className)} {...props} />
}

export function InputOTPSlot({ index, className, ...props }: ComponentProps<'div'> & { index: number }) {
  const context = useContext(OTPInputContext)
  const { char, hasFakeCaret, isActive } = context.slots[index] ?? {}

  return (
    <div
      className={cn(
        'relative flex size-[clamp(2.5rem,12vw,3rem)] items-center justify-center rounded-xl border border-input bg-card text-xl font-semibold text-primary transition-all',
        isActive && 'border-primary ring-2 ring-primary/15',
        className,
      )}
      {...props}
    >
      {char}
      {hasFakeCaret && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="h-6 w-px animate-caret-blink bg-primary" />
        </span>
      )}
    </div>
  )
}

export function InputOTPSeparator(props: ComponentProps<'div'>) {
  return (
    <div role="separator" {...props}>
      <Minus className="size-4 text-muted-foreground" />
    </div>
  )
}
