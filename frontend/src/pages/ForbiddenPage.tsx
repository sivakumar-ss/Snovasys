import { ArrowLeft, ShieldOff } from 'lucide-react'
import { Link } from 'react-router-dom'

import { buttonClasses } from '@/components/ui/Button'
import { useDocumentTitle } from '@/hooks/use-document-title'

export function ForbiddenPage() {
  useDocumentTitle('Access denied')

  return (
    <div className="shell flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <span className="flex size-16 items-center justify-center rounded-2xl bg-red-100 text-red-600">
        <ShieldOff className="size-7" aria-hidden="true" />
      </span>
      <h1 className="mt-6 text-3xl font-extrabold tracking-[-0.04em] text-ink-950">Access denied</h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-500">
        You don't have permission to view this page. Sign in with an account that has the right role.
      </p>
      <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
        <Link to="/" className={buttonClasses()}>Back home</Link>
        <Link to="/login" className={buttonClasses({ variant: 'outline' })}>
          <ArrowLeft aria-hidden="true" />
          Sign in
        </Link>
      </div>
    </div>
  )
}
