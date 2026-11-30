import { api } from '@/services/api'
import type { ApiResponse } from '@/types/api'
import type { Booking } from '@/types/booking'

export const bookingService = {
  async confirm(holdId: string, idempotencyKey: string): Promise<Booking> {
    const { data } = await api.post<ApiResponse<Booking>>(`/holds/${encodeURIComponent(holdId)}/confirm`, undefined, {
      headers: { 'Idempotency-Key': idempotencyKey },
    })
    return data.data
  },

  async get(bookingId: string): Promise<Booking> {
    const { data } = await api.get<ApiResponse<Booking>>(`/bookings/${encodeURIComponent(bookingId)}`)
    return data.data
  },

  async list(): Promise<Booking[]> {
    const { data } = await api.get<ApiResponse<Booking[]>>('/bookings')
    return data.data
  },

  async cancel(bookingId: string): Promise<Booking> {
    const { data } = await api.post<ApiResponse<Booking>>(`/bookings/${encodeURIComponent(bookingId)}/cancel`)
    return data.data
  },
}
