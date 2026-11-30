import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button, buttonClasses } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/PageLoader'
import { useCancelHold } from '@/hooks/use-holds'
import { useConfirmBooking } from '@/hooks/use-bookings'
import { useHold } from '@/hooks/use-holds'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { getIdempotencyKey, clearIdempotencyKey } from '@/utils/idempotency'
import { ApiClientError, getErrorMessage } from '@/utils/api-error'
import { formatEventDateTime } from '@/utils/formatters'
import { Link, useParams } from 'react-router-dom'
import type { Booking } from '@/types/booking'
import { useEffect, useMemo, useState } from 'react'

export function HoldConfirmationPage() {
  const { holdId } = useParams<{ holdId: string }>()
  const holdQuery = useHold(holdId)
  const hold = holdQuery.data
  const cancelHold = useCancelHold()
  const confirmBooking = useConfirmBooking()
  const [now, setNow] = useState(Date.now())
  const [booking, setBooking] = useState<Booking | null>(null)
  const [error, setError] = useState<string | null>(null)

  useDocumentTitle('Hold confirmation')

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const remaining = useMemo(() => {
    if (!hold) return 0
    return Math.max(0, Math.round((new Date(hold.expiresAt).getTime() - now) / 1000))
  }, [hold, now])

  const expired = remaining <= 0 || hold?.status !== 'ACTIVE'

  const handleConfirm = async () => {
    if (!hold) return
    setError(null)
    const key = getIdempotencyKey(`confirm:${hold.holdId}`)
    try {
      const result = await confirmBooking.mutateAsync({ holdId: hold.holdId, idempotencyKey: key })
      setBooking(result)
      clearIdempotencyKey(`confirm:${hold.holdId}`)
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message)
      } else {
        setError(getErrorMessage(err))
      }
    }
  }

  const handleCancel = async () => {
    if (!hold) return
    setError(null)
    try {
      await cancelHold.mutateAsync(hold.holdId)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  if (holdQuery.isLoading) return <PageLoader label="Loading hold" />
  if (holdQuery.isError || !hold) {
    return (
      <div className="shell py-16">
        <Alert variant="error" title="Hold not found">
          {getErrorMessage(holdQuery.error)}
        </Alert>
      </div>
    )
  }

  if (booking) {
    return (
      <div className="shell max-w-2xl py-12">
        <div className="rounded-3xl border border-sage-300 bg-sage-100/60 p-8 text-center">
          <Badge variant="success" dot className="mx-auto w-fit">
            Confirmed
          </Badge>
          <h1 className="mt-4 text-3xl font-extrabold tracking-[-0.04em] text-ink-950">Booking confirmed</h1>
          <p className="mt-2 text-sm text-ink-600">Your seats are locked in.</p>
          <div className="mt-6 rounded-2xl bg-white p-5 text-left">
            <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Reference</p>
            <p className="mt-1 font-mono text-lg font-extrabold text-ink-950">{booking.bookingReference}</p>
            <p className="mt-3 text-xs text-ink-500">
              {booking.quantity} seat{booking.quantity === 1 ? '' : 's'} · {booking.eventName ?? 'Event'}
            </p>
          </div>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link to={`/bookings/${booking.id}`} className={buttonClasses()}>
              View booking
            </Link>
            <Link to="/events" className={buttonClasses({ variant: 'outline' })}>
              Browse more
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="shell max-w-2xl py-10">
      <h1 className="text-3xl font-extrabold tracking-[-0.04em] text-ink-950">Hold confirmation</h1>
      <p className="mt-2 text-sm text-ink-500">Confirm before the hold expires.</p>

      {error ? <Alert variant="error" className="mt-6">{error}</Alert> : null}

      <div className="mt-6 rounded-3xl border border-ink-200 bg-white p-6 shadow-card">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Status</p>
            <Badge variant={hold.status === 'ACTIVE' ? 'success' : 'muted'} dot className="mt-1">
              {hold.status}
            </Badge>
          </div>
          <div className="text-right">
            <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Expires</p>
            <p className="mt-1 text-sm font-extrabold text-ink-950">{formatEventDateTime(hold.expiresAt)}</p>
          </div>
        </div>

        <div className="mt-6">
          <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Time remaining</p>
          <p className={`mt-1 text-4xl font-extrabold tracking-[-0.04em] ${remaining <= 15 ? 'text-red-600' : 'text-ink-950'}`}>
            {remaining}s
          </p>
          {remaining <= 15 && remaining > 0 ? (
            <p className="mt-1 text-xs font-bold text-red-600">Hurry — your hold is about to expire.</p>
          ) : null}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-cream-50 p-4">
            <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Quantity</p>
            <p className="mt-1 text-lg font-extrabold text-ink-950">{hold.quantity}</p>
          </div>
          <div className="rounded-2xl bg-cream-50 p-4">
            <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Event</p>
            <p className="mt-1 truncate text-sm font-extrabold text-ink-950">{hold.eventId}</p>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Button
            size="lg"
            className="flex-1"
            onClick={handleConfirm}
            isLoading={confirmBooking.isPending}
            disabled={expired}
          >
            Confirm booking
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="flex-1"
            onClick={handleCancel}
            isLoading={cancelHold.isPending}
            disabled={hold.status !== 'ACTIVE'}
          >
            Cancel hold
          </Button>
        </div>
        {expired ? (
          <p className="mt-3 text-center text-xs font-bold text-red-600">This hold has expired and can no longer be confirmed.</p>
        ) : null}
      </div>
    </div>
  )
}
