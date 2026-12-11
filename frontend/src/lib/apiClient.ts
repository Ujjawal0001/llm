import type { AuthSessionData } from '@/types/api';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '');

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let inMemoryAccessToken: string | null = null;
let inflightRefresh: Promise<AuthSessionData | null> | null = null;

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

/**
 * Single-flight refresh call using the HttpOnly refresh cookie.
 */
export async function refreshAuthSession(): Promise<AuthSessionData | null> {
  if (inflightRefresh) {
    return inflightRefresh;
  }

  inflightRefresh = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        setAccessToken(null);
        return null;
      }

      const json = (await response.json()) as ApiEnvelope<AuthSessionData>;
      if (!json.success || !json.data?.accessToken) {
        setAccessToken(null);
        return null;
      }

      setAccessToken(json.data.accessToken);
      return json.data;
    } catch {
      setAccessToken(null);
      return null;
    } finally {
      inflightRefresh = null;
    }
  })();

  return inflightRefresh;
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipAuthRefresh?: boolean;
}

/**
 * Performs an authenticated JSON API call against the Express backend with automatic
 * single-flight access-token refresh on 401 responses.
 */
export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, skipAuthRefresh = false, headers, ...rest } = options;

  const buildHeaders = (token: string | null): HeadersInit => ({
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  });

  const execute = () =>
    fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      credentials: 'include',
      headers: buildHeaders(inMemoryAccessToken),
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });

  let response = await execute();

  if (response.status === 401 && !skipAuthRefresh) {
    const refreshed = await refreshAuthSession();
    if (refreshed?.accessToken) {
      response = await execute();
    }
  }

  const parsed = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (!response.ok || !parsed?.success) {
    throw new ApiClientError(
      response.status,
      parsed?.error?.code ?? 'REQUEST_FAILED',
      parsed?.error?.message ?? `Request failed with status ${response.status}`,
      parsed?.error?.details,
    );
  }

  return parsed.data as T;
}
