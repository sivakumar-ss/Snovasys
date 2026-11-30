import { useEffect } from 'react'

const BASE_TITLE = 'SeatLock — Great seats. Zero double bookings.'

export function useDocumentTitle(title?: string): void {
  useEffect(() => {
    document.title = title ? `${title} · SeatLock` : BASE_TITLE
    return () => {
      document.title = BASE_TITLE
    }
  }, [title])
}
