import { ArrowLeft, ShieldCheck, TimerReset } from 'lucide-react'
import { Link, Outlet } from 'react-router-dom'

import { Logo } from '@/components/Logo'

export function AuthLayout() {
  return (
    <div className="min-h-screen bg-cream-50 lg:grid lg:grid-cols-[0.92fr_1.08fr]">
      <aside className="relative hidden overflow-hidden bg-ink-950 p-10 text-cream-50 lg:flex lg:flex-col xl:p-14">
        <div className="absolute inset-0 bg-grid-dark opacity-70" aria-hidden="true" />
        <div
          className="absolute -left-32 top-1/3 size-[32rem] rounded-full bg-flame-500/15 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative">
          <Link to="/" aria-label="SeatLock home">
            <Logo theme="light" />
          </Link>
        </div>

        <div className="relative mt-auto max-w-lg pb-8">
          <p className="eyebrow text-flame-400">One seat, one owner</p>
          <blockquote className="mt-5 text-balance text-[2.75rem] font-extrabold leading-[1.02] tracking-[-0.055em] xl:text-5xl">
            The seat you pick is the seat you{' '}
            <em className="font-display font-normal italic tracking-[-0.02em] text-flame-400">actually</em> get.
          </blockquote>
          <p className="mt-6 max-w-md text-sm leading-relaxed text-cream-200/60">
            SeatLock is building the reservation flow around atomic inventory and short-lived holds. No overselling,
            no phantom seats, no refresh-and-pray.
          </p>

          <div className="mt-10 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-cream-50/10 bg-cream-50/[0.04] p-4">
              <ShieldCheck className="size-4 text-flame-400" aria-hidden="true" />
              <p className="mt-3 text-xs font-bold text-cream-50">JWT-secured accounts</p>
              <p className="mt-1 text-[0.6875rem] leading-relaxed text-cream-200/45">
                Stateless access tokens with hashed passwords.
              </p>
            </div>
            <div className="rounded-2xl border border-cream-50/10 bg-cream-50/[0.04] p-4">
              <TimerReset className="size-4 text-flame-400" aria-hidden="true" />
              <p className="mt-3 text-xs font-bold text-cream-50">Live inventory</p>
              <p className="mt-1 text-[0.6875rem] leading-relaxed text-cream-200/45">
                Availability read from one source of truth.
              </p>
            </div>
          </div>
        </div>

        <div className="relative flex items-center justify-between border-t border-cream-50/10 pt-6 text-[0.6875rem] font-bold uppercase tracking-wider text-cream-200/35">
          <span>SeatLock preview</span>
          <span>Reservations opening soon</span>
        </div>
      </aside>

      <main className="flex min-h-screen flex-col px-5 py-6 sm:px-8 lg:px-12">
        <div className="flex items-center justify-between lg:justify-end">
          <Link to="/" className="lg:hidden" aria-label="SeatLock home">
            <Logo size="sm" />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 transition hover:text-ink-950"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Back to events
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-[27rem] flex-1 flex-col justify-center py-12">
          <Outlet />
        </div>

        <p className="text-center text-[0.6875rem] leading-relaxed text-ink-400">
          Preview build · The reservation engine is not enabled yet.
        </p>
      </main>
    </div>
  )
}
