const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim() || undefined
const allowLocalhostApi = import.meta.env.VITE_ALLOW_LOCALHOST_API === 'true'

if (import.meta.env.PROD) {
  if (!configuredBaseUrl) {
    throw new Error('VITE_API_BASE_URL is required for production builds.')
  }

  if (!allowLocalhostApi && /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(configuredBaseUrl)) {
    throw new Error('VITE_API_BASE_URL must not point to localhost in production builds.')
  }
}

export const API_BASE_URL = (configuredBaseUrl ?? 'http://localhost:8080/api/v1').replace(/\/+$/, '').replace(/\.$/, '')
