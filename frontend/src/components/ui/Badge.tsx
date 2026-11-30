import type { HTMLAttributes } from 'react'

import { cn } from '@/utils/cn'

type BadgeVariant = 'default' | 'accent' | 'success' | 'warning' | 'outline' | 'dark' | 'muted' | 'light'
type BadgeSize = 'sm' | 'md'

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
  size?: BadgeSize
  dot?: boolean
}

const variantClasses: Record<BadgeVariant, string> = {
  default: 'bg-ink-100 text-ink-800',
  accent: 'bg-flame-100 text-flame-800',
  success: 'bg-sage-100 text-sage-700',
  warning: 'bg-amber-100 text-amber-800',
  outline: 'border border-ink-200 bg-transparent text-ink-700',
  dark: 'bg-ink-950 text-cream-50',
  muted: 'bg-cream-100 text-ink-600',
  light: 'bg-cream-50 text-ink-900',
}

const dotClasses: Record<BadgeVariant, string> = {
  default: 'bg-ink-500',
  accent: 'bg-flame-500',
  success: 'bg-sage-500',
  warning: 'bg-amber-500',
  outline: 'bg-ink-400',
  dark: 'bg-flame-400',
  muted: 'bg-ink-400',
  light: 'bg-flame-500',
}

export function Badge({ variant = 'default', size = 'sm', dot, className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-extrabold tracking-wide',
        size === 'sm' ? 'px-2.5 py-1 text-[0.6875rem]' : 'px-3 py-1.5 text-xs',
        variantClasses[variant],
        className,
      )}
      {...props}
    >
      {dot ? <span className={cn('size-1.5 rounded-full', dotClasses[variant])} aria-hidden="true" /> : null}
      {children}
    </span>
  )
}
