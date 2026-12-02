import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, ChevronRight, HandCoins, Plus, Search, Store, UserPlus, Users, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import AmountText from '../components/common/AmountText';

export default function LoansAndBakiPage({ onSelectParty, onOpenVaults }) {
  const [subTab, setSubTab] = useState('person');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [parties, setParties] = useState([]);
  const [summary, setSummary] = useState({
    loan_receivable: 0,
    loan_payable: 0,
    shop_baki: 0,
    shop_advance: 0,
    customer_due: 0,
  });
  const [loading, setLoading] = useState(true);

  const [newOpen, setNewOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newShopCat, setNewShopCat] = useState('মুদি দোকান');
  const [creating, setCreating] = useState(false);

  const loadParties = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ type: subTab, status: statusFilter });
      if (search.trim()) params.set('search', search.trim());
      const res = await apiRequest(`/parties?${params.toString()}`);
      setParties(res.data.parties || []);
      setSummary(res.data.summary || {});
    } catch {
      setParties([]);
    } finally {
      setLoading(false);
    }
  }, [subTab, statusFilter, search]);

  useEffect(() => {
    loadParties();
  }, [loadParties]);

  const handleCreateParty = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await apiRequest('/parties', {
        method: 'POST',
        body: JSON.stringify({
          party_type: subTab,
          name: newName,
          phone: newPhone,
          shop_category: subTab === 'shop' ? newShopCat : null,
        }),
      });
      setNewName('');
      setNewPhone('');
      setNewOpen(false);
      await loadParties();
      if (res.data?.id) onSelectParty(res.data.id);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-4 shadow-soft">
          <div className="text-xs text-slate-500 dark:text-slate-400">আমি পামু (লোন)</div>
          <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            +<AmountText value={summary.loan_receivable} />
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-4 shadow-soft">
          <div className="text-xs text-slate-500 dark:text-slate-400">আমার দেনা (লোন)</div>
          <div className="text-xl font-extrabold text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
            -<AmountText value={summary.loan_payable} />
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-4 shadow-soft">
          <div className="text-xs text-slate-500 dark:text-slate-400">দোকানের মোট বাকি</div>
          <div className="text-xl font-extrabold text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
            -<AmountText value={summary.shop_baki} />
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-4 shadow-soft">
          <div className="text-xs text-slate-500 dark:text-slate-400">দোকানে অগ্রিম জমা</div>
          <div className="text-xl font-extrabold text-sky-600 dark:text-sky-400 mt-1 tabular-nums">
            +<AmountText value={summary.shop_advance} />
          </div>
        </div>
      </div>

      {/* Segmented Tabs + EMI Shortcut */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex gap-1 p-1 rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 shadow-soft">
          {[
            { id: 'person', label: 'ব্যক্তি লোন', icon: HandCoins },
            { id: 'shop', label: 'দোকান বাকি', icon: Store },
            { id: 'customer', label: 'কাস্টমার বাকি', icon: Users },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`h-9 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                  active
                    ? 'bg-[#064E3B] dark:bg-emerald-500 text-white dark:text-slate-950 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenVaults}
          className="text-xs text-[#064E3B] dark:text-emerald-400 hover:underline font-semibold"
        >
          EMI কিস্তি ও বিল দেখুন →
        </button>
      </div>

      {/* Search & Filter Container */}
      <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-4 shadow-soft space-y-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={subTab === 'shop' ? 'দোকানের নাম খুঁজুন...' : 'নাম বা মোবাইল নম্বর খুঁজুন...'}
              className="w-full h-10 pl-10 pr-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>
          <button
            type="button"
            onClick={() => setNewOpen(true)}
            className="h-10 px-4 rounded-xl bg-[#064E3B] hover:bg-[#047857] dark:bg-emerald-500 text-white dark:text-slate-950 font-bold text-xs flex items-center gap-1.5 shrink-0 transition"
          >
            <Plus className="w-4 h-4" />
            {subTab === 'shop' ? 'নতুন দোকান' : subTab === 'customer' ? 'নতুন কাস্টমার' : 'নতুন ব্যক্তি'}
          </button>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {[
            { id: 'all', label: 'সব' },
            { id: 'active', label: 'চলমান' },
            { id: 'receivable', label: subTab === 'shop' ? 'বাকি আছে' : 'পামু' },
            { id: 'payable', label: subTab === 'shop' ? 'অগ্রিম জমা' : 'দেনা' },
            { id: 'overdue', label: 'Overdue' },
            { id: 'cleared', label: 'ক্লিয়ার্ড' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold shrink-0 transition ${
                statusFilter === f.id
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-[#0B0F14] text-slate-500 dark:text-slate-400 hover:bg-slate-200/70'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Parties List */}
      {loading ? (
        <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-8 text-center text-xs text-slate-400">
          তালিকা লোড হচ্ছে...
        </div>
      ) : parties.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-8 text-center space-y-2 shadow-soft">
          <div className="text-sm font-bold">এখনো কোনো খাতা নেই</div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            উপরের `+ {subTab === 'shop' ? 'নতুন দোকান' : 'নতুন ব্যক্তি'}` বাটনে ক্লিক করে খাতা খুলুন।
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 shadow-soft overflow-hidden">
          {parties.map((p) => {
            const bal = Number(p.net_balance || 0);
            const isShop = p.party_type === 'shop';
            const badgeText =
              bal === 0 ? 'ক্লিয়ার্ড' : isShop ? (bal > 0 ? 'বাকি' : 'অগ্রিম') : bal > 0 ? 'পামু' : 'দেনা';
            const amtColor =
              bal === 0
                ? 'text-slate-400'
                : isShop
                ? bal > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-sky-600 dark:text-sky-400'
                : bal > 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400';

            const initial = (p.name || '?').trim().slice(0, 1).toUpperCase();

            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectParty(p.id)}
                className="w-full text-left px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 flex items-center justify-between gap-3 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-xl font-bold text-sm flex items-center justify-center shrink-0 ${
                    isShop
                      ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400'
                      : 'bg-emerald-50 dark:bg-emerald-500/15 text-[#064E3B] dark:text-emerald-400'
                  }`}>
                    {initial}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold flex items-center gap-2">
                      <span className="truncate">{p.name}</span>
                      {p.is_overdue && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[10px] font-semibold flex items-center gap-0.5 shrink-0">
                          <AlertCircle className="w-3 h-3" /> Overdue
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {p.shop_category ? `${p.shop_category} • ` : ''}
                      {p.phone ? `${p.phone} • ` : ''}
                      {p.entry_count}টি এন্ট্রি
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="text-right">
                    <div className={`text-sm font-extrabold tabular-nums ${amtColor}`}>
                      <AmountText value={Math.abs(bal)} />
                    </div>
                    <div className="text-[11px] font-medium text-slate-400">{badgeText}</div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* New Party Modal */}
      {newOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateParty}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-elevated"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#064E3B] dark:text-emerald-400" />
                {subTab === 'shop' ? 'নতুন দোকানের খাতা' : subTab === 'customer' ? 'নতুন কাস্টমার' : 'নতুন ব্যক্তির খাতা'}
              </h3>
              <button
                type="button"
                onClick={() => setNewOpen(false)}
                className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">নাম</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={subTab === 'shop' ? 'যেমন: বিসমিল্লাহ স্টোর' : 'যেমন: রহিম ভাই'}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">মোবাইল নম্বর (ঐচ্ছিক)</label>
                <input
                  type="text"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm"
                />
              </div>
              {subTab === 'shop' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">দোকানের ধরন</label>
                  <select
                    value={newShopCat}
                    onChange={(e) => setNewShopCat(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm"
                  >
                    <option value="মুদি দোকান">মুদি দোকান</option>
                    <option value="হোটেল ও চা-নাস্তা">হোটেল ও চা-নাস্তা</option>
                    <option value="ফার্মেসি">ফার্মেসি</option>
                    <option value="অন্যান্য">অন্যান্য</option>
                  </select>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={creating}
              className="w-full h-11 rounded-xl bg-[#064E3B] hover:bg-[#047857] dark:bg-emerald-500 text-white dark:text-slate-950 font-bold text-sm"
            >
              {creating ? 'তৈরি হচ্ছে...' : 'খাতা খুলুন'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
