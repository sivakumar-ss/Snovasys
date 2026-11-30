import { Loader2 } from 'lucide-react'
import { forwardRef, type ButtonHTMLAttributes } from 'react'

import { cn } from '@/utils/cn'

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'light' | 'danger'
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon'

interface ButtonStyleOptions {
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-flame-500 text-ink-950 shadow-button hover:bg-flame-400 active:bg-flame-600 disabled:hover:bg-flame-500',
  secondary:
    'bg-ink-950 text-cream-50 hover:bg-ink-800 active:bg-ink-900 disabled:hover:bg-ink-950',
  outline:
    'border border-ink-200 bg-transparent text-ink-900 hover:border-ink-900 hover:bg-white active:bg-cream-100',
  ghost: 'text-ink-700 hover:bg-ink-100/70 hover:text-ink-950 active:bg-ink-100',
  light: 'bg-cream-50 text-ink-950 shadow-float hover:bg-white active:bg-cream-100',
  danger: 'bg-red-600 text-white hover:bg-red-500 active:bg-red-700',
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 gap-1.5 rounded-lg px-3.5 text-[0.8125rem]',
  md: 'h-11 gap-2 rounded-xl px-5 text-sm',
  lg: 'h-12 gap-2.5 rounded-xl px-6 text-[0.9375rem]',
  icon: 'size-10 rounded-xl',
}

export function buttonClasses({ variant = 'primary', size = 'md', className }: ButtonStyleOptions = {}) {
  return cn(
    'inline-flex select-none items-center justify-center whitespace-nowrap font-bold transition duration-200 disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0',
    variantClasses[variant],
    sizeClasses[size],
    className,
  )
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonStyleOptions {
  isLoading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', className, isLoading, disabled, children, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={buttonClasses({ variant, size, className })}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      {...props}
    >
      {isLoading ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  )
})
