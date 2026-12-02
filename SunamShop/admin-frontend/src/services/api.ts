const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

export const ADMIN_TOKEN_KEY = 'sunam_admin_token';
export const ADMIN_USER_KEY = 'sunam_admin_user';

export interface ApiResult<T = any> {
  success: boolean;
  status_code: number;
  message: string;
  data: T;
  errors?: any;
  meta?: any;
}

export async function adminFetch<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResult<T>> {
  const token = localStorage.getItem(ADMIN_TOKEN_KEY);

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    const text = await response.text();
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed.success === 'boolean') {
        if (parsed.status_code === 401 && endpoint !== '/auth/login') {
          localStorage.removeItem(ADMIN_TOKEN_KEY);
          localStorage.removeItem(ADMIN_USER_KEY);
        }
        return parsed;
      }
    } catch {
      // Non-JSON response
    }

    return {
      success: response.ok,
      status_code: response.status,
      message: response.ok ? 'OK' : `HTTP Error (${response.status})`,
      data: null as unknown as T,
    };
  } catch (err: any) {
    return {
      success: false,
      status_code: 500,
      message: err?.message || 'সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি।',
      data: null as unknown as T,
    };
  }
}

export function formatBDT(amount: number | string | null | undefined): string {
  const num = Number(amount) || 0;
  return `৳${num.toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
