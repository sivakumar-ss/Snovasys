import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Button, buttonClasses } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/PageLoader'
import { useBooking } from '@/hooks/use-bookings'
import { useCancelBooking } from '@/hooks/use-bookings'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { getErrorMessage } from '@/utils/api-error'
import { formatEventDateTime } from '@/utils/formatters'

export function BookingDetailPage() {
  const { id } = useParams<{ id: string }>()
  const bookingQuery = useBooking(id)
  const cancelBooking = useCancelBooking()
  const booking = bookingQuery.data

  useDocumentTitle(booking ? `Booking ${booking.bookingReference}` : 'Booking')

  if (bookingQuery.isLoading) return <PageLoader label="Loading booking" />
  if (bookingQuery.isError || !booking) {
    return (
      <div className="shell py-16">
        <p className="text-sm text-red-600">{getErrorMessage(bookingQuery.error)}</p>
        <Link to="/bookings" className={buttonClasses({ variant: 'outline', className: 'mt-4' })}>
          Back to bookings
        </Link>
      </div>
    )
  }

  return (
    <div className="shell max-w-2xl py-10">
      <Link to="/bookings" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 transition hover:text-ink-950">
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        Back to bookings
      </Link>
      <h1 className="mt-4 text-3xl font-extrabold tracking-[-0.04em] text-ink-950">Booking details</h1>

      <div className="mt-6 rounded-3xl border border-ink-200 bg-white p-6 shadow-card">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Reference</p>
            <p className="mt-1 font-mono text-xl font-extrabold text-ink-950">{booking.bookingReference}</p>
          </div>
          <Badge variant={booking.status === 'CONFIRMED' ? 'success' : 'muted'} dot>
            {booking.status}
          </Badge>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-cream-50 p-4">
            <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Event</p>
            <p className="mt-1 text-sm font-extrabold text-ink-950">{booking.eventName ?? booking.eventId}</p>
          </div>
          <div className="rounded-2xl bg-cream-50 p-4">
            <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Quantity</p>
            <p className="mt-1 text-sm font-extrabold text-ink-950">{booking.quantity} seat{booking.quantity === 1 ? '' : 's'}</p>
          </div>
          <div className="rounded-2xl bg-cream-50 p-4">
            <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Booked at</p>
            <p className="mt-1 text-sm font-extrabold text-ink-950">{formatEventDateTime(booking.createdAt)}</p>
          </div>
          <div className="rounded-2xl bg-cream-50 p-4">
            <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Hold</p>
            <p className="mt-1 font-mono text-xs text-ink-700">{booking.holdId}</p>
          </div>
        </div>

        {booking.status === 'CONFIRMED' ? (
          <Button
            variant="outline"
            className="mt-6"
            onClick={() => cancelBooking.mutate(booking.id)}
            isLoading={cancelBooking.isPending}
          >
            Cancel booking
          </Button>
        ) : booking.cancelledAt ? (
          <p className="mt-6 text-xs text-ink-500">Cancelled {formatEventDateTime(booking.cancelledAt)}</p>
        ) : null}
      </div>
    </div>
  )
}
