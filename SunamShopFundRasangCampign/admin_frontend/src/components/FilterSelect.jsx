import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';

export default function FilterSelect({
  value,
  onChange,
  options,
  icon: Icon,
  isActive = false,
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const selected = options.find((opt) => String(opt.value) === String(value)) || options[0];

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`inline-flex w-full sm:w-auto min-h-[40px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold shadow-sm transition-all ${
          isActive
            ? 'border-indigo-300 bg-indigo-50/80 text-indigo-900 hover:bg-indigo-50'
            : open
            ? 'border-slate-400 bg-white text-slate-900'
            : 'border-slate-200 bg-slate-50/80 text-slate-700 hover:border-slate-300 hover:bg-white'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 truncate">
          {Icon && (
            <Icon
              className={`h-3.5 w-3.5 shrink-0 ${
                isActive ? 'text-indigo-600' : 'text-slate-400'
              }`}
            />
          )}
          <span className="truncate">{selected?.label}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-slate-900' : 'text-slate-400'
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 z-40 mt-1.5 min-w-[210px] w-full sm:w-auto overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-[0_16px_40px_-10px_rgba(15,23,42,0.18)] ring-1 ring-slate-900/5"
        >
          <div className="max-h-64 overflow-y-auto space-y-0.5">
            {options.map((opt) => {
              const active = String(opt.value) === String(value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                    active
                      ? 'bg-slate-900 font-bold text-white'
                      : 'font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-amber-300" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

