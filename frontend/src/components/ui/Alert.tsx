import { AlertCircle, CheckCircle2, Info, TriangleAlert } from 'lucide-react'
import type { HTMLAttributes, ReactNode } from 'react'

import { cn } from '@/utils/cn'

type AlertVariant = 'error' | 'success' | 'info' | 'warning'

interface AlertProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  variant?: AlertVariant
  title?: ReactNode
}

const styles: Record<AlertVariant, { wrapper: string; icon: string; Icon: typeof AlertCircle }> = {
  error: {
    wrapper: 'border-red-200 bg-red-50 text-red-900',
    icon: 'text-red-600',
    Icon: AlertCircle,
  },
  success: {
    wrapper: 'border-sage-300/70 bg-sage-100 text-ink-900',
    icon: 'text-sage-700',
    Icon: CheckCircle2,
  },
  info: {
    wrapper: 'border-ink-200 bg-white text-ink-800',
    icon: 'text-ink-500',
    Icon: Info,
  },
  warning: {
    wrapper: 'border-amber-200 bg-amber-50 text-amber-950',
    icon: 'text-amber-600',
    Icon: TriangleAlert,
  },
}

export function Alert({ variant = 'info', title, className, children, ...props }: AlertProps) {
  const { wrapper, icon, Icon } = styles[variant]
  const isUrgent = variant === 'error' || variant === 'warning'

  return (
    <div
      role={isUrgent ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-xl border p-3.5 text-sm', wrapper, className)}
      {...props}
    >
      <Icon className={cn('mt-0.5 size-4 shrink-0', icon)} aria-hidden="true" />
      <div className="min-w-0 space-y-0.5">
        {title ? <p className="font-bold">{title}</p> : null}
        <div className="leading-relaxed [&_p]:leading-relaxed">{children}</div>
      </div>
    </div>
  )
}
