export interface EventSummary {
  id: string
  name: string
  venue: string
  eventDate: string
  capacity: number
  activeHoldQuantity: number
  confirmedBookingQuantity: number
  availableQuantity: number
  bookingStatus: string
  createdBy: string
  createdAt: string
}

export interface EventDetail extends EventSummary {
  description: string
  createdBy: string
}
