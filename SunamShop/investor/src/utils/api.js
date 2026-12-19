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
    err.code = data?.code || null;
    err.fields = data?.fields || null;
    throw err;
  }

  return data;
}

/**
 * Compresses an uploaded image (JPG/PNG/WEBP) client-side to stay under maxBytes (~800KB)
 * while maintaining legible NID/slip resolution for admin verification.
 */
export async function compressImageFile(
  file,
  { maxWidth = 1400, maxHeight = 1400, maxBytes = 800 * 1024 } = {}
) {
  if (!file || !file.type?.startsWith('image/')) {
    throw new Error('অনুগ্রহ করে একটি বৈধ ছবি (JPG/PNG/WEBP) নির্বাচন করুন।');
  }

  const imageBitmap = await createImageBitmap(file);
  let { width, height } = imageBitmap;

  const ratio = Math.min(1, maxWidth / width, maxHeight / height);
  const targetW = Math.max(1, Math.round(width * ratio));
  const targetH = Math.max(1, Math.round(height * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(imageBitmap, 0, 0, targetW, targetH);
  imageBitmap.close();

  const qualities = [0.85, 0.75, 0.65, 0.55];
  let blob = null;

  for (const q of qualities) {
    blob = await new Promise((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', q)
    );
    if (blob && blob.size <= maxBytes) {
      break;
    }
  }

  if (!blob) {
    throw new Error('ছবিটি কমপ্রেস করা যায়নি।');
  }

  const baseName = file.name.replace(/\.[^.]+$/, '');
  return new File([blob], `${baseName}.jpg`, {
    type: 'image/jpeg',
    lastModified: Date.now(),
  });
}
