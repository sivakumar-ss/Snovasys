import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { holdService } from '@/services/hold-service'

export const holdKeys = {
  all: ['holds'] as const,
  detail: (id: string) => ['holds', 'detail', id] as const,
}

export function useHolds() {
  return useQuery({
    queryKey: holdKeys.all,
    queryFn: () => holdService.list(),
    staleTime: 10_000,
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
  })
}

export function useHold(id: string | undefined) {
  return useQuery({
    queryKey: holdKeys.detail(id ?? ''),
    queryFn: () => holdService.get(id as string),
    enabled: Boolean(id),
    refetchInterval: 5_000,
    refetchOnWindowFocus: true,
  })
}

export function useCreateHold() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ eventId, quantity }: { eventId: string; quantity: number }) =>
      holdService.create(eventId, quantity),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] })
    },
  })
}

export function useCancelHold() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (holdId: string) => holdService.cancel(holdId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: holdKeys.all })
      queryClient.invalidateQueries({ queryKey: ['events'] })
    },
  })
}
