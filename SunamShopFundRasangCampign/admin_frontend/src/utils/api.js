const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function apiUrl(path) {
  if (!path) return API_BASE;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

let cachedCsrfToken = '';

export function setCsrfToken(token) {
  if (typeof token === 'string' && token.length > 0) {
    cachedCsrfToken = token;
  }
}

export async function ensureCsrfToken() {
  if (cachedCsrfToken) return cachedCsrfToken;
  const res = await fetch(apiUrl('/api/csrf.php'), {
    method: 'GET',
    credentials: 'include',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.csrf_token) {
    throw new Error(data?.error || 'সার্ভারের সাথে সংযোগ করা যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।');
  }
  cachedCsrfToken = data.csrf_token;
  return cachedCsrfToken;
}

export async function apiFetch(url, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers || {});

  if (method !== 'GET' && method !== 'HEAD') {
    const token = await ensureCsrfToken();
    if (token) {
      headers.set('X-CSRF-Token', token);
    }
  }

  const res = await fetch(apiUrl(url), {
    ...options,
    method,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (data?.csrf_token) {
    setCsrfToken(data.csrf_token);
  }

  if (!res.ok || data?.ok === false) {
    const err = new Error(data?.error || 'রিকোয়েস্ট সম্পন্ন করা যায়নি।');
    err.status = res.status;
    throw err;
  }

  return data;
}

export function formatBdt(amount) {
  return '৳ ' + Math.round(Number(amount) || 0).toLocaleString('en-IN');
}

export async function compressImageFile(file, maxBytes = 800 * 1024) {
  if (!file || !file.type?.startsWith('image/')) {
    throw new Error('বৈধ ছবি (JPG/PNG/WEBP) নির্বাচন করুন।');
  }

  const bmp = await createImageBitmap(file);
  const ratio = Math.min(1, 1400 / bmp.width, 1400 / bmp.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bmp.width * ratio));
  canvas.height = Math.max(1, Math.round(bmp.height * ratio));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();

  let blob = null;
  for (const q of [0.85, 0.72, 0.6]) {
    blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', q));
    if (blob && blob.size <= maxBytes) break;
  }
  const baseName = file.name.replace(/\.[^.]+$/, '');
  return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
}
