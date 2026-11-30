import axios from 'axios'

import { normalizeApiError, ApiClientError } from '@/utils/api-error'
import { tokenStorage } from '@/utils/token-storage'

export const AUTH_UNAUTHORIZED_EVENT = 'seatlock:auth-unauthorized'

const baseURL = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1').replace(/\/+$/, '')

export const api = axios.create({
  baseURL,
  timeout: 15_000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = tokenStorage.getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401 && tokenStorage.getToken()) {
      tokenStorage.clear()
      window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT))
    }

    return Promise.reject(error instanceof ApiClientError ? error : normalizeApiError(error))
  },
)
