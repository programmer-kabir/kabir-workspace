import React, { useEffect, useState, useCallback } from 'react';
import { Sliders, ShieldAlert, Save, Loader2 } from 'lucide-react';
import { adminFetch } from '../services/api';

export const SettingsPage: React.FC<{ refreshSignal: number }> = ({ refreshSignal }) => {
  const [settings, setSettings] = useState<any[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  const loadData = useCallback(() => {
    setLoading(true);
    Promise.all([adminFetch('/admin/settings'), adminFetch('/admin/audit-logs?limit=40')])
      .then(([setRes, logRes]) => {
        if (setRes.success && Array.isArray(setRes.data)) {
          setSettings(setRes.data);
          const map: Record<string, string> = {};
          setRes.data.forEach((s: any) => {
            map[s.setting_key] = s.setting_value || '';
          });
          setValues(map);
        }
        if (logRes.success && Array.isArray(logRes.data)) setLogs(logRes.data);
      })
      .finally(() => setLoading(false));
  }, [refreshSignal]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await adminFetch('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ settings: values }),
    });
    if (res.success) {
      setMsg(res.message);
      loadData();
    } else {
      alert(res.message);
    }
  };

  if (loading) {
    return (
      <div className="p-12 flex justify-center text-emerald-600">
        <Loader2 size={28} className="animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Settings Editor */}
      <form
        onSubmit={handleSave}
        className="lg:col-span-5 bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-4 text-xs"
      >
        <h3 className="font-bold text-base text-gray-900 border-b border-gray-100 pb-3 flex items-center gap-2">
          <Sliders size={17} className="text-emerald-600" />
          <span>স্টোর কনফিগারেশন (Settings)</span>
        </h3>

        {msg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
            {msg}
          </div>
        )}

        {settings.map((s) => (
          <div key={s.id}>
            <label className="font-bold text-gray-700 block mb-1">
              {s.description || s.setting_key}
            </label>
            <input
              type="text"
              value={values[s.setting_key] ?? ''}
              onChange={(e) => setValues({ ...values, [s.setting_key]: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl outline-none focus:border-emerald-500"
            />
          </div>
        ))}

        <button
          type="submit"
          className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl inline-flex items-center justify-center gap-1.5"
        >
          <Save size={15} /> সেটিংস সেভ করুন
        </button>
      </form>

      {/* Immutable Audit Logs */}
      <div className="lg:col-span-7 bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-4">
        <h3 className="font-bold text-base text-gray-900 border-b border-gray-100 pb-3 flex items-center gap-2">
          <ShieldAlert size={17} className="text-indigo-600" />
          <span>অ্যাডমিন অডিট লগ (Audit Logs)</span>
        </h3>

        {logs.length === 0 ? (
          <p className="text-xs text-gray-400 py-8 text-center">কোনো অডিট লগ পাওয়া যায়নি।</p>
        ) : (
          <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1 text-xs">
            {logs.map((log) => (
              <div key={log.id} className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-sans font-bold text-[10px]">
                    {log.action}
                  </span>
                  <span className="text-[11px] text-gray-400 font-sans">
                    {new Date(log.created_at).toLocaleString('bn-BD')}
                  </span>
                </div>
                <p className="text-gray-700 mt-1">
                  অ্যাডমিন: <strong>{log.actor_name || 'System'}</strong> ({log.actor_phone || 'N/A'})
                </p>
                {log.snapshot_data && (
                  <pre className="mt-1.5 text-[10px] bg-white p-2 rounded-lg border border-gray-200 overflow-x-auto font-sans text-gray-600">
                    {log.snapshot_data}
                  </pre>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
