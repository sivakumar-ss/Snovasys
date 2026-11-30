import { Logo } from '@/components/Logo'

export function HeroTicket() {
  const bars = [14, 22, 8, 28, 12, 18, 30, 10, 24, 16, 8, 26, 14, 20, 10, 28, 12, 18, 24, 8, 16, 30, 12]

  return (
    <div className="relative mx-auto w-full max-w-[25rem] lg:mr-0" aria-hidden="true">
      <div className="absolute -left-6 top-6 size-40 rounded-full border border-flame-400/20" />
      <div className="absolute -right-8 bottom-12 size-52 rounded-full bg-flame-500/10 blur-2xl" />

      <div className="animate-float-soft relative rotate-[-2.5deg]">
        <div className="ticket-notch overflow-hidden rounded-[1.75rem] bg-cream-50 text-ink-950 shadow-[0_40px_100px_-30px_rgba(0,0,0,0.65)]">
          <div className="flex items-center justify-between bg-flame-500 px-6 py-4">
            <Logo size="sm" accent="inherit" />
            <span className="rounded-full border border-ink-950/20 px-2.5 py-1 text-[0.5625rem] font-extrabold uppercase tracking-[0.16em]">
              Preview pass
            </span>
          </div>

          <div className="px-6 pb-6 pt-7">
            <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.2em] text-ink-400">
              Neon Nights · Aurora Live
            </p>
            <h3 className="mt-2 text-3xl font-extrabold leading-none tracking-[-0.055em]">
              The Fillmore
              <span className="mt-1 block font-display text-[2rem] font-normal italic tracking-[-0.02em] text-flame-600">
                San Francisco
              </span>
            </h3>

            <div className="mt-6 grid grid-cols-3 gap-3 rounded-2xl bg-cream-100/80 p-3.5">
              <div>
                <p className="text-[0.5625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Date</p>
                <p className="mt-1 text-xs font-extrabold">Fri, Dec 12</p>
              </div>
              <div>
                <p className="text-[0.5625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Section</p>
                <p className="mt-1 text-xs font-extrabold">Balcony B</p>
              </div>
              <div>
                <p className="text-[0.5625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Seat</p>
                <p className="mt-1 text-xs font-extrabold text-flame-700">12A</p>
              </div>
            </div>

            <div className="my-6 border-t border-dashed border-ink-300" />

            <div className="flex items-end justify-between gap-5">
              <div>
                <p className="text-[0.5625rem] font-extrabold uppercase tracking-[0.14em] text-ink-400">Entry</p>
                <p className="mt-1 text-sm font-extrabold">7:00 PM · Doors 6:30</p>
              </div>
              <div className="flex h-9 items-end gap-[3px]">
                {bars.map((height, index) => (
                  <span
                    key={`${height}-${index}`}
                    className="w-[3px] rounded-full bg-ink-900"
                    style={{ height }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute -left-5 bottom-16 rotate-[-4deg] rounded-xl border border-cream-50/10 bg-ink-900/95 px-3.5 py-2.5 shadow-xl backdrop-blur sm:-left-10">
        <div className="flex items-center gap-2">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-sage-300 opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-sage-300" />
          </span>
          <span className="text-[0.625rem] font-extrabold text-cream-50">Live inventory</span>
        </div>
      </div>

      <div className="absolute -right-3 top-20 rotate-[4deg] rounded-xl border border-ink-200 bg-cream-50 px-3.5 py-2.5 shadow-xl sm:-right-8">
        <p className="text-[0.5625rem] font-extrabold uppercase tracking-[0.12em] text-ink-400">Fair by design</p>
        <p className="mt-0.5 text-xs font-extrabold text-ink-950">1 seat · 1 owner</p>
      </div>
    </div>
  )
}
