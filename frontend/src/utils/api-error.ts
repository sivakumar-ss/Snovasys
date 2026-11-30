import axios from 'axios'

import type { ErrorResponse, FieldError } from '@/types/api'

export class ApiClientError extends Error {
  readonly status: number | null
  readonly code: string
  readonly details: FieldError[]
  readonly traceId: string | null

  constructor(
    message: string,
    options: {
      status?: number | null
      code?: string
      details?: FieldError[]
      traceId?: string | null
    } = {},
  ) {
    super(message)
    this.name = 'ApiClientError'
    this.status = options.status ?? null
    this.code = options.code ?? 'NETWORK_ERROR'
    this.details = options.details ?? []
    this.traceId = options.traceId ?? null
  }
}

export function normalizeApiError(error: unknown): ApiClientError {
  if (error instanceof ApiClientError) {
    return error
  }

  if (axios.isAxiosError(error)) {
    const body = error.response?.data as Partial<ErrorResponse> | undefined

    if (body?.error) {
      return new ApiClientError(body.error.message, {
        status: error.response?.status,
        code: body.error.code,
        details: body.error.details,
        traceId: body.error.traceId,
      })
    }

    if (error.code === 'ECONNABORTED') {
      return new ApiClientError('The request timed out. Please try again.', {
        code: 'TIMEOUT',
      })
    }

    if (!error.response) {
      return new ApiClientError(
        "We couldn't reach the SeatLock API. Check that the backend is running.",
        { code: 'NETWORK_ERROR' },
      )
    }

    return new ApiClientError('The request could not be completed.', {
      status: error.response.status,
      code: 'REQUEST_FAILED',
    })
  }

  if (error instanceof Error) {
    return new ApiClientError(error.message)
  }

  return new ApiClientError('Something went wrong. Please try again.')
}

export function getErrorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  return error instanceof ApiClientError ? error.message : error instanceof Error ? error.message : fallback
}

export function getFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiClientError)) {
    return {}
  }

  return error.details.reduce<Record<string, string>>((fields, detail) => {
    fields[detail.field] = detail.message
    return fields
  }, {})
}
