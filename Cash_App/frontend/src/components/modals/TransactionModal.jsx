import { useEffect, useMemo, useState } from 'react';
import { Camera, Plus, Trash2, Users, X } from 'lucide-react';
import { apiRequest, createIdempotencyKey, uploadReceiptFile } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

function nowLocalInput() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function TransactionModal({
  open,
  initialMode = 'expense',
  editingTx = null,
  onClose,
  onSaved,
}) {
  const { wallets, categories, refreshWallets } = useAuth();
  const { language } = useLanguage();

  const activeWallets = useMemo(() => wallets.filter((w) => w.is_active), [wallets]);
  const nonCardWallets = useMemo(
    () => activeWallets.filter((w) => w.wallet_type !== 'credit_card'),
    [activeWallets]
  );
  const cardWallets = useMemo(
    () => activeWallets.filter((w) => w.wallet_type === 'credit_card'),
    [activeWallets]
  );

  const [mode, setMode] = useState(initialMode);
  const [amount, setAmount] = useState('');
  const [walletId, setWalletId] = useState('');
  const [toWalletId, setToWalletId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [feeAmount, setFeeAmount] = useState('0');
  const [txDate, setTxDate] = useState(nowLocalInput);
  const [note, setNote] = useState('');
  const [receiptFilename, setReceiptFilename] = useState('');
  const [uploading, setUploading] = useState(false);

  // Foreign currency (Income)
  const [useForeign, setUseForeign] = useState(false);
  const [foreignAmount, setForeignAmount] = useState('');
  const [foreignCurrency, setForeignCurrency] = useState('USD');
  const [exchangeRate, setExchangeRate] = useState('120');

  // Split Bill
  const [myShare, setMyShare] = useState('');
  const [splits, setSplits] = useState([{ name: '', phone: '', amount: '' }]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [idemKey, setIdemKey] = useState(() => createIdempotencyKey());

  useEffect(() => {
    if (!open) return;
    setError('');
    setIdemKey(createIdempotencyKey());

    if (editingTx) {
      setMode(editingTx.tx_type);
      setAmount(String(editingTx.amount));
      setWalletId(String(editingTx.wallet_id));
      setToWalletId(editingTx.to_wallet_id ? String(editingTx.to_wallet_id) : '');
      setCategoryId(editingTx.category_id ? String(editingTx.category_id) : '');
      setTxDate(editingTx.tx_date ? editingTx.tx_date.slice(0, 16).replace(' ', 'T') : nowLocalInput());
      setNote(editingTx.note || '');
      setReceiptFilename(editingTx.receipt_filename || '');
      setUseForeign(Boolean(editingTx.foreign_amount));
      setForeignAmount(editingTx.foreign_amount ? String(editingTx.foreign_amount) : '');
      setForeignCurrency(editingTx.foreign_currency || 'USD');
      setExchangeRate(editingTx.exchange_rate ? String(editingTx.exchange_rate) : '120');
      return;
    }

    setMode(initialMode);
    setAmount('');
    setFeeAmount('0');
    setNote('');
    setReceiptFilename('');
    setTxDate(nowLocalInput());
    setUseForeign(false);
    setForeignAmount('');
    setMyShare('');
    setSplits([{ name: '', phone: '', amount: '' }]);

    const defaultSource = nonCardWallets[0]?.id || activeWallets[0]?.id || '';
    const defaultDest = nonCardWallets[1]?.id || '';
    setWalletId(String(defaultSource));
    setToWalletId(initialMode === 'card_bill_pay' ? String(cardWallets[0]?.id || '') : String(defaultDest));
  }, [open, initialMode, editingTx, activeWallets, nonCardWallets, cardWallets]);

  const filteredCategories = useMemo(() => {
    const targetType = mode === 'income' ? 'income' : 'expense';
    return categories.filter((c) => c.type === targetType);
  }, [categories, mode]);

  useEffect(() => {
    if (editingTx) return;
    if (mode === 'income' || mode === 'expense' || mode === 'split') {
      const firstCat = filteredCategories[0]?.id;
      if (firstCat && !filteredCategories.some((c) => String(c.id) === String(categoryId))) {
        setCategoryId(String(firstCat));
      }
    }
  }, [mode, filteredCategories, categoryId, editingTx]);

  useEffect(() => {
    if (useForeign && mode === 'income') {
      const f = Number(foreignAmount || 0);
      const r = Number(exchangeRate || 0);
      if (f > 0 && r > 0) {
        setAmount(String((f * r).toFixed(2)));
      }
    }
  }, [useForeign, foreignAmount, exchangeRate, mode]);

  if (!open) return null;

  const selectedSourceWallet = activeWallets.find((w) => String(w.id) === String(walletId));

  const handleApplyMfsFee = () => {
    const amt = Number(amount || 0);
    const pct = Number(selectedSourceWallet?.cashout_fee_percent || 0);
    if (amt > 0 && pct > 0) {
      setFeeAmount(String(((amt * pct) / 100).toFixed(2)));
    }
  };

  const handleEqualSplit = () => {
    const total = Number(amount || 0);
    const count = 1 + splits.length;
    if (total <= 0 || count <= 1) return;
    const perHead = Number((total / count).toFixed(2));
    const updated = splits.map((sp) => ({ ...sp, amount: String(perHead) }));
    const friendsSum = perHead * splits.length;
    const mine = Number((total - friendsSum).toFixed(2));
    setMyShare(String(mine));
    setSplits(updated);
  };

  const handleReceiptChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const fname = await uploadReceiptFile(file);
      setReceiptFilename(fname);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');

    try {
      if (editingTx) {
        await apiRequest(`/transactions/${editingTx.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            amount: Number(amount),
            wallet_id: Number(walletId),
            to_wallet_id: toWalletId ? Number(toWalletId) : null,
            category_id: categoryId ? Number(categoryId) : null,
            note,
            tx_date: txDate,
            receipt_filename: receiptFilename || null,
          }),
        });
      } else if (mode === 'transfer') {
        await apiRequest('/wallets/transfer', {
          method: 'POST',
          headers: { 'X-Idempotency-Key': idemKey },
          body: JSON.stringify({
            from_wallet_id: Number(walletId),
            to_wallet_id: Number(toWalletId),
            amount: Number(amount),
            fee_amount: Number(feeAmount || 0),
            note,
            tx_date: txDate,
          }),
        });
      } else if (mode === 'split') {
        await apiRequest('/transactions/split', {
          method: 'POST',
          headers: { 'X-Idempotency-Key': idemKey },
          body: JSON.stringify({
            wallet_id: Number(walletId),
            category_id: categoryId ? Number(categoryId) : null,
            total_amount: Number(amount),
            my_share: Number(myShare || 0),
            note,
            receipt_filename: receiptFilename || null,
            tx_date: txDate,
            splits: splits.map((sp) => ({
              name: sp.name,
              phone: sp.phone,
              amount: Number(sp.amount || 0),
            })),
          }),
        });
      } else {
        await apiRequest('/transactions', {
          method: 'POST',
          headers: { 'X-Idempotency-Key': idemKey },
          body: JSON.stringify({
            tx_type: mode,
            amount: Number(amount),
            wallet_id: Number(walletId),
            to_wallet_id: mode === 'card_bill_pay' ? Number(toWalletId) : null,
            category_id: mode === 'card_bill_pay' ? null : (categoryId ? Number(categoryId) : null),
            foreign_amount: mode === 'income' && useForeign ? Number(foreignAmount || 0) : null,
            foreign_currency: mode === 'income' && useForeign ? foreignCurrency : null,
            exchange_rate: mode === 'income' && useForeign ? Number(exchangeRate || 0) : null,
            note,
            receipt_filename: receiptFilename || null,
            tx_date: txDate,
          }),
        });
      }

      await refreshWallets();
      onSaved?.();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const modes = [
    { id: 'expense', label: 'খরচ' },
    { id: 'income', label: 'আয়' },
    { id: 'transfer', label: 'ট্রান্সফার' },
    { id: 'split', label: 'স্প্লিট বিল' },
    { id: 'card_bill_pay', label: 'কার্ড বিল' },
  ];

  const walletChoices =
    mode === 'income' || mode === 'transfer' || mode === 'card_bill_pay'
      ? nonCardWallets
      : activeWallets;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center">
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 p-6 shadow-elevated space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold">
            {editingTx ? 'লেনদেন এডিট করুন' : 'নতুন লেনদেন যুক্ত করুন'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!editingTx && (
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {modes.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition ${
                  mode === m.id
                    ? 'bg-[#064E3B] dark:bg-emerald-500 text-white dark:text-slate-950'
                    : 'bg-slate-100 dark:bg-[#0B0F14] text-slate-600 dark:text-slate-300'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'income' && !editingTx && (
            <div className="rounded-2xl bg-slate-100 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-3 space-y-2.5">
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={useForeign}
                  onChange={(e) => setUseForeign(e.target.checked)}
                  className="rounded"
                />
                <span>বৈদেশিক মুদ্রায় আয় (যেমন: USD → BDT কনভার্শন)</span>
              </label>
              {useForeign && (
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    step="0.01"
                    value={foreignAmount}
                    onChange={(e) => setForeignAmount(e.target.value)}
                    placeholder="যেমন: 100"
                    className="h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                  />
                  <input
                    type="text"
                    value={foreignCurrency}
                    onChange={(e) => setForeignCurrency(e.target.value.toUpperCase())}
                    placeholder="USD"
                    className="h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={exchangeRate}
                    onChange={(e) => setExchangeRate(e.target.value)}
                    placeholder="রেট (120)"
                    className="h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                  />
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                {mode === 'split' ? 'মোট বিল (৳)' : 'টাকার পরিমাণ (৳)'}
              </label>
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

            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                {mode === 'transfer' ? 'কোন ওয়ালেট থেকে' : mode === 'income' ? 'কোন ওয়ালেটে ঢুকল' : 'কোন ওয়ালেট থেকে'}
              </label>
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
          </div>

          {mode === 'transfer' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">কোন ওয়ালেটে যাবে</label>
                <select
                  required
                  value={toWalletId}
                  onChange={(e) => setToWalletId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
                >
                  <option value="">নির্বাচন করুন</option>
                  {nonCardWallets
                    .filter((w) => String(w.id) !== String(walletId))
                    .map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} (৳{w.balance})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-slate-500 dark:text-slate-400">ট্রান্সফার ফি (৳)</label>
                  {selectedSourceWallet?.cashout_fee_percent > 0 && (
                    <button
                      type="button"
                      onClick={handleApplyMfsFee}
                      className="text-[11px] text-emerald-500 hover:underline"
                    >
                      অটো {selectedSourceWallet.cashout_fee_percent}%
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={feeAmount}
                  onChange={(e) => setFeeAmount(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
                />
              </div>
            </div>
          )}

          {mode === 'card_bill_pay' && (
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">কোন ক্রেডিট কার্ডের বিল দেবেন</label>
              {cardWallets.length === 0 ? (
                <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-400">
                  আগে সেটিংস থেকে একটি ক্রেডিট কার্ড ওয়ালেট যোগ করুন।
                </div>
              ) : (
                <select
                  required
                  value={toWalletId}
                  onChange={(e) => setToWalletId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
                >
                  {cardWallets.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (বকেয়া ৳{c.balance})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {(mode === 'income' || mode === 'expense' || mode === 'split') && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">ক্যাটাগরি</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
                >
                  {filteredCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {language === 'en' ? c.name_en : c.name_bn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">তারিখ ও সময়</label>
                <input
                  type="datetime-local"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                />
              </div>
            </div>
          )}

          {mode === 'split' && (
            <div className="rounded-2xl bg-slate-100 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-indigo-400" />
                  বন্ধুদের সাথে ভাগ করুন
                </span>
                <button
                  type="button"
                  onClick={handleEqualSplit}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-indigo-500/15 text-indigo-400 font-semibold"
                >
                  সমান ভাগ করুন
                </button>
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  আপনার নিজের অংশ (৳ — এটিই আপনার খরচ)
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={myShare}
                  onChange={(e) => setMyShare(e.target.value)}
                  placeholder="যেমন: 300"
                  className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm"
                />
              </div>

              <div className="space-y-2">
                {splits.map((sp, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      required
                      value={sp.name}
                      onChange={(e) =>
                        setSplits((prev) => prev.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r)))
                      }
                      placeholder="বন্ধুর নাম"
                      className="col-span-6 h-10 px-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                    />
                    <input
                      type="number"
                      required
                      min="0.01"
                      step="0.01"
                      value={sp.amount}
                      onChange={(e) =>
                        setSplits((prev) => prev.map((r, i) => (i === idx ? { ...r, amount: e.target.value } : r)))
                      }
                      placeholder="পাওনা ৳"
                      className="col-span-4 h-10 px-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                    />
                    <button
                      type="button"
                      disabled={splits.length === 1}
                      onClick={() => setSplits((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-2 h-10 rounded-xl bg-rose-500/10 text-rose-400 disabled:opacity-30 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setSplits((prev) => [...prev, { name: '', phone: '', amount: '' }])}
                  className="text-xs text-emerald-500 flex items-center gap-1 font-medium"
                >
                  <Plus className="w-3.5 h-3.5" />
                  আরও বন্ধু যোগ করুন
                </button>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">বিবরণ / নোট</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="যেমন: দুপুরের বাজার, বাস ভাড়া, ক্লায়েন্ট পেমেন্ট..."
              className="w-full h-11 px-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
            />
          </div>

          {mode !== 'transfer' && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2.5">
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <Camera className="w-4 h-4 text-sky-400" />
                <span>{uploading ? 'আপলোড হচ্ছে...' : receiptFilename ? 'রসিদ সংযুক্ত হয়েছে ✓' : 'রসিদের ছবি দিন (ঐচ্ছিক)'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleReceiptChange}
                  className="hidden"
                />
              </label>
              {receiptFilename && (
                <button
                  type="button"
                  onClick={() => setReceiptFilename('')}
                  className="text-xs text-rose-400"
                >
                  মুছুন
                </button>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={saving || uploading || (mode === 'card_bill_pay' && cardWallets.length === 0)}
            className="w-full h-12 rounded-xl bg-[#064E3B] hover:bg-[#047857] dark:bg-emerald-500 dark:hover:bg-emerald-400 disabled:opacity-40 text-white dark:text-slate-950 font-bold text-sm transition"
          >
            {saving ? 'সংরক্ষণ হচ্ছে...' : editingTx ? 'আপডেট করুন' : 'সেভ করুন'}
          </button>
        </form>
      </div>
    </div>
  );
}
