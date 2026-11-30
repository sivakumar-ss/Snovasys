import { cn } from '@/utils/cn'

interface LogoProps {
  theme?: 'dark' | 'light'
  size?: 'sm' | 'md'
  /** Use "inherit" when the logo sits on an accent-colored surface. */
  accent?: 'flame' | 'inherit'
  className?: string
}

export function Logo({ theme = 'dark', size = 'md', accent = 'flame', className }: LogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)} aria-label="SeatLock">
      <svg
        viewBox="0 0 40 40"
        className={cn(size === 'sm' ? 'size-8' : 'size-9', 'shrink-0')}
        aria-hidden="true"
      >
        <rect width="40" height="40" rx="12" fill={theme === 'light' ? '#FBF8F1' : '#13140F'} />
        <path
          d="M11.5 12.5h11.25c5.35 0 8.75 2.8 8.75 7.15 0 4.36-3.4 7.2-8.75 7.2H17c-2.6 0-4.45 1.9-4.45 4.4"
          stroke="#FF5A36"
          strokeWidth="4.2"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="29.5" cy="31.5" r="3.2" fill={theme === 'light' ? '#13140F' : '#FBF8F1'} />
      </svg>
      <span
        className={cn(
          'font-extrabold tracking-[-0.045em]',
          size === 'sm' ? 'text-lg' : 'text-xl',
          theme === 'light' ? 'text-cream-50' : 'text-ink-950',
        )}
      >
        Seat
        <span
          className={
            accent === 'inherit'
              ? theme === 'light'
                ? 'text-cream-50'
                : 'text-ink-950'
              : theme === 'light'
                ? 'text-flame-400'
                : 'text-flame-500'
          }
        >
          Lock
        </span>
      </span>
    </span>
  )
}
