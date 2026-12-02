const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

let onUnauthorizedCallback = null;

export function setUnauthorizedHandler(fn) {
  onUnauthorizedCallback = fn;
}

export function getStoredToken() {
  return localStorage.getItem('my_cash_token');
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem('my_cash_token', token);
  } else {
    localStorage.removeItem('my_cash_token');
  }
}

export function createIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `mc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function apiRequest(endpoint, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (options.method && options.method !== 'GET' && !headers['X-Idempotency-Key']) {
    headers['X-Idempotency-Key'] = createIdempotencyKey();
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({
    success: false,
    message: 'সার্ভার থেকে সঠিক তথ্য পাওয়া যায়নি',
  }));

  if (response.status === 401 && !endpoint.startsWith('/auth/login') && !endpoint.startsWith('/auth/pin-verify')) {
    if (onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
  }

  if (!response.ok || data.success === false) {
    const err = new Error(data.message || 'API রিকোয়েস্ট ব্যর্থ হয়েছে');
    err.status = response.status;
    err.data = data.errors || data.data || null;
    throw err;
  }

  return data;
}

export async function uploadReceiptFile(file) {
  const token = getStoredToken();
  const formData = new FormData();
  formData.append('receipt', file);

  const response = await fetch(`${API_BASE}/receipts/upload`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });

  const data = await response.json().catch(() => ({
    success: false,
    message: 'রসিদ আপলোড ব্যর্থ হয়েছে',
  }));

  if (!response.ok || data.success === false) {
    throw new Error(data.message || 'রসিদ আপলোড ব্যর্থ হয়েছে');
  }
  return data.data.receipt_filename;
}

export async function fetchProtectedReceiptBlobUrl(filename) {
  const token = getStoredToken();
  const response = await fetch(`${API_BASE}/receipts/${encodeURIComponent(filename)}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    throw new Error('রসিদের ছবি লোড করা যায়নি');
  }
  const blob = await response.blob();
  return URL.createObjectURL(blob);
}
