export type HoldStatus = 'ACTIVE' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED'

export interface Hold {
  holdId: string
  eventId: string
  quantity: number
  status: HoldStatus
  expiresAt: string
  remainingSeconds: number
  createdAt?: string
  userId?: string
}
