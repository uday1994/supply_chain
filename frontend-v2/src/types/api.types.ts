/**
 * Generic API envelope returned by the backend.
 */
export interface ApiResponse<T> {
  data: T;
  message?: string;
  status: number;
  timestamp?: string;
}

/**
 * A paginated list response.
 */
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Standard API error shape.
 */
export interface ApiError {
  message: string;
  status: number;
  code?: string;
  details?: Record<string, string[]>;
}

/**
 * Axios error extended with our API error payload.
 */
export interface AppAxiosError {
  response?: {
    data: ApiError;
    status: number;
    headers: Record<string, string>;
  };
  message: string;
  code?: string;
}
