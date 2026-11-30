import { cn } from '@/utils/cn'
import { getInitials } from '@/utils/formatters'

interface AvatarProps {
  name: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

export function Avatar({ name, size = 'md', className }: AvatarProps) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-flame-500 font-extrabold text-ink-950',
        size === 'sm' && 'size-8 text-[0.6875rem]',
        size === 'md' && 'size-9 text-xs',
        size === 'lg' && 'size-16 text-lg',
        className,
      )}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  )
}
