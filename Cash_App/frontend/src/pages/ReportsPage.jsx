import { useCallback, useEffect, useState } from 'react';
import { DatabaseBackup, Download, FileSpreadsheet, History, Printer } from 'lucide-react';
import { apiRequest, getStoredToken } from '../api/client';
import AmountText from '../components/common/AmountText';

const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

export default function ReportsPage() {
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [report, setReport] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [repRes, audRes] = await Promise.all([
        apiRequest(`/reports/export?format=json&from=${fromDate}&to=${toDate}`),
        apiRequest('/audit-logs?limit=25'),
      ]);
      setReport(repRes.data);
      setAuditLogs(audRes.data.audit_logs || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const downloadAuthenticatedFile = async (endpoint, filename, key) => {
    setDownloading(key);
    try {
      const token = getStoredToken();
      const res = await fetch(`${API_BASE}${endpoint}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('ডাউনলোড ব্যর্থ হয়েছে');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading('');
    }
  };

  const txs = report?.transactions || [];
  const khata = report?.khata_summary || {};

  return (
    <div className="space-y-5">
      {/* Export & Backup Actions */}
      <section className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-5 shadow-soft space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold">রিপোর্ট, এক্সপোর্ট ও ফুল ব্যাকআপ</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              যেকোনো সময়ের হিসাব CSV/PDF বা সম্পূর্ণ ডাটাবেজ JSON হিসেবে ডাউনলোড করুন
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                downloadAuthenticatedFile(
                  `/reports/export?format=csv&from=${fromDate}&to=${toDate}`,
                  `my_cash_report_${fromDate}_to_${toDate}.csv`,
                  'csv'
                )
              }
              disabled={downloading === 'csv'}
              className="h-9 px-3.5 rounded-xl bg-[#064E3B] hover:bg-[#047857] dark:bg-emerald-500 text-white dark:text-slate-950 font-bold text-xs flex items-center gap-1.5 transition"
            >
              <FileSpreadsheet className="w-4 h-4" />
              {downloading === 'csv' ? 'ডাউনলোড...' : 'CSV (Excel)'}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-3.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 transition"
            >
              <Printer className="w-4 h-4" />
              প্রিন্ট / PDF
            </button>

            <button
              type="button"
              onClick={() =>
                downloadAuthenticatedFile(
                  '/backup/export',
                  `my_cash_backup_${new Date().toISOString().slice(0, 10)}.json`,
                  'json'
                )
              }
              disabled={downloading === 'json'}
              className="h-9 px-3.5 rounded-xl bg-slate-100 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1.5 transition"
            >
              <DatabaseBackup className="w-4 h-4" />
              {downloading === 'json' ? 'ব্যাকআপ...' : 'JSON ব্যাকআপ'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">শুরুর তারিখ</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">শেষ তারিখ</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs"
            />
          </div>
          <div className="col-span-2 sm:col-span-1 flex items-end">
            <button
              type="button"
              onClick={loadData}
              className="w-full h-10 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5" /> রিপোর্ট লোড করুন
            </button>
          </div>
        </div>
      </section>

      {/* Printable Statement Preview */}
      <section className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-5 shadow-soft space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-sm font-bold">স্টেটমেন্ট ({fromDate} → {toDate})</h3>
          <div className="text-xs text-slate-500 dark:text-slate-400 space-x-3 tabular-nums">
            <span>লোন পাওনা: <strong className="text-emerald-600 dark:text-emerald-400"><AmountText value={khata.loan_receivable || 0} /></strong></span>
            <span>দোকান বাকি: <strong className="text-amber-600 dark:text-amber-400"><AmountText value={khata.shop_baki || 0} /></strong></span>
          </div>
        </div>

        {loading ? (
          <p className="text-xs text-slate-400">স্টেটমেন্ট তৈরি হচ্ছে...</p>
        ) : txs.length === 0 ? (
          <p className="text-xs text-slate-400">এই তারিখের মধ্যে কোনো লেনদেন নেই।</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3">তারিখ</th>
                  <th className="py-2.5 pr-3">ধরন</th>
                  <th className="py-2.5 pr-3">খাত / বিবরণ</th>
                  <th className="py-2.5 pr-3">ওয়ালেট</th>
                  <th className="py-2.5 text-right">টাকা</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {txs.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2.5 pr-3 whitespace-nowrap tabular-nums">{String(t.tx_date).slice(0, 10)}</td>
                    <td className="py-2.5 pr-3 font-medium">{t.tx_type}</td>
                    <td className="py-2.5 pr-3">{t.category_bn || t.note || t.party_name || '—'}</td>
                    <td className="py-2.5 pr-3">{t.wallet_name}</td>
                    <td className="py-2.5 text-right font-bold tabular-nums"><AmountText value={t.amount} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Immutable Audit Logs Viewer */}
      <section className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-5 shadow-soft space-y-3 print:hidden">
        <h3 className="text-sm font-bold flex items-center gap-2">
          <History className="w-4 h-4 text-[#064E3B] dark:text-emerald-400" />
          অডিট ট্রেইল (Audit Logs — সর্বশেষ ২৫টি পরিবর্তন)
        </h3>

        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
          {auditLogs.length === 0 ? (
            <p className="text-xs text-slate-400">কোনো অডিট লগ পাওয়া যায়নি।</p>
          ) : (
            auditLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200/80 dark:border-slate-800 p-3 text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold">
                    {log.entity_type} #{log.entity_id} — <span className="uppercase text-emerald-600 dark:text-emerald-400">{log.action}</span>
                  </span>
                  <span className="text-[10px] text-slate-400 tabular-nums">{log.created_at}</span>
                </div>
                {log.new_data && (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {JSON.stringify(log.new_data)}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
