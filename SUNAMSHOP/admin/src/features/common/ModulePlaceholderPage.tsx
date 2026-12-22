import { useLocation } from 'react-router-dom';
import { Layers } from 'lucide-react';

export function ModulePlaceholderPage({
  title,
  stepLabel,
}: {
  title: string;
  stepLabel: string;
}) {
  const location = useLocation();

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-lg font-bold text-slate-800 flex items-center gap-2">
          <Layers className="w-5 h-5 text-sky-600" />
          {title}
        </h1>
        <span className="px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 text-xs font-medium">
          Scheduled: {stepLabel}
        </span>
      </div>
      <p className="text-xs text-slate-600">
        Route <code className="px-1.5 py-0.5 rounded bg-slate-100">{location.pathname + location.search}</code>{' '}
        is wired in the Step 1 Admin Shell and protected by RBAC. Full CRUD &amp; API endpoints will be implemented in {stepLabel}.
      </p>
    </div>
  );
}
