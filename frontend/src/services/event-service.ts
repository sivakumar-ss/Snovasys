import { api } from '@/services/api'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { EventDetail, EventSummary } from '@/types/event'

export interface EventListParams {
  page?: number
  size?: number
  q?: string
  city?: string
}

export const eventService = {
  async list(params: EventListParams = {}): Promise<PageResponse<EventSummary>> {
    const { data } = await api.get<ApiResponse<PageResponse<EventSummary>>>('/events', {
      params: {
        page: params.page ?? 0,
        size: params.size ?? 9,
        q: params.q?.trim() || undefined,
        city: params.city?.trim() || undefined,
      },
    })
    return data.data
  },

  async create(payload: {
    name: string
    description?: string
    venue: string
    eventDate: string
    capacity: number
  }): Promise<EventDetail> {
    const { data } = await api.post<ApiResponse<EventDetail>>('/events', payload)
    return data.data
  },

  async getById(id: string): Promise<EventDetail> {
    const { data } = await api.get<ApiResponse<EventDetail>>(`/events/${encodeURIComponent(id)}`)
    return data.data
  },
}
