import { ApiResponse } from '@/types';

const RAW_API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api/v1';
const API_BASE_URL =
  typeof window === 'undefined'
    ? RAW_API_BASE_URL.replace('http://localhost:', 'http://127.0.0.1:')
    : RAW_API_BASE_URL;

export const AUTH_TOKEN_KEY = 'sunam_customer_token';
export const AUTH_USER_KEY = 'sunam_customer_user';

export async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  let authHeader: Record<string, string> = {};
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (token) {
      authHeader = { Authorization: `Bearer ${token}` };
    }
  }

  const defaultHeaders: HeadersInit = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...authHeader,
  };

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        ...defaultHeaders,
        ...options.headers,
      },
      cache: 'no-store',
    });

    const text = await response.text();
    let parsed: ApiResponse<T> | null = null;

    try {
      parsed = JSON.parse(text) as ApiResponse<T>;
    } catch {
      parsed = null;
    }

    if (parsed && typeof parsed.success === 'boolean') {
      return parsed;
    }

    return {
      success: response.ok,
      status_code: response.status,
      message: response.ok ? 'OK' : `API error (${response.status}): ${text.slice(0, 120)}`,
      data: (null as unknown) as T,
      errors: null,
      meta: { timestamp: new Date().toISOString(), version: 'v1' },
    };
  } catch (err: any) {
    return {
      success: false,
      status_code: 500,
      message: err?.message || 'Network connection failed. Please try again.',
      data: ([] as unknown) as T,
      errors: null,
      meta: { timestamp: new Date().toISOString(), version: 'v1' },
    };
  }
}

export function getEffectivePrice(sellingPrice: string | number, discountPrice?: string | number | null): number {
  const regular = Number(sellingPrice) || 0;
  if (discountPrice !== null && discountPrice !== undefined && discountPrice !== '') {
    const discount = Number(discountPrice);
    if (!Number.isNaN(discount) && discount > 0 && discount < regular) {
      return discount;
    }
  }
  return regular;
}

export function formatBDT(amount: number | string): string {
  const num = Number(amount) || 0;
  return `৳${num.toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
