import { createContext } from 'react'

import type { LoginPayload, RegisterPayload, User } from '@/types/auth'

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

export type AccountCreationOption =
  | 'register-user'        // Standard registration: creates USER role account
  | 'organizer-bootstrap'  // Bootstrap: register then promote to ORGANIZER role
  | 'admin-setup'          // Admin: direct database configuration for ADMIN role

export interface AuthContextValue {
  user: User | null
  status: AuthStatus
  isAuthenticated: boolean
  login: (payload: LoginPayload) => Promise<User>
  register: (payload: RegisterPayload) => Promise<User>
  logout: () => void
  accountCreationOption: AccountCreationOption
}

export const AuthContext = createContext<AuthContextValue | null>(null)
