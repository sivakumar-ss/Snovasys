import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { buttonClasses } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/PageLoader'
import { useAuth } from '@/hooks/use-auth'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { useEvents } from '@/hooks/use-events'
import { getErrorMessage } from '@/utils/api-error'

export function AdminDashboardPage() {
  useDocumentTitle('Admin dashboard')
  const { user } = useAuth()
  const eventsQuery = useEvents({ page: 0, size: 50 })

  if (!user) return <PageLoader label="Loading" />

  const totalCapacity = (eventsQuery.data?.content ?? []).reduce((s, e) => s + e.capacity, 0)
  const totalAvailable = (eventsQuery.data?.content ?? []).reduce((s, e) => s + e.availableQuantity, 0)

  return (
    <div className="px-2 py-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-[-0.04em] text-ink-950">Admin dashboard</h1>
          <p className="mt-2 text-sm text-ink-500">Platform overview and management.</p>
        </div>
        <Link to="/admin/reconciliation" className={buttonClasses({ variant: 'outline' })}>Reconciliation audit</Link>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-4">
        <div className="rounded-3xl border border-ink-200 bg-white p-5 shadow-card">
          <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Events</p>
          <p className="mt-2 text-3xl font-extrabold text-ink-950">{eventsQuery.data?.totalElements ?? 0}</p>
        </div>
        <div className="rounded-3xl border border-ink-200 bg-white p-5 shadow-card">
          <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Total capacity</p>
          <p className="mt-2 text-3xl font-extrabold text-ink-950">{totalCapacity.toLocaleString()}</p>
        </div>
        <div className="rounded-3xl border border-ink-200 bg-white p-5 shadow-card">
          <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Available seats</p>
          <p className="mt-2 text-3xl font-extrabold text-ink-950">{totalAvailable.toLocaleString()}</p>
        </div>
        <div className="rounded-3xl border border-ink-200 bg-white p-5 shadow-card">
          <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Role</p>
          <p className="mt-2 text-3xl font-extrabold text-ink-950">{user.role}</p>
        </div>
      </div>

      {eventsQuery.isError ? (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-900">
          {getErrorMessage(eventsQuery.error)}
        </div>
      ) : null}

      <div className="mt-8 overflow-hidden rounded-3xl border border-ink-200 bg-white shadow-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-ink-100 bg-cream-50/60 text-[0.6875rem] font-extrabold uppercase tracking-wider text-ink-500">
            <tr>
              <th className="px-5 py-3">Event</th>
              <th className="px-5 py-3">Capacity</th>
              <th className="px-5 py-3">Available</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {(eventsQuery.data?.content ?? []).map((event) => (
              <tr key={event.id}>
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
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
