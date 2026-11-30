export type BookingStatus = 'CONFIRMED' | 'CANCELLED'

export interface Booking {
  id: string
  holdId: string
  eventId: string
  eventName: string | null
  userId: string
  quantity: number
  status: BookingStatus
  bookingReference: string
  createdAt: string
  cancelledAt: string | null
}
