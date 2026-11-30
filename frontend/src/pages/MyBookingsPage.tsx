import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Button, buttonClasses } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageLoader } from '@/components/ui/PageLoader'
import { useBookings, useCancelBooking } from '@/hooks/use-bookings'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { getErrorMessage } from '@/utils/api-error'
import { formatEventDateTime } from '@/utils/formatters'

export function MyBookingsPage() {
  useDocumentTitle('My bookings')
  const bookingsQuery = useBookings()
  const cancelBooking = useCancelBooking()

  if (bookingsQuery.isLoading) return <PageLoader label="Loading bookings" />

  const bookings = bookingsQuery.data ?? []

  return (
    <div className="shell py-10">
      <h1 className="text-3xl font-extrabold tracking-[-0.04em] text-ink-950">My bookings</h1>
      <p className="mt-2 text-sm text-ink-500">Confirmed and cancelled reservations.</p>

      {bookingsQuery.isError ? (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-900">
          {getErrorMessage(bookingsQuery.error)}
        </div>
      ) : null}

      {bookings.length === 0 ? (
        <EmptyState
          title="No bookings yet"
          description="Confirm a hold to create your first booking."
          action={<Link to="/events" className={buttonClasses()}>Browse events</Link>}
          className="mt-8"
        />
      ) : (
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {bookings.map((booking) => (
            <div key={booking.id} className="rounded-3xl border border-ink-200 bg-white p-5 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs font-bold text-ink-500">{booking.bookingReference}</p>
                  <p className="mt-1 text-lg font-extrabold text-ink-950">
                    {booking.quantity} seat{booking.quantity === 1 ? '' : 's'}
                  </p>
                  {booking.eventName ? <p className="mt-0.5 text-xs text-ink-500">{booking.eventName}</p> : null}
                </div>
                <Badge variant={booking.status === 'CONFIRMED' ? 'success' : 'muted'} dot>
                  {booking.status}
                </Badge>
              </div>
              <p className="mt-3 text-xs text-ink-500">Booked {formatEventDateTime(booking.createdAt)}</p>
              <div className="mt-4 flex gap-2">
                <Link to={`/bookings/${booking.id}`} className={buttonClasses({ variant: 'outline', size: 'sm' })}>
                  Details
                </Link>
                {booking.status === 'CONFIRMED' ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => cancelBooking.mutate(booking.id)}
                    isLoading={cancelBooking.isPending}
                  >
                    Cancel
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
