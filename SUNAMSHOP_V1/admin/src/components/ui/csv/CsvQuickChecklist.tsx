export function formatCsvFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function CsvQuickChecklist({
  isBn,
  requiredCount,
}: {
  isBn: boolean;
  requiredCount: number;
}) {
  return (
    <div className="pt-2 border-t border-slate-500/12 grid grid-cols-3 gap-2 text-[11px]">
      <div className="rounded-xl bg-slate-500/5 p-2.5">
        <span className="font-bold opacity-80 block">
          1. {isBn ? 'টেমপ্লেট' : 'Template'}
        </span>
        <span className="opacity-55">{isBn ? 'নমুনা ডাউনলোড করুন' : 'Download CSV'}</span>
      </div>
      <div className="rounded-xl bg-slate-500/5 p-2.5">
        <span className="font-bold opacity-80 block">
          2. {isBn ? 'তথ্য পূরণ' : 'Prepare'}
        </span>
        <span className="opacity-55">
          {requiredCount} {isBn ? 'বাধ্যতামূলক কলাম' : 'required fields'}
        </span>
      </div>
      <div className="rounded-xl bg-slate-500/5 p-2.5">
        <span className="font-bold opacity-80 block">3. {isBn ? 'ইমপোর্ট' : 'Import'}</span>
        <span className="opacity-55">{isBn ? 'অটো ভ্যালিডেশন' : 'Auto validated'}</span>
      </div>
    </div>
  );
}
