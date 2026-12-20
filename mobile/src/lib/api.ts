import { API_BASE_URL } from "./config";

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

let bearerToken: string | null = null;

export function setApiToken(token: string | null) {
  bearerToken = token;
}

interface Envelope<T> {
  data: T;
  meta?: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<Envelope<T>> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Client-Type": "mobile",
  };
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/v1${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Could not reach Medilo. Check your internet connection and try again.",
    );
  }

  const text = await response.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    throw new ApiError(response.status, "BAD_RESPONSE", "Received an unexpected server response.");
  }

  if (!response.ok) {
    const err = (json as { error?: { code?: string; message?: string } } | null)?.error;
    throw new ApiError(
      response.status,
      err?.code ?? "REQUEST_FAILED",
      err?.message ?? "Something went wrong. Please try again.",
    );
  }

  return json as Envelope<T>;
}

export const mobileApi = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body),
  delete: <T>(path: string, body?: unknown) => request<T>("DELETE", path, body),
};

export function errorMessage(cause: unknown): string {
  if (cause instanceof Error) return cause.message;
  return "Something went wrong. Please try again.";
}
