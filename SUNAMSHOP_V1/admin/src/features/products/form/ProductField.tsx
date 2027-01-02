import { useId } from 'react';

interface ProductFieldProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
}

export function ProductField({
  label,
  value,
  onChange,
  type = 'text',
  required = false,
  placeholder,
}: ProductFieldProps) {
  const inputId = useId();
  return (
    <div>
      <label htmlFor={inputId} className="block text-xs font-semibold opacity-75 mb-1.5">
        {label}
      </label>
      <input
        id={inputId}
        name={inputId}
        type={type}
        step={type === 'number' ? 'any' : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        placeholder={placeholder}
        className={`w-full px-3 py-2 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl focus:outline-none ${
          type === 'number' ? 'ss-num' : ''
        }`}
      />
    </div>
  );
}
