export const API_ORIGIN = String(import.meta.env.VITE_API_ORIGIN ?? '').replace(/\/+$/, '');
export const API_BASE = `${API_ORIGIN}/api/V1/User`;
const TOKEN_KEY = 'sunamshop_user_token';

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
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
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
