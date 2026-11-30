import { LogOut, Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'

import { Avatar } from '@/components/Avatar'
import { Logo } from '@/components/Logo'
import { buttonClasses } from '@/components/ui/Button'
import { useAuth } from '@/hooks/use-auth'
import { cn } from '@/utils/cn'

const navLinks = [
  { label: 'Browse events', to: '/events' },
  { label: 'How it works', to: '/#how-it-works' },
]

export function SiteHeader() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { user, status, isAuthenticated, logout } = useAuth()
  const { pathname, hash } = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    setMobileOpen(false)
  }, [pathname, hash])

  useEffect(() => {
    if (!mobileOpen) return
    const original = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = original
    }
  }, [mobileOpen])

  const handleLogout = () => {
    logout()
    setMobileOpen(false)
    navigate('/')
  }

  return (
    <header className="sticky top-0 z-40 border-b border-ink-200/70 bg-cream-50/90 backdrop-blur-xl">
      <div className="shell flex h-[4.5rem] items-center justify-between gap-6">
        <Link to="/" aria-label="SeatLock home" className="flex items-center">
          <Logo />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {navLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className={cn(
                'rounded-lg px-3.5 py-2 text-sm font-bold transition',
                pathname === '/events' && link.to === '/events'
                  ? 'bg-ink-100/80 text-ink-950'
                  : 'text-ink-600 hover:bg-ink-100/60 hover:text-ink-950',
              )}
            >
              {link.label}
            </Link>
          ))}
          {user && (user.role === 'ORGANIZER' || user.role === 'ADMIN') ? (
            <Link
              to="/events/new"
              className={cn(
                'rounded-lg px-3.5 py-2 text-sm font-bold transition',
                pathname === '/events/new'
                  ? 'bg-ink-100/80 text-ink-950'
                  : 'text-ink-600 hover:bg-ink-100/60 hover:text-ink-950',
              )}
            >
              Create event
            </Link>
          ) : null}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {status === 'loading' ? (
            <span className="size-9 animate-pulse rounded-full bg-ink-100" aria-label="Loading account" />
          ) : isAuthenticated && user ? (
            <>
              <Link
                to="/account"
                className="flex items-center gap-2.5 rounded-full border border-ink-200 bg-white/70 py-1 pl-1 pr-3.5 transition hover:border-ink-300 hover:bg-white"
              >
                <Avatar name={user.name} size="sm" />
                <span className="max-w-28 truncate text-xs font-extrabold text-ink-900">{user.name.split(' ')[0]}</span>
              </Link>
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
          ) : (
            <>
              <NavLink to="/login" className={buttonClasses({ variant: 'ghost', size: 'sm' })}>
                Sign in
              </NavLink>
              <NavLink to="/register" className={buttonClasses({ size: 'sm' })}>
                Get started
              </NavLink>
            </>
          )}
        </div>

        <button
          type="button"
          className="flex size-10 items-center justify-center rounded-xl border border-ink-200 bg-white/70 text-ink-900 md:hidden"
          aria-expanded={mobileOpen}
          aria-controls="mobile-navigation"
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          onClick={() => setMobileOpen((open) => !open)}
        >
          {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      {mobileOpen ? (
        <div id="mobile-navigation" className="border-t border-ink-200 bg-cream-50 md:hidden">
          <nav aria-label="Mobile" className="shell flex flex-col gap-1 py-5">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="rounded-xl px-3 py-3 text-base font-bold text-ink-800 transition hover:bg-ink-100"
              >
                {link.label}
              </Link>
            ))}

            <div className="my-4 h-px bg-ink-200" />

            {isAuthenticated && user ? (
              <>
                <Link
                  to="/account"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-ink-100"
                >
                  <Avatar name={user.name} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-extrabold text-ink-950">
                      {user.name}
                    </span>
                    <span className="block truncate text-xs text-ink-500">{user.email}</span>
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-1 flex items-center gap-2 rounded-xl px-3 py-3 text-left text-sm font-bold text-ink-600 transition hover:bg-ink-100 hover:text-ink-950"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  Sign out
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link to="/login" className={buttonClasses({ variant: 'outline' })}>
                  Sign in
                </Link>
                <Link to="/register" className={buttonClasses()}>
                  Get started
                </Link>
              </div>
            )}
          </nav>
        </div>
      ) : null}
    </header>
  )
}
