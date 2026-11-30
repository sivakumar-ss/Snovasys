import { ArrowLeft, SearchX } from 'lucide-react'
import { Link } from 'react-router-dom'

import { buttonClasses } from '@/components/ui/Button'
import { useDocumentTitle } from '@/hooks/use-document-title'

export function NotFoundPage() {
  useDocumentTitle('Page not found')

  return (
    <div className="shell flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <div className="relative">
        <p className="text-[7rem] font-extrabold leading-none tracking-[-0.09em] text-ink-100 sm:text-[10rem]">404</p>
        <span className="absolute left-1/2 top-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 rotate-[-6deg] items-center justify-center rounded-2xl bg-flame-500 text-ink-950 shadow-float">
          <SearchX className="size-6" aria-hidden="true" />
        </span>
      </div>
      <h1 className="mt-4 text-balance text-3xl font-extrabold tracking-[-0.045em] text-ink-950 sm:text-4xl">
        This seat doesn&apos;t exist.
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-500">
        The page may have moved, or the link might have a typo. The event board is still exactly where you left it.
      </p>
      <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
        <Link to="/events" className={buttonClasses()}>
          Browse events
        </Link>
        <Link to="/" className={buttonClasses({ variant: 'outline' })}>
          <ArrowLeft aria-hidden="true" />
          Back home
        </Link>
      </div>
    </div>
  )
}
