import { CalendarDays, MapPin, Users } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import type { EventSummary } from '@/types/event'
import { cn } from '@/utils/cn'
import { formatDateParts } from '@/utils/formatters'

interface EventCardProps {
  event: EventSummary
  className?: string
}

export function EventCard({ event, className }: EventCardProps) {
  const date = formatDateParts(event.eventDate)

  return (
    <Link
      to={`/events/${event.id}`}
      className={cn(
        'group flex h-full flex-col overflow-hidden rounded-3xl border border-ink-200/80 bg-white shadow-card transition duration-300 hover:-translate-y-1 hover:border-ink-300 hover:shadow-float',
        className,
      )}
    >
      <div className="relative aspect-[16/11] overflow-hidden bg-ink-900">
        <div
          className="absolute inset-0 bg-gradient-to-br from-ink-800 via-ink-700 to-flame-800"
          aria-hidden="true"
        />
        <div className="absolute -right-12 -top-12 size-48 rounded-full border-[24px] border-cream-50/10" aria-hidden="true" />

        <div className="absolute inset-0 bg-gradient-to-t from-ink-950/70 via-ink-950/5 to-transparent" aria-hidden="true" />

        <div className="absolute left-4 top-4 flex items-center gap-1 rounded-xl border border-white/20 bg-cream-50/95 py-1.5 pl-2 pr-3 shadow-sm backdrop-blur">
          <CalendarDays className="size-3.5 text-flame-600" aria-hidden="true" />
          <span className="text-[0.6875rem] font-extrabold uppercase tracking-wide text-ink-900">
            {date.month} {date.day}
          </span>
        </div>

        <Badge
          variant={event.bookingStatus === 'SOLD_OUT' ? 'muted' : 'dark'}
          dot
          className="absolute right-4 top-4 border border-white/10 bg-ink-950/75 backdrop-blur"
        >
          {event.bookingStatus === 'SOLD_OUT' ? 'Sold out' : 'Booking soon'}
        </Badge>

        <div className="absolute inset-x-4 bottom-4 flex items-center gap-1.5 text-xs font-bold text-cream-50/85">
          <MapPin className="size-3.5" aria-hidden="true" />
          {event.venue}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-balance text-[1.125rem] font-extrabold leading-snug tracking-[-0.02em] text-ink-950 transition group-hover:text-flame-700">
          {event.name}
        </h3>

        <div className="mt-auto space-y-3 border-t border-ink-100 pt-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-ink-400">Capacity</p>
              <p className="mt-0.5 text-lg font-extrabold tracking-tight text-ink-950">
                {event.capacity.toLocaleString()}
              </p>
            </div>
            <div className="flex items-center gap-1.5 pb-0.5 text-xs font-bold text-ink-500">
              <Users className="size-3.5 text-sage-700" aria-hidden="true" />
              {event.availableQuantity.toLocaleString()} available
            </div>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-ink-100"
            role="progressbar"
            aria-valuenow={Math.round((event.availableQuantity / event.capacity) * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Seat availability"
          >
            <div
              className="h-full rounded-full bg-sage-500 transition-all"
              style={{ width: `${Math.max(0, Math.min(100, (event.availableQuantity / event.capacity) * 100))}%` }}
            />
          </div>
        </div>
      </div>
    </Link>
  )
}

export function EventCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl border border-ink-200/80 bg-white shadow-card">
      <div className="aspect-[16/11] animate-pulse bg-ink-100" />
      <div className="space-y-3 p-5">
        <div className="h-5 w-4/5 animate-pulse rounded bg-ink-100" />
        <div className="h-3.5 w-2/5 animate-pulse rounded bg-ink-100" />
        <div className="flex items-center justify-between border-t border-ink-100 pt-4">
          <div className="h-6 w-20 animate-pulse rounded bg-ink-100" />
          <div className="h-3.5 w-24 animate-pulse rounded bg-ink-100" />
        </div>
      </div>
    </div>
  )
}
