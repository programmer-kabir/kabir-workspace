import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { apiRequest, createIdempotencyKey } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

function nowLocal() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function LedgerActionModal({ open, party, initialEntryType = null, onClose, onSaved }) {
  const { wallets, refreshWallets } = useAuth();
  const activeWallets = useMemo(() => wallets.filter((w) => w.is_active), [wallets]);
  const nonCardWallets = useMemo(
    () => activeWallets.filter((w) => w.wallet_type !== 'credit_card'),
    [activeWallets]
  );

  const partyType = party?.party_type || 'person';
  const netBal = Number(party?.net_balance || 0);

  const options = useMemo(() => {
    if (partyType === 'shop') {
      return [
        { id: 'baki_added', label: 'বাকি খেলাম / নিলাম', cash: false },
        { id: 'baki_paid', label: 'বাকি পরিশোধ', cash: true },
        { id: 'shop_advance', label: 'দোকানে অগ্রিম জমা', cash: true },
        { id: 'discount_waived', label: 'দোকানির ছাড়', cash: false },
      ];
    }
    if (partyType === 'customer') {
      return [
        { id: 'customer_baki_added', label: 'কাস্টমার বাকি নিল', cash: false },
        { id: 'customer_baki_paid', label: 'কাস্টমার টাকা দিল', cash: true },
        { id: 'discount_waived', label: 'ছাড় দিলাম', cash: false },
        { id: 'bad_debt_writeoff', label: 'ডুবে যাওয়া মওকুফ', cash: false },
      ];
    }
    return [
      { id: 'loan_given', label: 'লোন দিলাম (পামু)', cash: true },
      { id: 'loan_taken', label: 'লোন আনলাম (দেনা)', cash: true },
      { id: 'repay_received', label: 'ফেরত পেলাম', cash: true },
      { id: 'repay_paid', label: 'ফেরত দিলাম', cash: true },
      { id: 'discount_waived', label: 'পাওনা ছাড় দিলাম', cash: false },
      { id: 'payable_waived', label: 'দেনা মাফ পেলাম', cash: false },
      { id: 'bad_debt_writeoff', label: 'Bad Debt মওকুফ', cash: false },
    ];
  }, [partyType]);

  const [entryType, setEntryType] = useState('');
  const [amount, setAmount] = useState('');
  const [walletId, setWalletId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [promiseNote, setPromiseNote] = useState('');
  const [note, setNote] = useState('');
  const [entryDate, setEntryDate] = useState(nowLocal);
  const [useItems, setUseItems] = useState(false);
  const [items, setItems] = useState([{ name: '', qty: '1', price: '' }]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [idemKey, setIdemKey] = useState(() => createIdempotencyKey());

  useEffect(() => {
    if (!open || !party) return;
    setError('');
    setIdemKey(createIdempotencyKey());
    setAmount('');
    setDueDate('');
    setPromiseNote('');
    setNote('');
    setEntryDate(nowLocal());
    setUseItems(false);
    setItems([{ name: '', qty: '1', price: '' }]);

    const defType = initialEntryType || options[0]?.id || 'loan_given';
    setEntryType(defType);
    setWalletId(String(nonCardWallets[0]?.id || activeWallets[0]?.id || ''));
  }, [open, party, initialEntryType, options, activeWallets, nonCardWallets]);

  useEffect(() => {
    if (useItems && entryType === 'baki_added') {
      const total = items.reduce((s, it) => s + Number(it.qty || 1) * Number(it.price || 0), 0);
      if (total > 0) setAmount(String(total.toFixed(2)));
    }
  }, [useItems, items, entryType]);

  if (!open || !party) return null;

  const currentOpt = options.find((o) => o.id === entryType) || options[0];
  const needsCash = Boolean(currentOpt?.cash);
  const isCashIn = ['loan_taken', 'repay_received', 'customer_baki_paid'].includes(entryType);
  const walletChoices = isCashIn ? nonCardWallets : activeWallets;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');

    try {
      const endpoint = partyType === 'person' ? '/ledger/loan' : '/ledger/baki';
      const payload = {
        party_id: party.id,
        entry_type: entryType,
        amount: Number(amount),
        wallet_id: needsCash ? Number(walletId) : null,
        note,
        entry_date: entryDate,
      };

      if (partyType === 'person') {
        payload.due_date = dueDate || null;
        payload.promise_note = promiseNote || null;
      } else if (entryType === 'baki_added' && useItems) {
        payload.items = items
          .filter((it) => it.name.trim() !== '' && Number(it.price) > 0)
          .map((it) => ({
            name: it.name.trim(),
            qty: Number(it.qty || 1),
            price: Number(it.price),
          }));
      }

      await apiRequest(endpoint, {
        method: 'POST',
        headers: { 'X-Idempotency-Key': idemKey },
        body: JSON.stringify(payload),
      });

      if (needsCash) {
        await refreshWallets();
      }
      onSaved?.();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center">
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 p-6 shadow-elevated space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold">{party.name} — খাতা এন্ট্রি</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              বর্তমান ব্যালেন্স: ৳ {Math.abs(netBal).toLocaleString('bn-BD')}
              {netBal === 0 ? ' (Cleared)' : partyType === 'shop' ? (netBal > 0 ? ' বাকি' : ' অগ্রিম') : (netBal > 0 ? ' পামু' : ' দেনা')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setEntryType(opt.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                entryType === opt.id
                  ? 'bg-[#064E3B] dark:bg-emerald-500 text-white dark:text-slate-950'
                  : 'bg-slate-100 dark:bg-[#0B0F14] text-slate-600 dark:text-slate-300'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {entryType === 'baki_added' && (
            <div className="rounded-2xl bg-slate-100 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-3 space-y-2.5">
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={useItems}
                  onChange={(e) => setUseItems(e.target.checked)}
                />
                <span>একসাথে একাধিক আইটেম হিসাব যোগ করুন (যেমন: চাল, ডাল, চা)</span>
              </label>

              {useItems && (
                <div className="space-y-2">
                  {items.map((it, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-1.5">
                      <input
                        type="text"
                        value={it.name}
                        onChange={(e) =>
                          setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r)))
                        }
                        placeholder="আইটেম"
                        className="col-span-5 h-9 px-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                      />
                      <input
                        type="number"
                        min="1"
                        step="0.5"
                        value={it.qty}
                        onChange={(e) =>
                          setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, qty: e.target.value } : r)))
                        }
                        placeholder="পরিমাণ"
                        className="col-span-2 h-9 px-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                      />
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={it.price}
                        onChange={(e) =>
                          setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, price: e.target.value } : r)))
                        }
                        placeholder="দাম ৳"
                        className="col-span-3 h-9 px-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                      />
                      <button
                        type="button"
                        disabled={items.length === 1}
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-2 h-9 rounded-xl bg-rose-500/10 text-rose-400 disabled:opacity-30 flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => setItems((prev) => [...prev, { name: '', qty: '1', price: '' }])}
                    className="text-xs text-emerald-500 flex items-center gap-1 font-medium"
                  >
                    <Plus className="w-3.5 h-3.5" /> আরও আইটেম যোগ
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-slate-500 dark:text-slate-400">টাকার পরিমাণ (৳)</label>
                {netBal !== 0 && ['repay_received', 'repay_paid', 'baki_paid', 'customer_baki_paid', 'discount_waived', 'payable_waived', 'bad_debt_writeoff'].includes(entryType) && (
                  <button
                    type="button"
                    onClick={() => setAmount(String(Math.abs(netBal)))}
                    className="text-[11px] text-emerald-500 hover:underline font-medium"
                  >
                    পূর্ণ (৳{Math.abs(netBal)})
                  </button>
                )}
              </div>
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full h-11 px-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-base font-bold"
              />
            </div>

            {needsCash ? (
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">ওয়ালেট</label>
                <select
                  required
                  value={walletId}
                  onChange={(e) => setWalletId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
                >
                  {walletChoices.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} (৳{w.balance})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">তারিখ ও সময়</label>
                <input
                  type="datetime-local"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                />
              </div>
            )}
          </div>

          {needsCash && (
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">তারিখ ও সময়</label>
              <input
                type="datetime-local"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>
          )}

          {partyType === 'person' && ['loan_given', 'loan_taken'].includes(entryType) && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">ফেরতের তারিখ (ঐচ্ছিক)</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">প্রতিশ্রুতি নোট (Promise)</label>
                <input
                  type="text"
                  value={promiseNote}
                  onChange={(e) => setPromiseNote(e.target.value)}
                  placeholder="যেমন: শুক্রবার বেতন পেয়ে দেবে"
                  className="w-full h-10 px-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">বিবরণ / নোট</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="সংক্ষিপ্ত নোট লিখুন..."
              className="w-full h-11 px-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full h-12 rounded-xl bg-[#064E3B] hover:bg-[#047857] dark:bg-emerald-500 dark:hover:bg-emerald-400 disabled:opacity-50 text-white dark:text-slate-950 font-bold text-sm transition"
          >
            {saving ? 'সংরক্ষণ হচ্ছে...' : 'এন্ট্রি সেভ করুন'}
          </button>
        </form>
      </div>
    </div>
  );
}
