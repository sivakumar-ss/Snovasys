import { LogOut } from 'lucide-react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'

import { Avatar } from '@/components/Avatar'
import { Logo } from '@/components/Logo'
import { useAuth } from '@/hooks/use-auth'

const nav = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Browse events', to: '/events' },
  { label: 'My holds', to: '/holds' },
  { label: 'My bookings', to: '/bookings' },
  { label: 'Account', to: '/account' },
]

export function UserLayout() {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const isActive = (to: string) => pathname === to || pathname.startsWith(to + '/')

  return (
    <div className="flex min-h-screen flex-col bg-cream-50">
      <header className="sticky top-0 z-40 border-b border-ink-200 bg-white/90 backdrop-blur-xl">
        <div className="shell flex h-[4.5rem] items-center justify-between gap-6">
          <Link to="/" aria-label="SeatLock home" className="flex items-center">
            <Logo size="sm" />
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {nav.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`rounded-lg px-3.5 py-2 text-sm font-bold transition ${
                  isActive(item.to)
                    ? 'bg-flame-50 text-flame-700'
                    : 'text-ink-600 hover:bg-ink-50 hover:text-ink-950'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            {user ? (
              <>
                <div className="hidden items-center gap-2.5 sm:flex">
                  <Avatar name={user.name} size="sm" />
                  <span className="max-w-28 truncate text-xs font-extrabold text-ink-900">{user.name.split(' ')[0]}</span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex size-9 items-center justify-center rounded-full text-ink-500 transition hover:bg-ink-100 hover:text-ink-950"
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                </button>
              </>
            ) : null}
          </div>
        </div>

        {/* Mobile nav */}
        <div className="border-t border-ink-200 bg-white md:hidden">
          <nav aria-label="Mobile" className="shell flex gap-1 overflow-x-auto py-2 hide-scrollbar">
            {nav.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  isActive(item.to)
                    ? 'bg-flame-50 text-flame-700'
                    : 'text-ink-600 hover:bg-ink-50'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main className="flex-1 px-5 py-8 sm:px-8">
        <div className="shell">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
