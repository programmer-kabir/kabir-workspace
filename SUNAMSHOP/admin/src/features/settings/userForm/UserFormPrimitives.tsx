import React from 'react';

export interface RoleOption {
  id: number;
  name: string;
  display_name: string;
}

export interface LocationOption {
  id: number;
  location_id: string;
  name: string;
}

export function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
      <div className="flex items-center gap-2 text-xs font-bold text-slate-800 border-b border-slate-500/12 pb-2.5">
        <Icon className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
        <span>{title}</span>
      </div>
      {children}
    </div>
  );
}

export function Field({
  label,
  value,
  onChange,
  type = 'text',
  required = false,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="block text-[11px] font-semibold text-slate-600 mb-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        placeholder={placeholder}
        className="w-full px-3 py-2 text-xs border border-slate-500/20 rounded-xl bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
      />
    </div>
  );
}
