import { useEffect, useState } from 'react';
import { API_BASE, getUserToken } from '../lib/api';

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
  const [err, setErr] = useState(false);

  useEffect(() => {
    if (!photoName) {
      setBlobUrl(null);
      setErr(false);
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
