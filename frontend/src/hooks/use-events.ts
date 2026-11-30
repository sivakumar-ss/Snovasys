import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { eventService, type EventListParams } from '@/services/event-service'

export const eventKeys = {
  all: ['events'] as const,
  list: (params: EventListParams) => ['events', 'list', params] as const,
  detail: (id: string) => ['events', 'detail', id] as const,
}

export function useEvents(params: EventListParams) {
  return useQuery({
    queryKey: eventKeys.list(params),
    queryFn: () => eventService.list(params),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  })
}

export function useEvent(id: string | undefined) {
  return useQuery({
    queryKey: eventKeys.detail(id ?? ''),
    queryFn: () => eventService.getById(id as string),
    enabled: Boolean(id),
    staleTime: 10_000,
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
    retry: (failureCount, error: unknown) => {
      const status = error instanceof Error && 'status' in error ? Number(error.status) : null
      if (status === 404) return false
      return failureCount < 1
    },
  })
}
