import {
  ArrowLeft,
  CalendarDays,
  CalendarX2,
  Clock3,
  Info,
  LockKeyhole,
  MapPin,
  Users,
} from 'lucide-react'

import { Link, useNavigate, useParams } from 'react-router-dom'

import { useState } from 'react'

import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button, buttonClasses } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useCreateHold } from '@/hooks/use-holds'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { useEvent } from '@/hooks/use-events'
import { ApiClientError, getErrorMessage } from '@/utils/api-error'
import { formatEventDateTime, formatEventTime } from '@/utils/formatters'

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>()
  const eventQuery = useEvent(id)
  const event = eventQuery.data
  const navigate = useNavigate()
  const createHold = useCreateHold()
  const [quantity, setQuantity] = useState(1)

  useDocumentTitle(event?.name ?? 'Event')

  if (eventQuery.isLoading) {
    return (
      <div className="shell py-8">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="mt-6 h-[24rem] w-full rounded-4xl sm:h-[30rem]" />
        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_25rem]">
          <div className="space-y-4">
            <Skeleton className="h-7 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-4/5" />
          </div>
          <Skeleton className="h-96 rounded-3xl" />
        </div>
      </div>
    )
  }

  if (eventQuery.isError || !event) {
    const notFound = eventQuery.error instanceof ApiClientError && eventQuery.error.status === 404

    return (
      <div className="shell py-16">
        {notFound ? (
          <EmptyState
            icon={CalendarX2}
            title="That event has left the building"
            description="The link may be wrong, or this event is no longer available. The rest of the calendar is still here."
            action={
              <Link to="/events" className={buttonClasses()}>
                Back to all events
              </Link>
            }
          />
        ) : (
          <Alert variant="error" title="We couldn't load this event">
            <p>{getErrorMessage(eventQuery.error)}</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => eventQuery.refetch()}>
              Try again
            </Button>
          </Alert>
        )}
      </div>
    )
  }

  return (
    <>
      <section className="shell pt-6 sm:pt-8">
        <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-xs font-semibold text-ink-500">
          <Link to="/events" className="inline-flex items-center gap-1.5 transition hover:text-ink-950">
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            All events
          </Link>
          <span aria-hidden="true">/</span>
          <span className="truncate text-ink-700">{event.venue}</span>
        </nav>

        <div className="relative min-h-[24rem] overflow-hidden rounded-4xl bg-ink-950 sm:min-h-[30rem]">
          <div className="absolute inset-0 bg-gradient-to-br from-ink-800 via-ink-700 to-flame-800" aria-hidden="true" />
          <div
            className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/55 to-ink-950/5"
            aria-hidden="true"
          />
          <div className="absolute inset-x-0 top-0 flex items-start justify-between p-5 sm:p-7">
            <Badge variant="light" className="bg-cream-50/95 text-ink-950 backdrop-blur">
              Preview · booking soon
            </Badge>
            <Badge variant="dark" dot className="border border-white/10 bg-ink-950/60 backdrop-blur">
              {event.availableQuantity.toLocaleString()} seats tracked
            </Badge>
          </div>

          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 lg:p-10">
            <p className="eyebrow text-flame-300">{event.venue}</p>
            <h1 className="mt-3 max-w-4xl text-balance text-4xl font-extrabold leading-[0.98] tracking-[-0.06em] text-cream-50 sm:text-6xl">
              {event.name}
            </h1>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-bold text-cream-200/75 sm:text-sm">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-4 text-flame-300" aria-hidden="true" />
                {formatEventDateTime(event.eventDate)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock3 className="size-4 text-flame-300" aria-hidden="true" />
                {formatEventTime(event.eventDate)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-4 text-flame-300" aria-hidden="true" />
                {event.venue}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="shell grid gap-10 py-10 sm:py-14 lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-14">
        <div className="min-w-0">
          <div className="border-b border-ink-200 pb-8">
            <p className="eyebrow text-flame-600">About this event</p>
            <h2 className="mt-3 text-balance text-2xl font-extrabold tracking-[-0.035em] text-ink-950 sm:text-3xl">
              The details, before the doors.
            </h2>
            <p className="mt-4 whitespace-pre-line text-pretty text-sm leading-7 text-ink-600 sm:text-[0.9375rem]">
              {event.description}
            </p>
          </div>

          <div className="grid gap-3 py-8 sm:grid-cols-3">
            <div className="rounded-2xl border border-ink-200 bg-white p-4">
              <CalendarDays className="size-4 text-flame-600" aria-hidden="true" />
              <p className="mt-3 text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">When</p>
              <p className="mt-1 text-sm font-extrabold leading-snug text-ink-950">{formatEventDateTime(event.eventDate)}</p>
            </div>
            <div className="rounded-2xl border border-ink-200 bg-white p-4">
              <MapPin className="size-4 text-flame-600" aria-hidden="true" />
              <p className="mt-3 text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Where</p>
              <p className="mt-1 text-sm font-extrabold leading-snug text-ink-950">{event.venue}</p>
            </div>
            <div className="rounded-2xl border border-ink-200 bg-white p-4">
              <Users className="size-4 text-flame-600" aria-hidden="true" />
              <p className="mt-3 text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Availability</p>
              <p className="mt-1 text-sm font-extrabold leading-snug text-ink-950">
                {event.availableQuantity.toLocaleString()} seats left
              </p>
              <p className="mt-1 text-xs text-ink-500">
                {event.activeHoldQuantity.toLocaleString()} held · {event.confirmedBookingQuantity.toLocaleString()} booked
              </p>
            </div>
          </div>

          <div className="rounded-3xl bg-cream-100/80 p-6 sm:p-7">
            <div className="flex items-center gap-2">
              <Info className="size-4 text-flame-600" aria-hidden="true" />
              <h3 className="text-sm font-extrabold text-ink-950">Good to know</h3>
            </div>
            <ul className="mt-4 grid gap-3 text-xs leading-relaxed text-ink-600 sm:grid-cols-2">
              <li className="flex gap-2">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-flame-500" aria-hidden="true" />
                Availability shown here is read live from the event inventory.
              </li>
              <li className="flex gap-2">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-flame-500" aria-hidden="true" />
                Reservations are not enabled yet in the UI; this preview does not charge or hold seats.
              </li>
              <li className="flex gap-2">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-flame-500" aria-hidden="true" />
                The reservation engine will use short-lived holds and idempotent booking confirmation.
              </li>
              <li className="flex gap-2">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-flame-500" aria-hidden="true" />
                Concurrency safety is enforced by locking the event row in PostgreSQL.
              </li>
            </ul>
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="overflow-hidden rounded-3xl border border-ink-200 bg-white shadow-card">
            <div className="border-b border-ink-100 bg-cream-50/70 p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Live inventory</p>
                  <p className="mt-1 text-2xl font-extrabold tracking-[-0.04em] text-ink-950">
                    {event.availableQuantity.toLocaleString()} left
                  </p>
                </div>
                <Badge variant="success" dot>
                  Live
                </Badge>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-500">
                Counts refresh from the same inventory the booking engine will use.
              </p>
            </div>

            <div className="p-5">
              <div className="space-y-3">
                <div>
                  <label className="text-[0.8125rem] font-bold text-ink-800">Quantity</label>
                  <input
                    type="number"
                    min={1}
                    max={event.availableQuantity}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                    className="mt-1.5 h-11 w-full rounded-xl border border-ink-200 bg-white px-3.5 text-sm font-medium text-ink-950 focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-ink-950/5"
                  />
                </div>
                <Button
                  size="lg"
                  className="w-full"
                  isLoading={createHold.isPending}
                  disabled={event.availableQuantity <= 0}
                  onClick={async () => {
                    try {
                      const hold = await createHold.mutateAsync({ eventId: event.id, quantity })
                      navigate(`/holds/${hold.holdId}`)
                    } catch {
                      // error handled by mutation state
                    }
                  }}
                >
                  Reserve seats
                </Button>
              </div>
            </div>

            <div className="border-t border-ink-100 bg-cream-50/50 p-5">
              <div className="flex items-start gap-2.5 text-xs leading-relaxed text-ink-500">
                <LockKeyhole className="mt-0.5 size-4 shrink-0 text-ink-600" aria-hidden="true" />
                <p>
                  <strong className="font-extrabold text-ink-800">Reservations open soon.</strong> The concurrency-safe
                  hold flow is the next milestone. You can browse every live count today.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-center gap-2 text-[0.6875rem] font-semibold text-ink-400">
            <Users className="size-3.5" aria-hidden="true" />
            No card required · Preview inventory
          </div>
        </aside>
      </section>
    </>
  )
}
