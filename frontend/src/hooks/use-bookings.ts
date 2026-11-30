import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { bookingService } from '@/services/booking-service'

export const bookingKeys = {
  all: ['bookings'] as const,
  detail: (id: string) => ['bookings', 'detail', id] as const,
}

export function useBookings() {
  return useQuery({
    queryKey: bookingKeys.all,
    queryFn: () => bookingService.list(),
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  })
}

export function useBooking(id: string | undefined) {
  return useQuery({
    queryKey: bookingKeys.detail(id ?? ''),
    queryFn: () => bookingService.get(id as string),
    enabled: Boolean(id),
  })
}

export function useConfirmBooking() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ holdId, idempotencyKey }: { holdId: string; idempotencyKey: string }) =>
      bookingService.confirm(holdId, idempotencyKey),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: bookingKeys.all })
      queryClient.invalidateQueries({ queryKey: ['holds'] })
      queryClient.invalidateQueries({ queryKey: ['events'] })
    },
  })
}

export function useCancelBooking() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (bookingId: string) => bookingService.cancel(bookingId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: bookingKeys.all })
      queryClient.invalidateQueries({ queryKey: ['events'] })
    },
  })
}
