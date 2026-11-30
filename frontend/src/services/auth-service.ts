import { api } from '@/services/api'
import type { ApiResponse } from '@/types/api'
import type { AuthResponse, LoginPayload, RegisterPayload, User } from '@/types/auth'

export const authService = {
  async register(payload: RegisterPayload): Promise<AuthResponse> {
    const { data } = await api.post<ApiResponse<AuthResponse>>('/auth/register', payload)
    return data.data
  },

  async login(payload: LoginPayload): Promise<AuthResponse> {
    const { data } = await api.post<ApiResponse<AuthResponse>>('/auth/login', payload)
    return data.data
  },

  async me(): Promise<User> {
    const { data } = await api.get<ApiResponse<User>>('/users/me')
    return data.data
  },
}
