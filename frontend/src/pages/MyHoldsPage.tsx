import { Link } from 'react-router-dom'

import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button, buttonClasses } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageLoader } from '@/components/ui/PageLoader'
import { useCancelHold } from '@/hooks/use-holds'
import { useHolds } from '@/hooks/use-holds'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { getErrorMessage } from '@/utils/api-error'
import { formatEventDateTime } from '@/utils/formatters'

export function MyHoldsPage() {
  useDocumentTitle('My holds')
  const holdsQuery = useHolds()
  const cancelHold = useCancelHold()

  if (holdsQuery.isLoading) return <PageLoader label="Loading holds" />

  const holds = holdsQuery.data ?? []

  return (
    <div className="shell py-10">
      <h1 className="text-3xl font-extrabold tracking-[-0.04em] text-ink-950">My active holds</h1>
      <p className="mt-2 text-sm text-ink-500">Short-lived seat reservations. Confirm before they expire.</p>

      {holdsQuery.isError ? (
        <div className="mt-6">
          <Alert variant="error">{getErrorMessage(holdsQuery.error)}</Alert>
        </div>
      ) : null}

      {holds.length === 0 ? (
        <EmptyState
          title="No holds yet"
          description="Reserve seats from an event page to see them here."
          action={<Link to="/events" className={buttonClasses()}>Browse events</Link>}
          className="mt-8"
        />
      ) : (
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {holds.map((hold) => (
            <div key={hold.holdId} className="rounded-3xl border border-ink-200 bg-white p-5 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-ink-500">Hold {hold.holdId.slice(0, 8)}</p>
                  <p className="mt-1 text-lg font-extrabold text-ink-950">{hold.quantity} seat{hold.quantity === 1 ? '' : 's'}</p>
                </div>
                <Badge variant={hold.status === 'ACTIVE' ? 'success' : hold.status === 'EXPIRED' ? 'muted' : 'default'} dot>
                  {hold.status}
                </Badge>
              </div>
              <p className="mt-3 text-xs text-ink-500">Expires {formatEventDateTime(hold.expiresAt)}</p>
              {hold.status === 'ACTIVE' ? (
                <div className="mt-4 flex gap-2">
                  <Link to={`/holds/${hold.holdId}`} className={buttonClasses({ size: 'sm' })}>
                    Confirm
                  </Link>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => cancelHold.mutate(hold.holdId)}
                    isLoading={cancelHold.isPending}
                  >
                    Cancel
                  </Button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}


