import React, { useState } from 'react';
import { Bell, Search, RefreshCw } from 'lucide-react';

interface HeaderProps {
  title: string;
  onQuickSearch?: (query: string) => void;
  onRefresh?: () => void;
  pendingSourcingCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  onQuickSearch,
  onRefresh,
  pendingSourcingCount = 0,
}) => {
  const [searchText, setSearchText] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onQuickSearch) {
      onQuickSearch(searchText.trim());
    }
  };

  return (
    <header className="h-16 bg-white border-b border-gray-200 px-6 sm:px-8 flex items-center justify-between flex-shrink-0 print:hidden">
      <div>
        <h1 className="text-lg sm:text-xl font-bold text-gray-900 leading-tight">{title}</h1>
        <p className="text-xs text-gray-500">সুনামগঞ্জ সদর সেন্ট্রাল হাব অপারেশনস</p>
      </div>

      <div className="flex items-center gap-3 sm:gap-4">
        <form onSubmit={handleSubmit} className="relative hidden md:block">
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="অর্ডার নম্বর বা কাস্টমার ফোন..."
            className="w-64 pl-9 pr-4 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-emerald-500"
          />
          <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
        </form>

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            className="p-2 text-gray-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition"
            title="ডাটা রিফ্রেশ করুন"
          >
            <RefreshCw size={17} />
          </button>
        )}

        <div className="relative p-2 text-gray-500 rounded-lg" title="সোর্সিং ও অর্ডার অ্যালার্ট">
          <Bell size={18} />
          {pendingSourcingCount > 0 && (
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 absolute top-1.5 right-1.5 ring-2 ring-white" />
          )}
        </div>

        <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-gray-200">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-semibold text-gray-700">সিস্টেম একটিভ</span>
        </div>
      </div>
    </header>
  );
};
