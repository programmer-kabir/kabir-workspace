import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import Pusher from 'pusher-js';
import { API_BASE, apiRequest, getStoredToken } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';

export function AdminNotificationsMenu({ isBn }: { isBn: boolean }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { business } = useAuth();
  const [notifOpen, setNotifOpen] = useState(false);
  const [liveToast, setLiveToast] = useState<{ title: string; message: string } | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const isBnRef = useRef(isBn);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    isBnRef.current = isBn;
  }, [isBn]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const pusherKey = String(import.meta.env.VITE_PUSHER_KEY ?? '').trim();
    const pusherCluster = String(import.meta.env.VITE_PUSHER_CLUSTER ?? 'ap2').trim() || 'ap2';
    const token = getStoredToken();
    const bizId = Number(business?.id ?? 0);
    if (!pusherKey || !token || bizId <= 0) return;

    const pusher = new Pusher(pusherKey, {
      cluster: pusherCluster,
      authEndpoint: `${API_BASE}/pusher-auth.php`,
      auth: { headers: { Authorization: `Bearer ${token}` } },
    });
    const channelName = `private-sunamshop-admin-${bizId}`;
    const channel = pusher.subscribe(channelName);
    channel.bind('notification', (payload: { title_bn?: string; title_en?: string; message_bn?: string; message_en?: string }) => {
      void qc.invalidateQueries({ queryKey: ['admin-notifications'] });
      void qc.invalidateQueries({ queryKey: ['admin-online-orders'] });
      const bn = isBnRef.current;
      const title = bn ? (payload?.title_bn || payload?.title_en || 'New Notification') : (payload?.title_en || payload?.title_bn || 'New Notification');
      const message = bn ? (payload?.message_bn || payload?.message_en || '') : (payload?.message_en || payload?.message_bn || '');
      setLiveToast({ title, message });
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setLiveToast(null);
        toastTimerRef.current = null;
      }, 5000);
    });
    return () => {
      channel.unbind_all();
      pusher.unsubscribe(channelName);
      pusher.disconnect();
    };
  }, [qc, business?.id]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const notifQuery = useQuery({
    queryKey: ['admin-notifications'],
    queryFn: () =>
      apiRequest<{
        notifications: Array<{
          id: number;
          type: string;
          title_bn: string;
          title_en: string;
          message_bn: string;
          message_en: string;
          link: string | null;
          is_read: number;
          created_at: string;
        }>;
        unread_count: number;
      }>('/notifications.php'),
    refetchInterval: 30_000,
  });

  const markNotifRead = async (id?: number) => {
    try {
      await apiRequest('/notifications.php', {
        method: 'POST',
        body: JSON.stringify(id ? { action: 'mark_read', id } : { action: 'mark_all_read' }),
      });
      await notifQuery.refetch();
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative" ref={notifRef}>
      <button
        type="button"
        onClick={() => setNotifOpen((p) => !p)}
        title={isBn ? 'নোটিফিকেশন' : 'Notifications'}
        aria-label={isBn ? 'নোটিফিকেশন' : 'Notifications'}
        className="relative p-2 rounded-lg border border-slate-200 bg-slate-50/90 hover:bg-slate-100 text-slate-600 transition-colors"
      >
        <Bell className="w-4 h-4" />
        {(notifQuery.data?.unread_count ?? 0) > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-white">
            {notifQuery.data?.unread_count}
          </span>
        )}
      </button>
      {notifOpen && (
        <div className="absolute right-0 top-full z-50 mt-2 w-96 sm:w-[420px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
            <span className="text-xs font-extrabold text-slate-800">
              {isBn ? 'নোটিফিকেশন' : 'Notifications'}
            </span>
            {(notifQuery.data?.unread_count ?? 0) > 0 && (
              <button
                type="button"
                onClick={() => void markNotifRead()}
                className="text-[11px] font-bold text-indigo-600 hover:underline"
              >
                {isBn ? 'সব পঠিত করুন' : 'Mark all read'}
              </button>
            )}
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
            {(notifQuery.data?.notifications ?? []).length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                {isBn ? 'কোনো নোটিফিকেশন নেই' : 'No notifications'}
              </div>
            ) : (
              (notifQuery.data?.notifications ?? []).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    if (!n.is_read) void markNotifRead(n.id);
                    setNotifOpen(false);
                    if (n.link) navigate(n.link);
                  }}
                  className={`w-full px-4 py-3 text-left transition hover:bg-slate-50 ${
                    n.is_read === 0 ? 'bg-indigo-50/40' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                          n.type === 'order'
                            ? 'bg-emerald-100 text-emerald-700'
                            : n.type === 'stock'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        {n.type}
                      </span>
                      <span className="text-xs font-bold text-slate-900 truncate">
                        {isBn ? n.title_bn : n.title_en}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] text-slate-400">
                        {n.created_at ? n.created_at.slice(11, 16) : ''}
                      </span>
                      {n.is_read === 0 && (
                        <span className="h-2 w-2 rounded-full bg-indigo-600" />
                      )}
                    </div>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {isBn ? n.message_bn : n.message_en}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
      {liveToast && (
        <div className="fixed top-16 right-4 z-[9999] max-w-sm rounded-2xl border border-emerald-200 bg-white px-4 py-3 shadow-xl">
          <div className="text-xs font-extrabold text-emerald-700">{liveToast.title}</div>
          {liveToast.message && <div className="mt-0.5 text-[11px] text-slate-600">{liveToast.message}</div>}
        </div>
      )}
    </div>
  );
}
