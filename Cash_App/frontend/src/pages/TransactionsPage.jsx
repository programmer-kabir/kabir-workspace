import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CreditCard,
  Edit3,
  Image as ImageIcon,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest, fetchProtectedReceiptBlobUrl } from '../api/client';
import AmountText from '../components/common/AmountText';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const TYPE_LABELS = {
  income: { label: 'আয়', sign: '+', cls: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/15' },
  expense: { label: 'খরচ', sign: '-', cls: 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/15' },
  fee: { label: 'চার্জ/ফি', sign: '-', cls: 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/15' },
  transfer: { label: 'ট্রান্সফার', sign: '⇄ ', cls: 'text-sky-700 dark:text-sky-400 bg-sky-50 dark:bg-sky-500/15' },
  card_bill_pay: { label: 'কার্ড বিল', sign: '-', cls: 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/15' },
  loan_given: { label: 'লোন/পাওনা', sign: '-', cls: 'text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/15' },
};

export default function TransactionsPage({ refreshTrigger, onOpenNew, onEditTx }) {
  const { wallets, categories, refreshWallets } = useAuth();
  const { language } = useLanguage();

  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({ total_income: 0, total_expense: 0, net_cashflow: 0, total_count: 0 });
  const [loading, setLoading] = useState(true);

  const [typeFilter, setTypeFilter] = useState('all');
  const [walletFilter, setWalletFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [selectedTx, setSelectedTx] = useState(null);
  const [receiptUrl, setReceiptUrl] = useState('');
  const [receiptErr, setReceiptErr] = useState('');
  const [deleting, setDeleting] = useState(false);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== 'all') params.set('type', typeFilter);
      if (walletFilter) params.set('wallet_id', walletFilter);
      if (categoryFilter) params.set('category_id', categoryFilter);
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      if (search.trim()) params.set('search', search.trim());
      params.set('limit', '50');

      const res = await apiRequest(`/transactions?${params.toString()}`);
      setItems(res.data.transactions || []);
      setSummary(res.data.summary || { total_income: 0, total_expense: 0, net_cashflow: 0, total_count: 0 });
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [typeFilter, walletFilter, categoryFilter, fromDate, toDate, search]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions, refreshTrigger]);

  useEffect(() => {
    let activeUrl = '';
    setReceiptUrl('');
    setReceiptErr('');
    if (selectedTx?.receipt_filename) {
      fetchProtectedReceiptBlobUrl(selectedTx.receipt_filename)
        .then((url) => {
          activeUrl = url;
          setReceiptUrl(url);
        })
        .catch((e) => setReceiptErr(e.message));
    }
    return () => {
      if (activeUrl) URL.revokeObjectURL(activeUrl);
    };
  }, [selectedTx]);

  const handleDelete = async (tx) => {
    setDeleting(true);
    try {
      await apiRequest(`/transactions/${tx.id}`, { method: 'DELETE' });
      setSelectedTx(null);
      await Promise.all([refreshWallets(), loadTransactions()]);
    } finally {
      setDeleting(false);
    }
  };

  const grouped = items.reduce((acc, tx) => {
    const day = (tx.tx_date || '').slice(0, 10) || 'অন্যান্য';
    if (!acc[day]) acc[day] = [];
    acc[day].push(tx);
    return acc;
  }, {});

  return (
    <div className="space-y-5">
      {/* Top Summary Bar */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-4 shadow-soft">
          <div className="text-xs text-slate-500 dark:text-slate-400">মোট আয়</div>
          <div className="text-lg sm:text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            +<AmountText value={summary.total_income} />
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-4 shadow-soft">
          <div className="text-xs text-slate-500 dark:text-slate-400">মোট খরচ</div>
          <div className="text-lg sm:text-xl font-extrabold text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
            -<AmountText value={summary.total_expense} />
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-4 shadow-soft">
          <div className="text-xs text-slate-500 dark:text-slate-400">নেট ক্যাশফ্লো</div>
          <div className={`text-lg sm:text-xl font-extrabold mt-1 tabular-nums ${summary.net_cashflow >= 0 ? 'text-[#064E3B] dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            <AmountText value={summary.net_cashflow} />
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-4 shadow-soft space-y-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="নোট, ক্যাটাগরি বা ওয়ালেট খুঁজুন..."
              className="w-full h-10 pl-10 pr-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>
          <button
            type="button"
            onClick={() => onOpenNew('expense')}
            className="h-10 px-4 rounded-xl bg-[#064E3B] hover:bg-[#047857] dark:bg-emerald-500 text-white dark:text-slate-950 font-bold text-xs flex items-center gap-1.5 shrink-0 transition"
          >
            <Plus className="w-4 h-4" />
            নতুন এন্ট্রি
          </button>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {[
            { id: 'all', label: 'সব' },
            { id: 'expense_all', label: 'খরচ' },
            { id: 'income', label: 'আয়' },
            { id: 'transfer', label: 'ট্রান্সফার' },
            { id: 'card_bill_pay', label: 'কার্ড বিল' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setTypeFilter(f.id)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold shrink-0 transition ${
                typeFilter === f.id
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-[#0B0F14] text-slate-500 dark:text-slate-400'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <select
            value={walletFilter}
            onChange={(e) => setWalletFilter(e.target.value)}
            className="h-9 px-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs"
          >
            <option value="">সব ওয়ালেট</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 px-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs"
          >
            <option value="">সব ক্যাটাগরি</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{language === 'en' ? c.name_en : c.name_bn}</option>
            ))}
          </select>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="h-9 px-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="h-9 px-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs"
          />
        </div>
      </div>

      {/* Date-grouped Transaction List */}
      {loading ? (
        <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-8 text-center text-xs text-slate-400">
          লেনদেন লোড হচ্ছে...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-8 text-center space-y-2 shadow-soft">
          <div className="text-sm font-bold">এখনো কোনো লেনদেন নেই</div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            নতুন এন্ট্রি বাটনে ট্যাপ করে প্রথম আয় বা খরচ যোগ করুন।
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(grouped).map(([dateKey, rows]) => (
            <div key={dateKey} className="space-y-1.5">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400 px-1 tabular-nums">{dateKey}</div>
              <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 shadow-soft overflow-hidden">
                {rows.map((tx) => {
                  const meta = TYPE_LABELS[tx.tx_type] || { label: tx.tx_type, sign: '', cls: 'text-slate-600 bg-slate-100' };
                  const catName = language === 'en' ? tx.category_name_en : tx.category_name_bn;
                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => setSelectedTx(tx)}
                      className="w-full text-left px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 flex items-center justify-between gap-3 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${meta.cls}`}>
                          {tx.tx_type === 'income' ? (
                            <ArrowDownLeft className="w-4 h-4" />
                          ) : tx.tx_type === 'transfer' ? (
                            <ArrowLeftRight className="w-4 h-4" />
                          ) : tx.tx_type === 'card_bill_pay' ? (
                            <CreditCard className="w-4 h-4" />
                          ) : (
                            <ArrowUpRight className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold truncate flex items-center gap-1.5">
                            <span>{catName || meta.label}</span>
                            {tx.party_name && (
                              <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">• {tx.party_name}</span>
                            )}
                            {tx.receipt_filename && <ImageIcon className="w-3.5 h-3.5 text-sky-500 shrink-0" />}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {tx.wallet_name}
                            {tx.to_wallet_name ? ` → ${tx.to_wallet_name}` : ''}
                            {tx.note ? ` • ${tx.note}` : ''}
                            {tx.foreign_amount ? ` (${tx.foreign_amount} ${tx.foreign_currency})` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className={`text-sm font-extrabold tabular-nums ${tx.tx_type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : tx.tx_type === 'transfer' ? 'text-sky-600 dark:text-sky-400' : 'text-rose-600 dark:text-rose-400'}`}>
                          {meta.sign}<AmountText value={tx.amount} />
                        </div>
                        {tx.fee_amount > 0 && (
                          <div className="text-[10px] text-slate-400 tabular-nums">ফি: <AmountText value={tx.fee_amount} /></div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail Drawer / Modal */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-elevated">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">লেনদেনের বিস্তারিত</h3>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200/80 dark:border-slate-800 p-4 space-y-2.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 dark:text-slate-400">পরিমাণ</span>
                <span className="text-lg font-extrabold tabular-nums"><AmountText value={selectedTx.amount} showDecimals /></span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">ধরন</span>
                <span className="font-semibold">{TYPE_LABELS[selectedTx.tx_type]?.label || selectedTx.tx_type}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">ওয়ালেট</span>
                <span className="font-semibold">{selectedTx.wallet_name}{selectedTx.to_wallet_name ? ` → ${selectedTx.to_wallet_name}` : ''}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">তারিখ</span>
                <span className="tabular-nums">{selectedTx.tx_date}</span>
              </div>
              {selectedTx.note && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                  নোট: {selectedTx.note}
                </div>
              )}
            </div>

            {selectedTx.receipt_filename && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">সংযুক্ত রসিদ</div>
                {receiptErr ? (
                  <p className="text-xs text-rose-500">{receiptErr}</p>
                ) : receiptUrl ? (
                  <img
                    src={receiptUrl}
                    alt="Receipt"
                    className="w-full max-h-56 object-contain rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F14]"
                  />
                ) : (
                  <p className="text-xs text-slate-400">ছবি লোড হচ্ছে...</p>
                )}
              </div>
            )}

            <div className="flex gap-3 pt-1">
              {['income', 'expense', 'card_bill_pay'].includes(selectedTx.tx_type) && (
                <button
                  type="button"
                  onClick={() => {
                    const tx = selectedTx;
                    setSelectedTx(null);
                    onEditTx(tx);
                  }}
                  className="flex-1 h-11 rounded-xl bg-[#064E3B] hover:bg-[#047857] dark:bg-emerald-500 text-white dark:text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <Edit3 className="w-4 h-4" />
                  এডিট করুন
                </button>
              )}
              <button
                type="button"
                disabled={deleting}
                onClick={() => handleDelete(selectedTx)}
                className="flex-1 h-11 rounded-xl bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                {deleting ? 'মুছছে...' : 'সফট ডিলিট'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
