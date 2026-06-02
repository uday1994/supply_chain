/**
 * Common UI / utility types used throughout the application.
 */

export type Nullable<T> = T | null;
export type Optional<T> = T | undefined;
export type Maybe<T> = T | null | undefined;

/** Maps an object's values to a new type */
export type ValueOf<T> = T[keyof T];

/** Makes specific keys required in a type */
export type RequiredKeys<T, K extends keyof T> = Omit<T, K> & Required<Pick<T, K>>;

/** Makes specific keys optional in a type */
export type PartialKeys<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

/** Override props of a base type with another */
export type Override<T, U> = Omit<T, keyof U> & U;

/** Children prop helper */
export interface WithChildren {
  children: React.ReactNode;
}

export type { ApiResponse, PaginatedResponse, ApiError, AppAxiosError } from './api.types';
