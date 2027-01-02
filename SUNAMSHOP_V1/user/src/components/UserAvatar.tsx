import { useEffect, useState } from 'react';
import { API_BASE, getUserToken } from '../lib/api';

export function computeInitials(firstName?: string | null, lastName?: string | null): string {
  const cleanWord = (s?: string | null) =>
    String(s ?? '')
      .replace(/^[^\p{L}\p{N}]+/gu, '')
      .trim();
  const w1 = cleanWord(firstName);
  const w2 = cleanWord(lastName);
  if (w1 && w2) {
    return (Array.from(w1)[0] + Array.from(w2)[0]).toUpperCase();
  }
  if (w1) {
    const parts = w1.split(/[\s\-_]+/).map(cleanWord).filter(Boolean);
    if (parts.length >= 2) {
      return (Array.from(parts[0])[0] + Array.from(parts[1])[0]).toUpperCase();
    }
    return Array.from(w1).slice(0, 2).join('').toUpperCase();
  }
  return 'U';
}

const failedPhotoCache = new Set<string>();

export function UserAvatar({
  photoName,
  initials,
  name,
  className = 'h-9 w-9 rounded-lg',
  fallbackClassName = 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/70',
}: {
  photoName: string | null | undefined;
  initials: string;
  name: string;
  className?: string;
  fallbackClassName?: string;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [err, setErr] = useState(() => Boolean(photoName && failedPhotoCache.has(photoName)));

  useEffect(() => {
    if (!photoName || failedPhotoCache.has(photoName)) {
      setBlobUrl(null);
      setErr(Boolean(photoName));
      return;
    }
    let active = true;
    let objectUrl: string | null = null;
    setErr(false);
    const token = getUserToken();

    fetch(`${API_BASE}/portal/investor-doc.php?type=profile_photo&v=${encodeURIComponent(photoName)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => {
        if (!res.ok) throw new Error('Failed');
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        failedPhotoCache.add(photoName);
        if (active) setErr(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photoName]);

  if (photoName && blobUrl && !err) {
    return (
      <img
        src={blobUrl}
        alt={name}
        className={`${className} shrink-0 object-cover object-top ring-1 ring-slate-200/80 bg-white`}
      />
    );
  }

  return (
    <div
      className={`${className} flex shrink-0 items-center justify-center text-xs font-bold ${fallbackClassName}`}
    >
      {initials}
    </div>
  );
}
