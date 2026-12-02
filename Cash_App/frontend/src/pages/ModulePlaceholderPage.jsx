import { Layers } from 'lucide-react';

export default function ModulePlaceholderPage({ title, phase, description }) {
  return (
    <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
      <div className="mx-auto w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
        <Layers className="w-6 h-6" />
      </div>
      <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/15 text-indigo-400">
        {phase}
      </span>
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">{description}</p>
    </div>
  );
}
