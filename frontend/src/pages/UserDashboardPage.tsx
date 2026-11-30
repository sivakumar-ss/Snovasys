import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { buttonClasses } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/PageLoader'
import { useBookings } from '@/hooks/use-bookings'
import { useHolds } from '@/hooks/use-holds'
import { useAuth } from '@/hooks/use-auth'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { getInitials } from '@/utils/formatters'

export function UserDashboardPage() {
  useDocumentTitle('Dashboard')
  const { user } = useAuth()
  const holdsQuery = useHolds()
  const bookingsQuery = useBookings()

  if (!user) return <PageLoader label="Loading account" />

  const activeHolds = (holdsQuery.data ?? []).filter((h) => h.status === 'ACTIVE')
  const confirmedBookings = (bookingsQuery.data ?? []).filter((b) => b.status === 'CONFIRMED')

  return (
    <div className="shell py-10">
      <div className="flex items-center gap-4">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-flame-500 text-sm font-extrabold text-ink-950">
          {getInitials(user.name)}
        </span>
        <div>
          <h1 className="text-3xl font-extrabold tracking-[-0.04em] text-ink-950">Welcome back, {user.name.split(' ')[0]}</h1>
          <p className="text-sm text-ink-500">{user.email}</p>
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl border border-ink-200 bg-white p-5 shadow-card">
          <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Active holds</p>
          <p className="mt-2 text-3xl font-extrabold text-ink-950">{activeHolds.length}</p>
        </div>
        <div className="rounded-3xl border border-ink-200 bg-white p-5 shadow-card">
          <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Confirmed bookings</p>
          <p className="mt-2 text-3xl font-extrabold text-ink-950">{confirmedBookings.length}</p>
        </div>
        <div className="rounded-3xl border border-ink-200 bg-white p-5 shadow-card">
          <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Role</p>
          <p className="mt-2 text-3xl font-extrabold text-ink-950">{user.role}</p>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-ink-950">Active holds</h2>
            <Link to="/holds" className="text-xs font-bold text-flame-700">View all</Link>
          </div>
          {activeHolds.length === 0 ? (
            <p className="mt-4 text-sm text-ink-500">No active holds.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {activeHolds.slice(0, 4).map((h) => (
                <Link key={h.holdId} to={`/holds/${h.holdId}`} className="block rounded-2xl border border-ink-200 bg-white p-4 transition hover:border-ink-300">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-extrabold text-ink-950">{h.quantity} seat{h.quantity === 1 ? '' : 's'}</p>
                    <Badge variant="success" dot>ACTIVE</Badge>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-ink-950">Recent bookings</h2>
            <Link to="/bookings" className="text-xs font-bold text-flame-700">View all</Link>
          </div>
          {confirmedBookings.length === 0 ? (
            <p className="mt-4 text-sm text-ink-500">No bookings yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {confirmedBookings.slice(0, 4).map((b) => (
                <Link key={b.id} to={`/bookings/${b.id}`} className="block rounded-2xl border border-ink-200 bg-white p-4 transition hover:border-ink-300">
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-xs font-bold text-ink-500">{b.bookingReference}</p>
                    <Badge variant="success" dot>CONFIRMED</Badge>
                  </div>
                  <p className="mt-1 text-sm font-extrabold text-ink-950">{b.quantity} seat{b.quantity === 1 ? '' : 's'}</p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-8">
        <Link to="/events" className={buttonClasses()}>Browse events</Link>
      </div>
    </div>
  )
}
