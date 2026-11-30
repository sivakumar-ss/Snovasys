import { Search, X } from 'lucide-react'

import { Select } from '@/components/ui/Select'

export const CITIES = [
  'Austin',
  'Chicago',
  'Los Angeles',
  'New York',
  'San Francisco',
] as const

interface SearchFiltersProps {
  search: string
  city: string
  onSearchChange: (value: string) => void
  onCityChange: (value: string) => void
  onClear: () => void
}

export function SearchFilters({ search, city, onSearchChange, onCityChange, onClear }: SearchFiltersProps) {
  const hasFilters = search.trim().length > 0 || city.length > 0

  return (
    <div className="rounded-2xl border border-ink-200/90 bg-white p-2 shadow-card">
      <div className="flex flex-col gap-2 md:flex-row">
        <label className="relative flex h-11 flex-1 items-center">
          <span className="sr-only">Search events</span>
          <Search className="pointer-events-none absolute left-3.5 size-4 text-ink-400" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search events, venues, cities…"
            className="h-full w-full rounded-xl bg-transparent pl-10 pr-4 text-sm font-medium text-ink-950 outline-none placeholder:font-normal placeholder:text-ink-400"
          />
        </label>

        <div className="hidden w-px shrink-0 bg-ink-100 md:block" aria-hidden="true" />

        <div className="flex gap-2">
          <Select
            aria-label="Filter by city"
            value={city}
            onChange={(event) => onCityChange(event.target.value)}
            containerClassName="flex-1 md:w-44 md:flex-none"
            className="h-11 border-transparent bg-cream-50 hover:border-ink-200 md:bg-transparent md:hover:bg-cream-50"
          >
            <option value="">All cities</option>
            {CITIES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>

          {hasFilters ? (
            <button
              type="button"
              onClick={onClear}
              className="flex h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-ink-500 transition hover:bg-ink-100 hover:text-ink-900"
            >
              <X className="size-3.5" aria-hidden="true" />
              Clear
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
