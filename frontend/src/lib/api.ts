import type { ApiErrorBody, ApiSuccess, PaginationMeta } from "@swasthya/shared";

/**
 * Browser-side API client. All calls go to the same Next.js origin at
 * NEXT_PUBLIC_API_BASE (/api/v1) and are rewritten to the Fastify API.
 * Session cookies are httpOnly and sent automatically; no tokens touch JS.
 */
export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "/api/v1").replace(/\/$/, "");

export type QueryValue = string | number | boolean | undefined | null;

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  readonly requestId?: string;

  constructor(options: {
    status: number;
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  }) {
    super(options.message);
    this.name = "ApiError";
    this.status = options.status;
    this.code = options.code;
    this.details = options.details;
    this.requestId = options.requestId;
  }

  /** Field-level messages returned by Zod-backed endpoints. */
  fieldErrors(): Record<string, string[]> {
    const details = this.details as { fieldErrors?: Record<string, string[]> } | undefined;
    return details?.fieldErrors ?? {};
  }
}

export interface ApiResult<T> {
  data: T;
  meta?: PaginationMeta;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  params?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

export function buildQuery(params?: Record<string, QueryValue>): string {
  if (!params) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
  const { method = "GET", params, body, signal } = options;
  const url = `${API_BASE}${path}${buildQuery(params)}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: "include",
      headers: {
        accept: "application/json",
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
      cache: "no-store",
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError({
      status: 0,
      code: "NETWORK_ERROR",
      message: "Could not reach the Swasthya Setu API. Check that the API server is running and try again.",
    });
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text.length > 0) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const errorBody = (payload as ApiErrorBody | null)?.error;
    throw new ApiError({
      status: response.status,
      code: errorBody?.code ?? `HTTP_${response.status}`,
      message:
        errorBody?.message ??
        (response.status >= 500
          ? "The service is temporarily unavailable. Please try again."
          : "The request could not be completed."),
      details: errorBody?.details,
      requestId: errorBody?.requestId ?? response.headers.get("x-request-id") ?? undefined,
    });
  }

  const success = (payload as ApiSuccess<T> | null) ?? ({ data: undefined as T });
  return { data: success.data, meta: success.meta };
}

export const api = {
  get<T>(path: string, params?: Record<string, QueryValue>, signal?: AbortSignal): Promise<ApiResult<T>> {
    return request<T>(path, { params, signal });
  },
  post<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<ApiResult<T>> {
    return request<T>(path, { method: "POST", body: body ?? {}, signal });
  },
  patch<T>(path: string, body: unknown, signal?: AbortSignal): Promise<ApiResult<T>> {
    return request<T>(path, { method: "PATCH", body, signal });
  },
  delete<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<ApiResult<T>> {
    return request<T>(path, { method: "DELETE", body, signal });
  },
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

/** Field-level errors from an ApiError, keyed by form field name. */
export function fieldErrorMap(error: unknown): Record<string, string[]> {
  return error instanceof ApiError ? error.fieldErrors() : {};
}
