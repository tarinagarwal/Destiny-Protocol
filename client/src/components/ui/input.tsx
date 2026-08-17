import type { InputHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export function Input({ className, type, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type={type}
      className={cn(
        'h-14 w-full rounded-2xl border border-input bg-card/75 px-4 text-base text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-primary/65 focus:ring-2 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}
