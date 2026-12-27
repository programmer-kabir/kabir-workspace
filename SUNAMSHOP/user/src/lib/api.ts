const LIVE_ORIGIN = 'https://api.sunamshop.com';
const DEV_TARGET_KEY = 'sunamshop_user_dev_api_target';
const TOKEN_KEY = 'sunamshop_user_token';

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
export const API_BASE = `${API_ORIGIN}/api/V1/User`;

export function getUserToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setUserToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function userApi<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getUserToken();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.success) {
    if (res.status === 401) {
      setUserToken(null);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('sunamshop:unauthorized'));
      }
    }
    throw new Error(payload?.message || `Request failed (${res.status})`);
  }

  return payload.data as T;
}

export function formatMoney(val: number | string | null | undefined): string {
  const num = Number(val ?? 0);
  return `৳ ${num.toLocaleString('en-BD', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(val: string | null | undefined): string {
  if (!val) return '—';
  const d = new Date(val.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
