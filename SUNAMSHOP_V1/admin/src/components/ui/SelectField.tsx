import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';

export interface SelectOption {
  value: string | number;
  label: string;
  hint?: string;
}

export function SelectField({
  value,
  onChange,
  options,
  placeholder = 'Select...',
  searchPlaceholder = 'খুঁজুন / Search...',
  icon: LeadingIcon,
  searchable,
  size = 'md',
  disabled = false,
  className = '',
  ariaLabel,
}: {
  value: string | number;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  icon?: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  searchable?: boolean;
  size?: 'sm' | 'md';
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlighted, setHighlighted] = useState(0);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    openUp: boolean;
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const showSearch = searchable ?? options.length > 7;
  const strVal = String(value ?? '');
  const selected = useMemo(
    () => options.find((o) => String(o.value) === strVal) ?? null,
    [options, strVal]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.hint ? o.hint.toLowerCase().includes(q) : false)
    );
  }, [options, query]);

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedHeight = Math.min(280, options.length * 36 + (showSearch ? 48 : 16));
    const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
    setCoords({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left: rect.left,
      width: Math.max(rect.width, 190),
      openUp,
    });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    setQuery('');
    const activeIdx = Math.max(
      0,
      options.findIndex((o) => String(o.value) === strVal)
    );
    setHighlighted(activeIdx);

    const onDocDown = (ev: MouseEvent) => {
      const target = ev.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onScrollOrResize = () => updatePosition();

    document.addEventListener('mousedown', onDocDown);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);

    const timer = window.setTimeout(() => {
      searchRef.current?.focus();
    }, 20);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', onDocDown);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [open]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlighted((h) => Math.min(filtered.length - 1, h + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlighted((h) => Math.max(0, h - 1));
    } else if (e.key === 'Enter' && filtered[highlighted]) {
      e.preventDefault();
      onChange(String(filtered[highlighted].value));
      setOpen(false);
      triggerRef.current?.focus();
    }
  };

  const sizeClass = size === 'sm' ? 'px-2.5 py-1.5 text-xs rounded-xl' : 'px-3 py-2 text-xs rounded-xl';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((p) => !p)}
        onKeyDown={handleKeyDown}
        style={open ? { borderColor: 'var(--ss-accent)' } : undefined}
        className={`w-full inline-flex items-center justify-between gap-2 border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/8 hover:border-slate-500/35 text-left font-medium transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/30 disabled:opacity-50 cursor-pointer ${sizeClass} ${className}`}
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          {LeadingIcon && (
            <LeadingIcon
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: 'var(--ss-accent)' }}
            />
          )}
          <span className={`truncate ${selected ? '' : 'opacity-60'}`}>
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 opacity-60 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 opacity-100' : ''
          }`}
        />
      </button>

      {open &&
        coords &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            onKeyDown={handleKeyDown}
            style={{
              position: 'fixed',
              top: coords.openUp ? undefined : coords.top,
              bottom: coords.openUp ? window.innerHeight - coords.top : undefined,
              left: Math.min(coords.left, window.innerWidth - coords.width - 12),
              width: coords.width,
              backgroundColor: 'var(--ss-card-bg)',
              color: 'var(--ss-text-primary)',
            }}
            className="z-[9999] rounded-xl border border-slate-500/20 shadow-2xl overflow-hidden text-xs"
          >
            {showSearch && (
              <div className="p-2 border-b border-slate-500/12">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 opacity-45 absolute left-2.5 top-2 pointer-events-none" />
                  <input
                    ref={searchRef}
                    type="text"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setHighlighted(0);
                    }}
                    placeholder={searchPlaceholder}
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-slate-500/20 bg-slate-500/5 focus:bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
              </div>
            )}

            <div className="max-h-60 overflow-y-auto ss-thin-scroll p-1.5 space-y-0.5">
              {filtered.length === 0 ? (
                <div className="py-5 text-center opacity-50 text-[11px]">
                  কোনো মিল পাওয়া যায়নি / No matches
                </div>
              ) : (
                filtered.map((opt, idx) => {
                  const isSelected = String(opt.value) === strVal;
                  const isHi = idx === highlighted;
                  return (
                    <button
                      key={`${String(opt.value)}-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHighlighted(idx)}
                      onClick={() => {
                        onChange(String(opt.value));
                        setOpen(false);
                        triggerRef.current?.focus();
                      }}
                      style={
                        isSelected
                          ? {
                              backgroundColor: 'var(--ss-sidebar-active-bg)',
                              color: 'var(--ss-sidebar-active-text)',
                            }
                          : undefined
                      }
                      className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isSelected
                          ? 'font-semibold shadow-2xs'
                          : isHi
                            ? 'bg-slate-500/10'
                            : 'hover:bg-slate-500/8'
                      }`}
                    >
                      <span className="min-w-0 truncate">
                        <span className="block truncate">{opt.label}</span>
                        {opt.hint && (
                          <span className="block text-[10px] opacity-65 truncate">
                            {opt.hint}
                          </span>
                        )}
                      </span>
                      {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
