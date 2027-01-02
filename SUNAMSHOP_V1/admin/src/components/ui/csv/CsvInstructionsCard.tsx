interface CsvInstructionsCardProps {
  isBn: boolean;
  instructions: { col: string; required?: boolean; note: string }[];
  requiredCount: number;
  optionalCount: number;
}

export function CsvInstructionsCard({
  isBn,
  instructions,
  requiredCount,
  optionalCount,
}: CsvInstructionsCardProps) {
  return (
    <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold">
            {isBn ? 'কলাম নির্দেশিকা (Column Mapping)' : 'CSV Column Instructions'}
          </h2>
          <p className="text-[11px] opacity-55">
            {isBn
              ? 'সঠিক ইমপোর্টের জন্য নিচের কলামের নাম ও ফরম্যাট অনুসরণ করুন'
              : 'Follow exact header names in row 1 for accurate matching'}
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-semibold">
          <span className="px-2 py-0.5 rounded-full bg-rose-500/12 text-rose-700 border border-rose-500/20 ss-num">
            {requiredCount} {isBn ? 'বাধ্যতামূলক' : 'Required'}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-slate-500/10 opacity-75 ss-num">
            {optionalCount} {isBn ? 'ঐচ্ছিক' : 'Optional'}
          </span>
        </div>
      </div>

      <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
            <tr>
              <th className="py-2.5 px-3 font-bold w-10">#</th>
              <th className="py-2.5 px-3 font-bold">{isBn ? 'কলামের নাম' : 'Column Name'}</th>
              <th className="py-2.5 px-3 font-bold">{isBn ? 'ধরন' : 'Rule'}</th>
              <th className="py-2.5 px-3 font-bold">{isBn ? 'বিবরণ' : 'Instruction'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {instructions.map((item, idx) => (
              <tr
                key={item.col}
                className="even:bg-slate-500/[0.025] hover:bg-slate-500/5 transition-colors"
              >
                <td className="py-2.5 px-3 opacity-55 ss-num">{idx + 1}</td>
                <td className="py-2.5 px-3 whitespace-nowrap">
                  <code className="px-2 py-0.5 rounded-md bg-slate-500/10 font-mono text-[11px] font-semibold">
                    {item.col}
                  </code>
                </td>
                <td className="py-2.5 px-3 whitespace-nowrap">
                  {item.required ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-rose-500/12 text-rose-700 border border-rose-500/20 text-[10px] font-bold uppercase">
                      {isBn ? 'বাধ্যতামূলক' : 'Required'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-500/8 opacity-65 text-[10px] font-medium">
                      {isBn ? 'ঐচ্ছিক' : 'Optional'}
                    </span>
                  )}
                </td>
                <td className="py-2.5 px-3 opacity-80">{item.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
