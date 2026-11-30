export interface ApiResponse<T> {
  success: boolean
  data: T
  timestamp: string
}

export interface PageResponse<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  first: boolean
  last: boolean
}

export interface FieldError {
  field: string
  message: string
}

export interface ApiErrorBody {
  code: string
  message: string
  details: FieldError[]
  path: string
  traceId: string | null
  timestamp: string
}

export interface ErrorResponse {
  success: false
  error: ApiErrorBody
}
