export const API_ORIGIN = String(import.meta.env.VITE_API_ORIGIN ?? '').replace(/\/+$/, '');
export const API_BASE = `${API_ORIGIN}/api/V1/Admin`;
const TOKEN_KEY = 'sunamshop_admin_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string | null>;

  constructor(message: string, status: number, errors?: Record<string, string | null>) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const isFormData = options.body instanceof FormData;

  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const payload = await res.json().catch(() => ({}));

  if (!res.ok || payload?.success === false) {
    if (res.status === 401) {
      setStoredToken(null);
    }
    throw new ApiError(
      payload?.message ?? `Request failed (${res.status})`,
      res.status,
      payload?.errors
    );
  }

  return payload.data as T;
}
