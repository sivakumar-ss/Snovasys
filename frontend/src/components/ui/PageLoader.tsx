import { Loader2 } from 'lucide-react'

export function PageLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 text-ink-500" role="status">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-cream-100">
        <Loader2 className="size-5 animate-spin" aria-hidden="true" />
      </span>
      <span className="text-sm font-semibold">{label}</span>
    </div>
  )
}
