import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { buttonClasses } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageLoader } from '@/components/ui/PageLoader'
import { useAuth } from '@/hooks/use-auth'
import { useEvents } from '@/hooks/use-events'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { getErrorMessage } from '@/utils/api-error'

export function OrganizerDashboardPage() {
  useDocumentTitle('Organizer dashboard')
  const { user } = useAuth()
  const eventsQuery = useEvents({ page: 0, size: 50 })

  if (!user) return <PageLoader label="Loading" />

  const myEvents = (eventsQuery.data?.content ?? []).filter((e) => e.createdBy === user.id || user.role === 'ADMIN')

  return (
    <div className="shell py-10">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-[-0.04em] text-ink-950">Organizer dashboard</h1>
          <p className="mt-2 text-sm text-ink-500">Manage your events and track availability.</p>
        </div>
        <Link to="/events/new" className={buttonClasses()}>Create event</Link>
      </div>

      {eventsQuery.isError ? (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-900">
          {getErrorMessage(eventsQuery.error)}
        </div>
      ) : null}

      {eventsQuery.isLoading ? (
        <PageLoader label="Loading events" />
      ) : myEvents.length === 0 ? (
        <EmptyState
          title="No events yet"
          description="Create your first event to get started."
          action={<Link to="/events/new" className={buttonClasses()}>Create event</Link>}
          className="mt-8"
        />
      ) : (
        <div className="mt-8 overflow-hidden rounded-3xl border border-ink-200 bg-white shadow-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-ink-100 bg-cream-50/60 text-[0.6875rem] font-extrabold uppercase tracking-wider text-ink-500">
              <tr>
                <th className="px-5 py-3">Event</th>
                <th className="px-5 py-3">Capacity</th>
                <th className="px-5 py-3">Available</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {myEvents.map((event) => (
                <tr key={event.id} className="transition hover:bg-cream-50/40">
                  <td className="px-5 py-4">
                    <p className="font-extrabold text-ink-950">{event.name}</p>
                    <p className="text-xs text-ink-500">{event.venue}</p>
                  </td>
                  <td className="px-5 py-4 font-bold text-ink-700">{event.capacity.toLocaleString()}</td>
                  <td className="px-5 py-4 font-bold text-ink-700">{event.availableQuantity.toLocaleString()}</td>
                  <td className="px-5 py-4">
                    <Badge variant={event.bookingStatus === 'SOLD_OUT' ? 'muted' : 'success'} dot>
                      {event.bookingStatus}
                    </Badge>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Link to={`/events/${event.id}`} className="text-xs font-bold text-flame-700">View</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
