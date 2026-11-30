import { CalendarDays, ChevronLeft, ChevronRight, SearchX } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { EventCard, EventCardSkeleton } from '@/components/EventCard'
import { SearchFilters } from '@/components/SearchFilters'
import { Alert } from '@/components/ui/Alert'
import { Button, buttonClasses } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { useDebounce } from '@/hooks/use-debounce'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { useEvents } from '@/hooks/use-events'
import { cn } from '@/utils/cn'
import { getErrorMessage } from '@/utils/api-error'

const PAGE_SIZE = 9

export function EventsPage() {
  useDocumentTitle('Events')
  const [searchParams, setSearchParams] = useSearchParams()
  const query = searchParams.get('q') ?? ''
  const city = searchParams.get('city') ?? ''
  const rawPage = Number(searchParams.get('page') ?? '0')
  const page = Number.isInteger(rawPage) && rawPage >= 0 ? rawPage : 0

  const [searchInput, setSearchInput] = useState(query)
  const debouncedSearch = useDebounce(searchInput, 350)

  useEffect(() => {
    const trimmed = debouncedSearch.trim()
    if (trimmed === query) return

    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (trimmed) next.set('q', trimmed)
        else next.delete('q')
        next.delete('page')
        return next
      },
      { replace: true },
    )
  }, [debouncedSearch, query, setSearchParams])

  useEffect(() => {
    const handlePopState = () => {
      setSearchInput(new URLSearchParams(window.location.search).get('q') ?? '')
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const events = useEvents({ page, size: PAGE_SIZE, q: query, city })

  const changeCity = (value: string) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (value) next.set('city', value)
      else next.delete('city')
      next.delete('page')
      return next
    })
  }

  const changePage = (nextPage: number) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (nextPage > 0) next.set('page', String(nextPage))
      else next.delete('page')
      return next
    })
  }

  const clearFilters = () => {
    setSearchInput('')
    setSearchParams(new URLSearchParams(), { replace: true })
  }

  const total = events.data?.totalElements ?? 0
  const start = events.data && total > 0 ? events.data.page * events.data.size + 1 : 0
  const end = events.data ? Math.min((events.data.page + 1) * events.data.size, total) : 0
  const hasFilters = query.length > 0 || city.length > 0

  return (
    <>
      <section className="relative overflow-hidden border-b border-ink-200/80 bg-cream-100/50">
        <div className="absolute inset-y-0 right-0 hidden w-1/3 bg-dots-cream opacity-40 lg:block" aria-hidden="true" />
        <div className="shell relative py-12 sm:py-16">
          <p className="eyebrow text-flame-600">What&apos;s on</p>
          <div className="mt-3 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h1 className="text-balance text-4xl font-extrabold tracking-[-0.055em] text-ink-950 sm:text-5xl lg:text-6xl">
                Find your next <em className="font-display font-normal italic text-flame-600">night</em> out.
              </h1>
              <p className="mt-4 max-w-xl text-pretty text-sm leading-relaxed text-ink-500 sm:text-base">
                Live inventory from the SeatLock catalog. Filter by city or search for a room, then look inside before
                reservations open.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2 rounded-full border border-ink-200 bg-white px-3.5 py-2 text-xs font-bold text-ink-600 shadow-sm">
              <span className="size-1.5 rounded-full bg-sage-500" aria-hidden="true" />
              Upcoming only · live availability
            </div>
          </div>

          <div className="mt-8 max-w-4xl">
            <SearchFilters
              search={searchInput}
              city={city}
              onSearchChange={setSearchInput}
              onCityChange={changeCity}
              onClear={clearFilters}
            />
          </div>
        </div>
      </section>

      <section className="shell py-12 sm:py-16" aria-labelledby="event-results">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="event-results" className="text-lg font-extrabold tracking-tight text-ink-950">
              {hasFilters ? 'Matching events' : 'All upcoming events'}
            </h2>
            <p className="mt-0.5 text-xs font-semibold text-ink-500" aria-live="polite">
              {events.isLoading
                ? 'Loading the event board…'
                : total === 0
                  ? 'No events match those filters.'
                  : `Showing ${start}–${end} of ${total} event${total === 1 ? '' : 's'}`}
              {events.isFetching && !events.isLoading ? ' · updating' : ''}
            </p>
          </div>
          {hasFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-bold text-flame-700 transition hover:text-flame-600"
            >
              Reset filters
            </button>
          ) : null}
        </div>

        {events.isError ? (
          <Alert variant="error" title="We couldn't load the event board" className="mt-6">
            <p>{getErrorMessage(events.error)}</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => events.refetch()}>
              Try again
            </Button>
          </Alert>
        ) : events.isLoading ? (
          <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <EventCardSkeleton key={index} />
            ))}
          </div>
        ) : events.data && events.data.content.length > 0 ? (
          <div
            className={cn(
              'mt-6 grid gap-5 transition-opacity md:grid-cols-2 lg:grid-cols-3',
              events.isFetching && 'opacity-60',
            )}
          >
            {events.data.content.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={SearchX}
            title="No events match those filters"
            description="Try a broader search or clear the city filter. The whole board is only a click away."
            action={
              <Button onClick={clearFilters} variant="secondary">
                Show all events
              </Button>
            }
            className="mt-6"
          />
        )}

        {events.data && events.data.totalPages > 1 ? (
          <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-ink-200 pt-6 sm:flex-row">
            <p className="text-xs font-semibold text-ink-500">
              Page {events.data.page + 1} of {events.data.totalPages}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => changePage(events.data!.page - 1)}
                disabled={events.data.first || events.isFetching}
              >
                <ChevronLeft aria-hidden="true" />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => changePage(events.data!.page + 1)}
                disabled={events.data.last || events.isFetching}
              >
                Next
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          </div>
        ) : null}

        {total === 0 && !events.isLoading && !events.isError && !hasFilters ? (
          <div className="mt-8 flex justify-center">
            <span className="inline-flex items-center gap-2 rounded-full bg-cream-100 px-4 py-2 text-xs font-bold text-ink-500">
              <CalendarDays className="size-3.5" aria-hidden="true" />
              The catalog is empty right now
            </span>
          </div>
        ) : null}

        <div className="mt-14 flex flex-col items-start justify-between gap-4 rounded-3xl border border-ink-200 bg-white p-6 shadow-card sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-extrabold text-ink-950">Looking for something you can&apos;t find?</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-500">
              This demo catalog is seeded by Flyway. New events will appear here as soon as they are published.
            </p>
          </div>
          <Link to="/#how-it-works" className={buttonClasses({ variant: 'outline', size: 'sm' })}>
            How SeatLock works
          </Link>
        </div>
      </section>
    </>
  )
}
