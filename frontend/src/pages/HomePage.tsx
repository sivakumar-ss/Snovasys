import {
  ArrowRight,
  CalendarDays,
  Compass,
  Database,
  LockKeyhole,
  ShieldCheck,
  TicketCheck,
  TimerReset,
  UserRoundCheck,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { EventCard, EventCardSkeleton } from '@/components/EventCard'
import { HeroTicket } from '@/components/HeroTicket'
import { SectionHeading } from '@/components/SectionHeading'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button, buttonClasses } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { useAuth } from '@/hooks/use-auth'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { useEvents } from '@/hooks/use-events'
import { getErrorMessage } from '@/utils/api-error'

const steps = [
  {
    number: '01',
    icon: Compass,
    title: 'Find the room',
    description: 'Browse a tight edit of upcoming events, filter by city, and see live seat counts before you commit.',
  },
  {
    number: '02',
    icon: UserRoundCheck,
    title: 'Claim your account',
    description: 'Create a profile secured by a JWT session. Your details stay yours; the token lives only for this tab.',
  },
  {
    number: '03',
    icon: TicketCheck,
    title: 'Reserve without the race',
    description:
      'The concurrency-safe hold flow is the next milestone. Today you are exploring the same live inventory model it will use.',
    upcoming: true,
  },
]

export function HomePage() {
  useDocumentTitle()
  const { isAuthenticated } = useAuth()
  const events = useEvents({ page: 0, size: 3 })
  const eventCount = events.data?.totalElements

  return (
    <>
      <section className="relative overflow-hidden bg-ink-950 text-cream-50">
        <div className="absolute inset-0 bg-grid-dark opacity-80" aria-hidden="true" />
        <div
          className="absolute -right-40 -top-40 size-[38rem] rounded-full border border-flame-400/10 bg-flame-500/[0.06] blur-2xl"
          aria-hidden="true"
        />
        <div
          className="absolute bottom-0 left-1/4 h-px w-1/2 bg-gradient-to-r from-transparent via-flame-500/60 to-transparent"
          aria-hidden="true"
        />

        <div className="shell relative grid items-center gap-14 py-16 sm:py-20 lg:grid-cols-[1.08fr_0.92fr] lg:gap-16 lg:py-24">
          <div>
            <div className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-cream-50/15 bg-cream-50/[0.04] py-1.5 pl-2 pr-3.5">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-flame-400 opacity-70" />
                <span className="relative inline-flex size-2 rounded-full bg-flame-400" />
              </span>
              <span className="text-[0.625rem] font-extrabold uppercase tracking-[0.16em] text-cream-200/80">
                Hackathon preview · reservations opening soon
              </span>
            </div>

            <h1 className="animate-fade-up-1 mt-7 text-balance text-[3.4rem] font-extrabold leading-[0.94] tracking-[-0.065em] sm:text-6xl lg:text-[4.3rem]">
              Great seats.
              <span className="mt-2 block">
                <em className="font-display font-normal italic tracking-[-0.03em] text-flame-400">Zero</em> double
                bookings.
              </span>
            </h1>

            <p className="animate-fade-up-2 mt-6 max-w-xl text-pretty text-[0.9375rem] leading-relaxed text-cream-200/65 sm:text-base">
              Discover standout nights across the city, watch availability move in real time, and get in before the
              room fills. SeatLock is built for the moment everyone clicks at once.
            </p>

            <div className="animate-fade-up-3 mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/events" className={buttonClasses({ size: 'lg' })}>
                Explore events
                <ArrowRight aria-hidden="true" />
              </Link>
              <Link
                to="/#how-it-works"
                className={buttonClasses({
                  variant: 'outline',
                  size: 'lg',
                  className: 'border-cream-50/20 text-cream-50 hover:border-cream-50/50 hover:bg-cream-50/5',
                })}
              >
                How it works
              </Link>
            </div>

            <div className="animate-fade-up-3 mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-cream-200/45">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="size-3.5 text-sage-300" aria-hidden="true" />
                JWT-secured accounts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="size-3.5 text-sage-300" aria-hidden="true" />
                Live seat counts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-3.5 text-sage-300" aria-hidden="true" />
                Free to browse
              </span>
            </div>
          </div>

          <div className="lg:pl-4">
            <HeroTicket />
          </div>
        </div>

        <div className="relative border-t border-cream-50/10">
          <div className="shell grid divide-y divide-cream-50/10 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {[
              { value: eventCount ? String(eventCount).padStart(2, '0') : '06', label: 'Events in the preview' },
              { value: '15', label: 'Ticket categories' },
              { value: '100%', label: 'Inventory from one source' },
            ].map((stat) => (
              <div key={stat.label} className="flex items-baseline gap-3 py-5 sm:justify-center sm:py-6">
                <span className="text-2xl font-extrabold tracking-[-0.04em] text-cream-50">{stat.value}</span>
                <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-cream-200/40">
                  {stat.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="shell py-16 sm:py-20" aria-labelledby="happening-soon">
        <SectionHeading
          eyebrow="On the calendar"
          title={<span id="happening-soon">Happening soon</span>}
          description="A hand-picked run of live shows, good food, and rooms worth leaving the house for."
          action={
            <Link to="/events" className={buttonClasses({ variant: 'outline', size: 'sm' })}>
              View all events
              <ArrowRight aria-hidden="true" />
            </Link>
          }
        />

        <div className="mt-8">
          {events.isError ? (
            <Alert variant="error" title="The event feed is taking a breather">
              <p>{getErrorMessage(events.error)}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => events.refetch()}>
                Try again
              </Button>
            </Alert>
          ) : events.isLoading ? (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <EventCardSkeleton key={item} />
              ))}
            </div>
          ) : events.data && events.data.content.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {events.data.content.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={CalendarDays}
              title="No events on the board yet"
              description="The demo catalog is empty. Check back after the next migration runs."
            />
          )}
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-ink-200/80 pt-6">
          <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.16em] text-ink-400">Now serving</p>
          {['San Francisco', 'New York', 'Los Angeles', 'Chicago', 'Austin'].map((city) => (
            <span key={city} className="inline-flex items-center gap-2 text-xs font-bold text-ink-600">
              <span className="size-1 rounded-full bg-flame-500" aria-hidden="true" />
              {city}
            </span>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="border-y border-ink-200/80 bg-cream-100/60">
        <div className="shell py-16 sm:py-20">
          <SectionHeading
            eyebrow="The experience"
            title={
              <>
                From curious to confirmed,
                <br className="hidden sm:block" /> without the refresh-and-pray.
              </>
            }
            description="A deliberately simple path today. The reservation engine slots into step three without changing how browsing works."
          />

          <div className="mt-10 grid gap-4 lg:grid-cols-3">
            {steps.map((step) => (
              <div
                key={step.number}
                className="relative flex flex-col rounded-3xl border border-ink-200/80 bg-white p-6 shadow-card"
              >
                <div className="flex items-center justify-between">
                  <span className="flex size-11 items-center justify-center rounded-2xl bg-cream-100 text-ink-700">
                    <step.icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-extrabold tracking-[0.14em] text-ink-300">{step.number}</span>
                </div>
                <h3 className="mt-6 text-lg font-extrabold tracking-tight text-ink-950">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-500">{step.description}</p>
                {step.upcoming ? (
                  <Badge variant="accent" dot className="mt-5 w-fit">
                    Next milestone
                  </Badge>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="under-the-hood" className="relative overflow-hidden bg-ink-950 text-cream-50">
        <div className="absolute inset-0 bg-grid-dark opacity-60" aria-hidden="true" />
        <div
          className="absolute -left-28 top-10 size-80 rounded-full bg-flame-500/10 blur-3xl"
          aria-hidden="true"
        />

        <div className="shell relative py-16 sm:py-20">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
            <div className="lg:sticky lg:top-28">
              <p className="eyebrow text-flame-400">Under the hood</p>
              <h2 className="mt-3 text-balance text-3xl font-extrabold tracking-[-0.045em] sm:text-4xl">
                Built for the moment the room goes{' '}
                <em className="font-display font-normal italic text-flame-400">quiet.</em>
              </h2>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-cream-200/55">
                SeatLock keeps inventory in one place, keeps the counters honest, and leaves room for a reservation
                flow that can survive a sold-out drop.
              </p>
              <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-cream-50/10 bg-cream-50/5 px-3 py-1.5 text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-cream-200/55">
                <LockKeyhole className="size-3 text-sage-300" aria-hidden="true" />
                Reservation flow intentionally not enabled
              </div>
            </div>

            <div className="grid gap-3">
              {[
                {
                  icon: Database,
                  title: 'One source of truth',
                  description:
                    'Availability is derived from ticket_inventory rows, not a cached number on a marketing page.',
                  status: 'Live now',
                  variant: 'success' as const,
                },
                {
                  icon: LockKeyhole,
                  title: 'No overselling, by design',
                  description:
                    'Capacity checks live in the database. Versioned inventory rows are ready for atomic hold updates.',
                  status: 'Schema ready',
                  variant: 'outline' as const,
                },
                {
                  icon: TimerReset,
                  title: 'Holds that expire cleanly',
                  description:
                    'Short-lived reservations and automatic release are the next milestone. The data model is already prepared.',
                  status: 'Coming next',
                  variant: 'accent' as const,
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="flex gap-4 rounded-2xl border border-cream-50/10 bg-cream-50/[0.035] p-5 sm:p-6"
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-cream-50/[0.07] text-flame-400">
                    <item.icon className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-sm font-extrabold text-cream-50">{item.title}</h3>
                      <Badge
                        variant={item.variant}
                        className={item.variant === 'outline' ? 'border-cream-50/15 text-cream-200/60' : ''}
                      >
                        {item.status}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-cream-200/50">{item.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="shell py-16 sm:py-20">
        <div className="relative overflow-hidden rounded-[2.25rem] bg-flame-500 px-6 py-12 text-ink-950 sm:px-12 sm:py-14">
          <div className="absolute -right-20 -top-24 size-72 rounded-full border-[40px] border-ink-950/10" aria-hidden="true" />
          <div className="absolute -bottom-28 left-1/3 size-64 rounded-full bg-cream-50/20 blur-2xl" aria-hidden="true" />

          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="eyebrow text-ink-950/60">The next drop is yours</p>
              <h2 className="mt-3 text-balance text-3xl font-extrabold tracking-[-0.05em] sm:text-4xl">
                When the doors open, be first in line.
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-ink-900/70">
                Create an account now and explore the live catalog. Reservations are coming in the next milestone,
                built on the same concurrency-safe inventory you can see today.
              </p>
            </div>
            <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row">
              <Link
                to={isAuthenticated ? '/account' : '/register'}
                className={buttonClasses({ variant: 'secondary', size: 'lg' })}
              >
                {isAuthenticated ? 'View your account' : 'Create free account'}
                <ArrowRight aria-hidden="true" />
              </Link>
              <Link
                to="/events"
                className={buttonClasses({
                  variant: 'outline',
                  size: 'lg',
                  className: 'border-ink-950/25 text-ink-950 hover:border-ink-950 hover:bg-ink-950/5',
                })}
              >
                Browse events
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
