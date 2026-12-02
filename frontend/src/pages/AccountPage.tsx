import { ArrowRight, CalendarDays, LogOut, Mail, ShieldCheck, Ticket, UserRound } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { Avatar } from '@/components/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button, buttonClasses } from '@/components/ui/Button'
import { useAuth } from '@/hooks/use-auth'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { formatMemberSince } from '@/utils/formatters'

export function AccountPage() {
  useDocumentTitle('Your account')
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  if (!user) {
    return null
  }

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <>
      <section className="relative overflow-hidden border-b border-ink-200 bg-ink-950 text-cream-50">
        <div className="absolute inset-0 bg-grid-dark opacity-70" aria-hidden="true" />
        <div className="absolute -right-20 -top-24 size-72 rounded-full bg-flame-500/10 blur-3xl" aria-hidden="true" />
        <div className="shell relative py-12 sm:py-16">
          <p className="eyebrow text-flame-400">Your account</p>
          <h1 className="mt-3 text-balance text-4xl font-extrabold tracking-[-0.055em] sm:text-5xl">
            Good to see you, <em className="font-display font-normal italic text-flame-400">{user.name.split(' ')[0]}.</em>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-cream-200/55">
            Your profile is live and your session is secured. Your holds and bookings are ready when you are.
          </p>
        </div>
      </section>

      <section className="shell py-10 sm:py-14">
        <div className="grid gap-5 lg:grid-cols-[1.35fr_0.65fr]">
          <div className="rounded-3xl border border-ink-200 bg-white p-6 shadow-card sm:p-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <Avatar name={user.name} size="lg" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-2xl font-extrabold tracking-[-0.04em] text-ink-950">
                    {user.name}
                  </h2>
                  <Badge variant="accent">
                    {user.role === 'ADMIN' ? 'Admin' : user.role === 'ORGANIZER' ? 'Organizer' : 'Member'}
                  </Badge>
                </div>
                <p className="mt-1 truncate text-sm text-ink-500">{user.email}</p>
              </div>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-cream-50 p-4">
                <Mail className="size-4 text-flame-600" aria-hidden="true" />
                <p className="mt-3 text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Email</p>
                <p className="mt-1 truncate text-sm font-bold text-ink-950">{user.email}</p>
              </div>
              <div className="rounded-2xl bg-cream-50 p-4">
                <UserRound className="size-4 text-flame-600" aria-hidden="true" />
                <p className="mt-3 text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Name</p>
                <p className="mt-1 text-sm font-bold text-ink-950">
                  {user.name}
                </p>
              </div>
              <div className="rounded-2xl bg-cream-50 p-4">
                <CalendarDays className="size-4 text-flame-600" aria-hidden="true" />
                <p className="mt-3 text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Member since</p>
                <p className="mt-1 text-sm font-bold text-ink-950">{formatMemberSince(user.createdAt)}</p>
              </div>
              <div className="rounded-2xl bg-cream-50 p-4">
                <ShieldCheck className="size-4 text-flame-600" aria-hidden="true" />
                <p className="mt-3 text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Session</p>
                <p className="mt-1 text-sm font-bold text-ink-950">JWT · this tab only</p>
              </div>
            </div>

            <div className="mt-8 flex flex-col gap-2.5 border-t border-ink-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-relaxed text-ink-500">
                Signing out clears this tab&apos;s token and cached profile.
              </p>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                <LogOut aria-hidden="true" />
                Sign out
              </Button>
            </div>
          </div>

          <div className="space-y-5">
            <div className="relative overflow-hidden rounded-3xl bg-flame-500 p-6 text-ink-950 shadow-card">
              <div className="absolute -right-10 -top-10 size-32 rounded-full border-[20px] border-ink-950/10" aria-hidden="true" />
              <Ticket className="size-5" aria-hidden="true" />
              <p className="mt-4 text-[0.625rem] font-extrabold uppercase tracking-[0.14em] text-ink-950/55">
                Reservations
              </p>
              <h2 className="mt-1 text-xl font-extrabold tracking-[-0.035em]">Reserve in seconds.</h2>
              <p className="mt-2 text-xs leading-relaxed text-ink-900/65">
                Create a short-lived hold from any event. Active holds and confirmed bookings appear in your
                dashboard.
              </p>
              <Link
                to="/events"
                className={buttonClasses({
                  variant: 'secondary',
                  size: 'sm',
                  className: 'mt-5 w-full',
                })}
              >
                Browse events
                <ArrowRight aria-hidden="true" />
              </Link>
            </div>

            <div className="rounded-3xl border border-ink-200 bg-white p-6">
              <ShieldCheck className="size-5 text-sage-700" aria-hidden="true" />
              <h2 className="mt-3 text-sm font-extrabold text-ink-950">Security at a glance</h2>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-ink-500">
                <li className="flex gap-2">
                  <span className="mt-1 size-1.5 shrink-0 rounded-full bg-sage-500" aria-hidden="true" />
                  Access token expires after two hours.
                </li>
                <li className="flex gap-2">
                  <span className="mt-1 size-1.5 shrink-0 rounded-full bg-sage-500" aria-hidden="true" />
                  Passwords never leave the API in plain text.
                </li>
                <li className="flex gap-2">
                  <span className="mt-1 size-1.5 shrink-0 rounded-full bg-sage-500" aria-hidden="true" />
                  Protected routes reject missing or invalid tokens.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
