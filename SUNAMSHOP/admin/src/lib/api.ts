const LIVE_ORIGIN = 'https://api.sunamshop.com';
const DEV_TARGET_KEY = 'sunamshop_dev_api_target';
const TOKEN_KEY = 'sunamshop_admin_token';

export const isDevMode = import.meta.env.DEV;

export function getDevApiTarget(): 'local' | 'live' {
  if (!isDevMode) return 'local';
  return localStorage.getItem(DEV_TARGET_KEY) === 'live' ? 'live' : 'local';
}

export function setDevApiTarget(target: 'local' | 'live'): void {
  if (!isDevMode) return;
  if (target === 'live') {
    localStorage.setItem(DEV_TARGET_KEY, 'live');
  } else {
    localStorage.removeItem(DEV_TARGET_KEY);
  }
  localStorage.removeItem(TOKEN_KEY);
  window.location.reload();
}

export const API_ORIGIN =
  isDevMode && getDevApiTarget() === 'live'
    ? LIVE_ORIGIN
    : String(import.meta.env.VITE_API_ORIGIN ?? '').replace(/\/+$/, '');
export const API_BASE = `${API_ORIGIN}/api/V1/Admin`;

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
    if (res.status === 401 && !endpoint.startsWith('/auth/login')) {
      setStoredToken(null);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('sunamshop:unauthorized'));
      }
    }
    throw new ApiError(
      payload?.message ?? `Request failed (${res.status})`,
      res.status,
      payload?.errors
    );
  }

  return payload.data as T;
}
