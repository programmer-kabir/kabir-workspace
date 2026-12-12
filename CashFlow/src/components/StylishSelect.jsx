import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronDown,
  Check,
  Utensils,
  Car,
  Receipt,
  ShoppingBag,
  Coffee,
  CupSoda,
  Film,
  PartyPopper,
  MoreHorizontal,
  Briefcase,
  TrendingUp,
  Laptop,
  Gift,
  PlusCircle,
  Tags,
  Banknote,
  Smartphone,
  Zap,
  Building2,
  Store,
  Calendar,
  Globe,
  Sun,
  Moon,
  Landmark,
  CreditCard,
  Wallet,
  PiggyBank
} from 'lucide-react';

const ICON_MAP = {
  Utensils,
  Car,
  Receipt,
  ShoppingBag,
  Coffee,
  CupSoda,
  Film,
  PartyPopper,
  MoreHorizontal,
  Briefcase,
  TrendingUp,
  Laptop,
  Gift,
  PlusCircle,
  Tags,
  Banknote,
  Smartphone,
  Zap,
  Building2,
  Store,
  Calendar,
  Globe,
  Sun,
  Moon,
  Landmark,
  CreditCard,
  Wallet,
  PiggyBank
};

const ACCENT_STYLES = {
  emerald: {
    triggerOpen: 'border-emerald-500 ring-2 ring-emerald-500/25 shadow-sm shadow-emerald-500/10',
    triggerHover: 'hover:border-emerald-400/70 dark:hover:border-emerald-500/50',
    chevronOpen: 'text-emerald-600 dark:text-emerald-400',
    defaultIconBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    menuBorder: 'border-emerald-200/80 dark:border-emerald-500/25 shadow-emerald-950/15',
    optionSelected: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 font-bold',
    checkColor: 'text-emerald-600 dark:text-emerald-400',
    modeBadge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
  },
  rose: {
    triggerOpen: 'border-rose-500 ring-2 ring-rose-500/25 shadow-sm shadow-rose-500/10',
    triggerHover: 'hover:border-rose-400/70 dark:hover:border-rose-500/50',
    chevronOpen: 'text-rose-600 dark:text-rose-400',
    defaultIconBg: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
    menuBorder: 'border-rose-200/80 dark:border-rose-500/25 shadow-rose-950/15',
    optionSelected: 'bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-500/30 font-bold',
    checkColor: 'text-rose-600 dark:text-rose-400',
    modeBadge: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25'
  },
  amber: {
    triggerOpen: 'border-amber-500 ring-2 ring-amber-500/25 shadow-sm shadow-amber-500/10',
    triggerHover: 'hover:border-amber-400/70 dark:hover:border-amber-500/50',
    chevronOpen: 'text-amber-600 dark:text-amber-400',
    defaultIconBg: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    menuBorder: 'border-amber-200/80 dark:border-amber-500/25 shadow-amber-950/15',
    optionSelected: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 font-bold',
    checkColor: 'text-amber-600 dark:text-amber-400',
    modeBadge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25'
  },
  sky: {
    triggerOpen: 'border-sky-500 ring-2 ring-sky-500/25 shadow-sm shadow-sky-500/10',
    triggerHover: 'hover:border-sky-400/70 dark:hover:border-sky-500/50',
    chevronOpen: 'text-sky-600 dark:text-sky-400',
    defaultIconBg: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
    menuBorder: 'border-sky-200/80 dark:border-sky-500/25 shadow-sky-950/15',
    optionSelected: 'bg-sky-500/15 text-sky-800 dark:text-sky-300 border border-sky-500/30 font-bold',
    checkColor: 'text-sky-600 dark:text-sky-400',
    modeBadge: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25'
  },
  indigo: {
    triggerOpen: 'border-indigo-500 ring-2 ring-indigo-500/25 shadow-sm shadow-indigo-500/10',
    triggerHover: 'hover:border-indigo-400/70 dark:hover:border-indigo-500/50',
    chevronOpen: 'text-indigo-600 dark:text-indigo-400',
    defaultIconBg: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
    menuBorder: 'border-indigo-200/80 dark:border-indigo-500/25 shadow-indigo-950/15',
    optionSelected: 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-300 border border-indigo-500/30 font-bold',
    checkColor: 'text-indigo-600 dark:text-indigo-400',
    modeBadge: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/25'
  }
};

const StylishSelect = ({
  value,
  onChange,
  options = [],
  accentColor = 'emerald',
  placeholder = 'Select an option',
  modeLabel = '',
  className = '',
  compact = false
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [openUpwards, setOpenUpwards] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef(null);

  const style = ACCENT_STYLES[accentColor] || ACCENT_STYLES.emerald;
  const selectedOption = options.find((o) => o.value === value);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleToggle = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        if (containerRef.current && typeof window !== 'undefined') {
          const rect = containerRef.current.getBoundingClientRect();
          const spaceBelow = window.innerHeight - rect.bottom;
          setOpenUpwards(spaceBelow < 240 && rect.top > 240);
        }
        const idx = options.findIndex((o) => o.value === value);
        setHighlightedIndex(idx >= 0 ? idx : 0);
      }
      return next;
    });
  };

  const handleSelect = (opt) => {
    if (opt.disabled) return;
    onChange && onChange(opt.value);
    setIsOpen(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!isOpen) {
        handleToggle();
      } else if (highlightedIndex >= 0 && options[highlightedIndex]) {
        handleSelect(options[highlightedIndex]);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        handleToggle();
        return;
      }
      setHighlightedIndex((prev) => {
        let next = prev + 1;
        while (next < options.length && options[next]?.disabled) next++;
        return next < options.length ? next : prev;
      });
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        handleToggle();
        return;
      }
      setHighlightedIndex((prev) => {
        let next = prev - 1;
        while (next >= 0 && options[next]?.disabled) next--;
        return next >= 0 ? next : prev;
      });
    }
  };

  const renderOptionIcon = (opt) => {
    const IconComp = opt?.icon ? ICON_MAP[opt.icon] || Tags : null;
    if (!IconComp) return null;

    if (opt.color) {
      return (
        <span
          className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0 shadow-2xs"
          style={{
            backgroundColor: `${opt.color}20`,
            color: opt.color
          }}
        >
          <IconComp className="w-3.5 h-3.5 stroke-[2.2]" />
        </span>
      );
    }

    return (
      <span className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${style.defaultIconBg}`}>
        <IconComp className="w-3.5 h-3.5 stroke-[2.2]" />
      </span>
    );
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {/* Trigger Button */}
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={handleToggle}
        onKeyDown={handleKeyDown}
        className={`w-full flex items-center justify-between gap-2.5 ${
          compact ? 'px-3 py-2 rounded-xl text-xs' : 'px-3.5 py-2.5 rounded-2xl text-sm'
        } bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.09] text-slate-900 dark:text-slate-100 font-semibold transition-all duration-200 cursor-pointer shadow-2xs ${
          isOpen ? style.triggerOpen : style.triggerHover
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {selectedOption ? (
            <>
              {renderOptionIcon(selectedOption)}
              <span className="truncate text-left">{selectedOption.label}</span>
            </>
          ) : (
            <span className="text-slate-400 dark:text-slate-500 truncate">{placeholder}</span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {modeLabel && (
            <span className={`hidden xs:inline-flex text-[10px] font-bold px-2 py-0.5 rounded-full border ${style.modeBadge}`}>
              {modeLabel}
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
              isOpen ? `rotate-180 ${style.chevronOpen}` : ''
            }`}
          />
        </div>
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          role="listbox"
          className={`absolute left-0 right-0 z-50 rounded-2xl bg-white/95 dark:bg-[#0f172a]/95 backdrop-blur-xl border shadow-2xl overflow-hidden animate-fadeIn ${
            openUpwards ? 'bottom-full mb-2' : 'top-full mt-2'
          } ${style.menuBorder}`}
        >
          <div className="max-h-60 overflow-y-auto p-1.5 space-y-1">
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightedIndex;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={opt.disabled}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => handleSelect(opt)}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-left transition-all duration-150 ${
                    compact ? 'text-xs' : 'text-sm'
                  } ${
                    opt.disabled
                      ? 'opacity-40 cursor-not-allowed'
                      : isSelected
                      ? style.optionSelected
                      : isHighlighted
                      ? 'bg-slate-100 dark:bg-white/[0.07] text-slate-900 dark:text-white cursor-pointer'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-white/[0.06] cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {renderOptionIcon(opt)}
                    <div className="min-w-0">
                      <span className="block truncate">{opt.label}</span>
                      {opt.sublabel && (
                        <span className="block text-[10px] text-slate-400 font-mono truncate">
                          {opt.sublabel}
                        </span>
                      )}
                    </div>
                  </div>

                  {isSelected && (
                    <Check className={`w-4 h-4 stroke-[2.8] shrink-0 ${style.checkColor}`} />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default StylishSelect;
