/**
 * Application-level constants.
 *
 * Keep this file free of logic. Only plain, serialisable values belong here.
 */

export { env } from "./env";

// ─── Route paths ────────────────────────────────────────────────────────────

export const ROUTES = {
  HOME: "/",
  GLOBAL_TRACKER: "/global-tracker",
  INVENTORY: "/inventory",
  SUPPLY_TRACKER: "/supply-tracker",
  ACTIONS: "/actions",
  UPLOAD: "/upload",
  NOT_FOUND: "*",
} as const;

// ─── Query keys (react-query) ────────────────────────────────────────────────

export const QUERY_KEYS = {
  USERS: ["users"] as const,
  USER: (id: string | number) => ["users", id] as const,
} as const;

// ─── HTTP status codes ───────────────────────────────────────────────────────

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  UNPROCESSABLE_ENTITY: 422,
  INTERNAL_SERVER_ERROR: 500,
} as const;

// ─── Pagination defaults ─────────────────────────────────────────────────────

export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  PAGE_SIZE_OPTIONS: [10, 20, 50, 100],
} as const;

// ─── Local storage keys ──────────────────────────────────────────────────────

export const STORAGE_KEYS = {
  ACCESS_TOKEN: "access_token",
  REFRESH_TOKEN: "refresh_token",
  THEME_MODE: "theme_mode",
} as const;
