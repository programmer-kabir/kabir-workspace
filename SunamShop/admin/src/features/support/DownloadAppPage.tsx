import { Smartphone } from 'lucide-react';

export function DownloadAppPage() {
  return (
    <div className="max-w-xl mx-auto bg-white rounded-xl border border-slate-200 shadow-sm p-6 text-center space-y-4">
      <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center mx-auto">
        <Smartphone className="w-6 h-6" />
      </div>
      <h1 className="text-lg font-bold text-slate-800">SunamShop ERP App</h1>
      <p className="text-xs text-slate-600">
        Install on your phone or computer. Use your existing login (`admin@sunamshop`).
      </p>
      <p className="text-[11px] text-slate-500">
        Use Chrome/Edge menu → &quot;Install SunamShop ERP&quot; once served over HTTPS or localhost.
      </p>
    </div>
  );
}
