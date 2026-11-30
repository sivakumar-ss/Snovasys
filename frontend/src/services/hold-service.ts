import { api } from '@/services/api'
import type { ApiResponse } from '@/types/api'
import type { Hold } from '@/types/hold'

export const holdService = {
  async create(eventId: string, quantity: number): Promise<Hold> {
    const { data } = await api.post<ApiResponse<Hold>>(`/events/${encodeURIComponent(eventId)}/holds`, { quantity })
    return data.data
  },

  async list(): Promise<Hold[]> {
    const { data } = await api.get<ApiResponse<Hold[]>>('/holds')
    return data.data
  },

  async get(holdId: string): Promise<Hold> {
    const { data } = await api.get<ApiResponse<Hold>>(`/holds/${encodeURIComponent(holdId)}`)
    return data.data
  },

  async cancel(holdId: string): Promise<Hold> {
    const { data } = await api.post<ApiResponse<Hold>>(`/holds/${encodeURIComponent(holdId)}/cancel`)
    return data.data
  },
}
