const LIVE_ORIGIN = 'https://api.sunam.shop';
const DEV_TARGET_KEY = 'sunamshop_dev_api_target';
export const ADMIN_TOKEN_KEY = 'sunamshop_admin_token';
const TOKEN_KEY = ADMIN_TOKEN_KEY;

export const isDevMode = import.meta.env.DEV;

export function getDevApiTarget(): 'local' | 'live' {
  if (!isDevMode) return 'local';
  return localStorage.getItem(DEV_TARGET_KEY) === 'live' ? 'live' : 'local';
}

function resolveApiOrigin(target: 'local' | 'live'): string {
  if (isDevMode) {
    return target === 'live' ? LIVE_ORIGIN : '';
  }
  return String(import.meta.env.VITE_API_ORIGIN ?? '').replace(/\/+$/, '');
}

export function setDevApiTarget(target: 'local' | 'live'): void {
  if (!isDevMode) return;
  const prevOrigin = resolveApiOrigin(getDevApiTarget());
  const nextOrigin = resolveApiOrigin(target);
  if (target === 'live') {
    localStorage.setItem(DEV_TARGET_KEY, 'live');
  } else {
    localStorage.removeItem(DEV_TARGET_KEY);
  }
  if (prevOrigin !== nextOrigin) {
    localStorage.removeItem(TOKEN_KEY);
  }
  window.location.reload();
}

export const API_ORIGIN = resolveApiOrigin(getDevApiTarget());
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
  options: RequestInit = {},
  _retried = false
): Promise<T> {
  // Strip trailing empty '?' to prevent nginx/hcdn 307 redirects that can drop Authorization headers
  const normalizedEndpoint = endpoint.endsWith('?') ? endpoint.slice(0, -1) : endpoint;
  const token = getStoredToken();
  const isFormData = options.body instanceof FormData;
  const method = (options.method ?? 'GET').toUpperCase();

  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${normalizedEndpoint}`, {
    ...options,
    headers,
  });

  const payload = await res.json().catch(() => ({}));

  if (!res.ok || payload?.success === false) {
    const msg = String(payload?.message ?? '');
    const isProxyDroppedHeader =
      res.status === 401 && Boolean(token) && /missing bearer token/i.test(msg);

    if (isProxyDroppedHeader && !_retried && method === 'GET') {
      return apiRequest<T>(normalizedEndpoint, options, true);
    }

    if (res.status === 401 && !normalizedEndpoint.startsWith('/auth/login') && !isProxyDroppedHeader) {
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
