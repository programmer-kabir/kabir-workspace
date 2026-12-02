import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Check, Copy, Phone, Plus, Trash2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import AmountText from '../components/common/AmountText';
import LedgerActionModal from '../components/modals/LedgerActionModal';
import { useAuth } from '../context/AuthContext';

const ENTRY_LABELS = {
  loan_given: { label: 'লোন দিলাম', cls: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/15' },
  loan_taken: { label: 'লোন আনলাম', cls: 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/15' },
  repay_received: { label: 'ফেরত পেলাম', cls: 'text-sky-700 dark:text-sky-400 bg-sky-50 dark:bg-sky-500/15' },
  repay_paid: { label: 'ফেরত দিলাম', cls: 'text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/15' },
  baki_added: { label: 'বাকি খেলাম', cls: 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/15' },
  baki_paid: { label: 'বাকি শোধ', cls: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/15' },
  shop_advance: { label: 'অগ্রিম জমা', cls: 'text-sky-700 dark:text-sky-400 bg-sky-50 dark:bg-sky-500/15' },
  customer_baki_added: { label: 'কাস্টমার বাকি', cls: 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/15' },
  customer_baki_paid: { label: 'কাস্টমার জমা', cls: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/15' },
  discount_waived: { label: 'ছাড়', cls: 'text-purple-700 dark:text-purple-400 bg-purple-50 dark:bg-purple-500/15' },
  payable_waived: { label: 'দেনা মাফ', cls: 'text-purple-700 dark:text-purple-400 bg-purple-50 dark:bg-purple-500/15' },
  bad_debt_writeoff: { label: 'মওকুফ', cls: 'text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800' },
};

export default function PartyDetailPage({ partyId, onBack }) {
  const { refreshWallets } = useAuth();
  const [party, setParty] = useState(null);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [initialType, setInitialType] = useState(null);
  const [copied, setCopied] = useState(false);

  const loadLedger = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/parties/${partyId}/ledger`);
      setParty(res.data.party);
      setEntries(res.data.entries || []);
    } catch {
      setParty(null);
    } finally {
      setLoading(false);
    }
  }, [partyId]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  const handleDeleteEntry = async (entryId) => {
    try {
      await apiRequest(`/ledger/${entryId}`, { method: 'DELETE' });
      await Promise.all([refreshWallets(), loadLedger()]);
    } catch {
      // ignore
    }
  };

  const handleCopySummary = async () => {
    if (!party) return;
    const bal = Number(party.net_balance || 0);
    const statusText =
      bal === 0
        ? 'হিসাব ক্লিয়ার (০ ৳)'
        : party.party_type === 'shop'
        ? bal > 0
          ? `দোকানে বাকি: ${bal} ৳`
          : `দোকানে অগ্রিম জমা: ${Math.abs(bal)} ৳`
        : bal > 0
        ? `আপনার কাছে পাওনা: ${bal} ৳`
        : `আপনি পাবেন (আমার দেনা): ${Math.abs(bal)} ৳`;

    const lines = [
      `My Cash হিসাব সারসংক্ষেপ — ${party.name}`,
      statusText,
      '--- সাম্প্রতিক লেনদেন ---',
      ...entries.slice(0, 5).map(
        (e) => `• ${e.entry_date.slice(0, 10)}: ${ENTRY_LABELS[e.entry_type]?.label || e.entry_type} — ${e.amount} ৳`
      ),
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  if (loading) return <div className="p-8 text-center text-xs text-slate-400">খাতা লোড হচ্ছে...</div>;
  if (!party) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="text-sm text-rose-500">খাতা খুঁজে পাওয়া যায়নি</p>
        <button type="button" onClick={onBack} className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-semibold">
          ফিরে যান
        </button>
      </div>
    );
  }

  const netBal = Number(party.net_balance || 0);
  const isShop = party.party_type === 'shop';
  const isCust = party.party_type === 'customer';

  const balanceBadge =
    netBal === 0
      ? { label: 'ক্লিয়ার্ড (Cleared)', cls: 'text-emerald-200' }
      : isShop
      ? netBal > 0
        ? { label: 'দোকানে বাকি আছে', cls: 'text-rose-200' }
        : { label: 'দোকানে অগ্রিম জমা', cls: 'text-sky-200' }
      : isCust
      ? { label: 'কাস্টমারের কাছে পাওনা', cls: 'text-emerald-200' }
      : netBal > 0
      ? { label: 'আমি পামু (Receivable)', cls: 'text-emerald-200' }
      : { label: 'আমার দেনা (Payable)', cls: 'text-rose-200' };

  return (
    <div className="space-y-5 pb-16">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="h-9 px-3.5 rounded-xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 text-xs font-semibold flex items-center gap-1.5 shadow-soft"
        >
          <ArrowLeft className="w-4 h-4" /> ফিরে যান
        </button>

        <button
          type="button"
          onClick={handleCopySummary}
          className="h-9 px-3.5 rounded-xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 text-[#064E3B] dark:text-emerald-400 text-xs font-semibold flex items-center gap-1.5 shadow-soft"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'কপি হয়েছে!' : 'হিসাব কপি করুন'}
        </button>
      </div>

      {/* Party Hero Card */}
      <div className="rounded-3xl bg-gradient-to-br from-[#064E3B] to-[#047857] text-white p-6 shadow-elevated space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">{party.name}</h2>
            {party.phone && (
              <div className="text-xs text-emerald-100/80 flex items-center gap-1 mt-1">
                <Phone className="w-3 h-3" /> {party.phone}
              </div>
            )}
            {party.shop_category && (
              <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-medium">
                {party.shop_category}
              </span>
            )}
          </div>
          <div className="text-right">
            <div className={`text-xs font-medium ${balanceBadge.cls}`}>{balanceBadge.label}</div>
            <div className="text-3xl font-extrabold mt-0.5 tabular-nums">
              <AmountText value={Math.abs(netBal)} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              setInitialType(isShop ? 'baki_added' : isCust ? 'customer_baki_added' : 'loan_given');
              setModalOpen(true);
            }}
            className="h-11 rounded-xl bg-white text-[#064E3B] hover:bg-emerald-50 font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            {isShop ? 'বাকি যোগ করুন' : isCust ? 'কাস্টমার বাকি' : 'লোন দাও / নাও'}
          </button>
          <button
            type="button"
            onClick={() => {
              setInitialType(
                isShop ? 'baki_paid' : isCust ? 'customer_baki_paid' : netBal < 0 ? 'repay_paid' : 'repay_received'
              );
              setModalOpen(true);
            }}
            className="h-11 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition"
          >
            {isShop ? '৳ বাকি শোধ / অগ্রিম' : '✓ পরিশোধ / ক্লিয়ার'}
          </button>
        </div>
      </div>

      {/* Chronological Timeline */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 px-1">
          লেনদেনের সম্পূর্ণ ইতিহাস ({entries.length})
        </h3>
        <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 shadow-soft overflow-hidden">
          {entries.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">এখনো কোনো লেনদেন যোগ করা হয়নি।</div>
          ) : (
            entries.map((entry) => {
              const meta = ENTRY_LABELS[entry.entry_type] || { label: entry.entry_type, cls: 'bg-slate-100 text-slate-600' };
              return (
                <div key={entry.id} className="p-4 sm:px-5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${meta.cls}`}>
                          {meta.label}
                        </span>
                        <span className="text-[11px] text-slate-400 tabular-nums">{entry.entry_date.slice(0, 16)}</span>
                        {entry.wallet_name && (
                          <span className="text-[11px] text-slate-400">• {entry.wallet_name}</span>
                        )}
                      </div>
                      {entry.note && <div className="text-xs text-slate-600 dark:text-slate-300">{entry.note}</div>}
                      {entry.promise_note && (
                        <div className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">প্রতিশ্রুতি: {entry.promise_note}</div>
                      )}
                      {entry.due_date && (
                        <div className="text-[11px] text-slate-400">ফেরতের তারিখ: {entry.due_date}</div>
                      )}
                      {entry.advance_used_amount > 0 && (
                        <div className="text-[11px] text-sky-600 dark:text-sky-400 font-medium">
                          অগ্রিম থেকে কাটা হয়েছে: <AmountText value={entry.advance_used_amount} />
                        </div>
                      )}
                    </div>

                    <div className="text-right shrink-0 flex items-start gap-2.5">
                      <div>
                        <div className="text-sm font-extrabold tabular-nums"><AmountText value={entry.amount} /></div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          জের: <AmountText value={Math.abs(entry.running_balance)} />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(entry.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition"
                        title="মুছুন"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {Array.isArray(entry.items) && entry.items.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {entry.items.map((it, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-0.5 rounded-lg bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-[11px] font-medium"
                        >
                          {it.name} ({it.qty} × ৳{it.price})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      <LedgerActionModal
        open={modalOpen}
        party={party}
        initialEntryType={initialType}
        onClose={() => setModalOpen(false)}
        onSaved={loadLedger}
      />
    </div>
  );
}
