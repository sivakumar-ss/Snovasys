import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Logo } from '@/components/Logo'

function getApiOrigin(): string | null {
  const baseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1'
  try {
    return new URL(baseUrl).origin
  } catch {
    return null
  }
}

const apiOrigin = getApiOrigin()

const CURRENT_YEAR = new Date().getFullYear()

const linkClass = 'text-sm text-cream-200/75 transition hover:text-cream-50'

export function SiteFooter() {
  return (
    <footer className="bg-ink-950 text-cream-50">
      <div className="shell py-14 sm:py-16">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="max-w-xs">
            <Link to="/" aria-label="SeatLock home">
              <Logo theme="light" />
            </Link>
            <p className="mt-4 text-sm leading-relaxed text-cream-200/65">
              Smart event discovery with live inventory, built for the moment everyone clicks at once.
            </p>
            <div className="mt-6 flex flex-wrap gap-1.5">
              {['Java 21', 'Spring Boot', 'React', 'PostgreSQL'].map((tech) => (
                <span
                  key={tech}
                  className="rounded-full border border-cream-50/10 bg-cream-50/5 px-2.5 py-1 text-[0.625rem] font-bold uppercase tracking-wider text-cream-200/60"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[0.6875rem] font-extrabold uppercase tracking-[0.16em] text-cream-200/40">Discover</p>
            <ul className="mt-4 space-y-2.5">
              <li>
                <Link to="/events" className={linkClass}>
                  Browse events
                </Link>
              </li>
              <li>
                <Link to="/#how-it-works" className={linkClass}>
                  How it works
                </Link>
              </li>
              <li>
                <Link to="/#under-the-hood" className={linkClass}>
                  Under the hood
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-[0.6875rem] font-extrabold uppercase tracking-[0.16em] text-cream-200/40">Account</p>
            <ul className="mt-4 space-y-2.5">
              <li>
                <Link to="/login" className={linkClass}>
                  Sign in
                </Link>
              </li>
              <li>
                <Link to="/register" className={linkClass}>
                  Create account
                </Link>
              </li>
              <li>
                <Link to="/account" className={linkClass}>
                  Your profile
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-[0.6875rem] font-extrabold uppercase tracking-[0.16em] text-cream-200/40">Developers</p>
            <ul className="mt-4 space-y-2.5">
              {apiOrigin ? (
                <>
                  <li>
                    <a
                      href={`${apiOrigin}/swagger-ui.html`}
                      target="_blank"
                      rel="noreferrer"
                      className={`${linkClass} inline-flex items-center gap-1`}
                    >
                      API reference
                      <ArrowUpRight className="size-3" aria-hidden="true" />
                    </a>
                  </li>
                  <li>
                    <a
                      href={`${apiOrigin}/actuator/health`}
                      target="_blank"
                      rel="noreferrer"
                      className={`${linkClass} inline-flex items-center gap-1`}
                    >
                      Service health
                      <ArrowUpRight className="size-3" aria-hidden="true" />
                    </a>
                  </li>
                </>
              ) : null}
              <li>
                <span className="text-sm text-cream-200/50">Reservation engine: in progress</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-cream-50/10 pt-6 text-xs text-cream-200/40 sm:flex-row sm:items-center sm:justify-between">
          <p>© {CURRENT_YEAR} SeatLock. Built for the hackathon, designed for the rush.</p>
          <p>Preview release · Booking flow intentionally not enabled</p>
        </div>
      </div>
    </footer>
  )
}
