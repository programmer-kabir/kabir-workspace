import React, { useEffect, useState, useCallback } from 'react';
import { Store, CheckCircle2, Plus, Banknote, Loader2 } from 'lucide-react';
import { adminFetch, formatBDT } from '../services/api';

export const SourcingPage: React.FC<{ refreshSignal: number }> = ({ refreshSignal }) => {
  const [sourcingItems, setSourcingItems] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<'PENDING' | 'PROCURED' | 'ALL'>('PENDING');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  // Procure inline inputs keyed by sourcing id
  const [procureForm, setProcureForm] = useState<
    Record<number, { supplier_id: number; qty: string; cost: string }>
  >({});

  // New Supplier form
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supMarket, setSupMarket] = useState('পুরাতন বাজার, সুনামগঞ্জ সদর');

  const loadData = useCallback(() => {
    setLoading(true);
    Promise.all([
      adminFetch(`/admin/sourcing/pending?status=${statusFilter}`),
      adminFetch('/admin/suppliers'),
    ])
      .then(([srcRes, supRes]) => {
        const supList = supRes.success && Array.isArray(supRes.data) ? supRes.data : [];
        setSuppliers(supList);
        if (srcRes.success && Array.isArray(srcRes.data)) {
          setSourcingItems(srcRes.data);
          const init: Record<number, { supplier_id: number; qty: string; cost: string }> = {};
          srcRes.data.forEach((it: any) => {
            init[it.id] = {
              supplier_id: it.supplier_id || supList[0]?.id || 1,
              qty: String(it.procured_quantity || it.ordered_quantity),
              cost: String(it.actual_procured_cost || ''),
            };
          });
          setProcureForm(init);
        }
      })
      .finally(() => setLoading(false));
  }, [statusFilter, refreshSignal]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleMarkProcured = async (sourcingId: number) => {
    const f = procureForm[sourcingId];
    if (!f || !f.cost || Number(f.qty) <= 0) {
      alert('অনুগ্রহ করে পরিমাণ ও বাজারের প্রকৃত খরচ (৳) লিখুন।');
      return;
    }

    const res = await adminFetch(`/admin/sourcing/${sourcingId}/procure`, {
      method: 'PATCH',
      body: JSON.stringify({
        supplier_id: Number(f.supplier_id),
        procured_quantity: Number(f.qty),
        actual_procured_cost: Number(f.cost),
      }),
    });
    if (res.success) {
      setMsg(res.message);
      loadData();
    } else {
      alert(res.message);
    }
  };

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await adminFetch('/admin/suppliers', {
      method: 'POST',
      body: JSON.stringify({
        name_bn: supName,
        phone: supPhone,
        market_location: supMarket,
      }),
    });
    if (res.success) {
      setSupName('');
      setSupPhone('');
      setMsg(res.message);
      loadData();
    } else {
      alert(res.message);
    }
  };

  const handlePaySupplier = async (supplierId: number, currentDue: number) => {
    const amt = prompt('পরিশোধের পরিমাণ (BDT) লিখুন:', String(currentDue > 0 ? currentDue : 500));
    if (!amt) return;
    const res = await adminFetch(`/admin/suppliers/${supplierId}/pay`, {
      method: 'POST',
      body: JSON.stringify({ amount: Number(amt) }),
    });
    if (res.success) {
      setMsg(res.message);
      loadData();
    } else {
      alert(res.message);
    }
  };

  return (
    <div className="p-6 sm:p-8 space-y-8">
      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          {msg}
        </div>
      )}

      {/* Morning Market Sourcing List */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-4">
          <div>
            <h2 className="font-bold text-base text-gray-900 flex items-center gap-2">
              <Store size={18} className="text-amber-600" />
              <span>সকালের তাজা বাজার সংগ্রহ তালিকা (Morning Bazaar Procurement)</span>
            </h2>
            <p className="text-xs text-gray-500">
              পুরাতন বাজার ও নতুন বাজার থেকে অর্ডার অনুযায়ী মাছ, মাংস ও শাকসবজি সংগ্রহ করুন
            </p>
          </div>

          <div className="flex gap-2 text-xs">
            {(['PENDING', 'PROCURED', 'ALL'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl font-bold font-sans ${
                  statusFilter === st ? 'bg-amber-600 text-white' : 'bg-gray-100 text-gray-600'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-8 flex justify-center text-emerald-600">
            <Loader2 size={24} className="animate-spin" />
          </div>
        ) : sourcingItems.length === 0 ? (
          <p className="text-xs text-gray-400 py-8 text-center">এই তালিকায় কোনো আইটেম নেই।</p>
        ) : (
          <div className="space-y-3">
            {sourcingItems.map((it) => {
              const f = procureForm[it.id] || {
                supplier_id: suppliers[0]?.id || 1,
                qty: String(it.ordered_quantity),
                cost: '',
              };
              return (
                <div
                  key={it.id}
                  className="p-4 rounded-2xl border border-gray-200 bg-gray-50/70 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <strong className="text-sm text-gray-900">{it.product_name_bn}</strong>
                      <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-700 font-bold text-[10px]">
                        {it.bazaar_location}
                      </span>
                    </div>
                    <span className="text-gray-500 font-sans block mt-0.5">
                      অর্ডার #{it.order_number} • চাহিদা: {it.ordered_quantity} {it.unit} • গ্রাহক:{' '}
                      {it.customer_name}
                    </span>
                  </div>

                  {it.sourcing_status === 'PENDING' ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={f.supplier_id}
                        onChange={(e) =>
                          setProcureForm((prev) => ({
                            ...prev,
                            [it.id]: { ...f, supplier_id: Number(e.target.value) },
                          }))
                        }
                        className="px-2.5 py-1.5 border border-gray-300 rounded-xl bg-white"
                      >
                        {suppliers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name_bn}
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        step="0.05"
                        value={f.qty}
                        onChange={(e) =>
                          setProcureForm((prev) => ({
                            ...prev,
                            [it.id]: { ...f, qty: e.target.value },
                          }))
                        }
                        placeholder="ওজন"
                        className="w-20 px-2.5 py-1.5 border border-gray-300 rounded-xl bg-white font-sans"
                      />

                      <input
                        type="number"
                        step="0.01"
                        value={f.cost}
                        onChange={(e) =>
                          setProcureForm((prev) => ({
                            ...prev,
                            [it.id]: { ...f, cost: e.target.value },
                          }))
                        }
                        placeholder="মোট খরচ ৳"
                        className="w-28 px-2.5 py-1.5 border border-gray-300 rounded-xl bg-white font-sans"
                      />

                      <button
                        type="button"
                        onClick={() => handleMarkProcured(it.id)}
                        className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                      >
                        <CheckCircle2 size={14} /> কেনা সম্পন্ন
                      </button>
                    </div>
                  ) : (
                    <div className="text-right">
                      <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                        PROCURED • {it.supplier_name_bn}
                      </span>
                      <span className="block text-gray-600 font-sans mt-1">
                        ক্রয়: {it.procured_quantity} {it.unit} • খরচ: {formatBDT(it.actual_procured_cost)}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Suppliers & Due Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-4">
          <h3 className="font-bold text-base text-gray-900 border-b border-gray-100 pb-3">
            স্থানীয় সাপ্লায়ার ও বকেয়া খাতা (Suppliers &amp; Due Ledger)
          </h3>

          <div className="space-y-3">
            {suppliers.map((s) => (
              <div
                key={s.id}
                className="p-4 rounded-2xl bg-gray-50 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <strong className="text-gray-900 text-sm block">{s.name_bn}</strong>
                  <span className="text-gray-500">
                    {s.market_location} • <span className="font-sans">{s.phone}</span>
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-[10px] text-gray-500 block">বকেয়া (Due Balance)</span>
                    <strong className="font-sans text-sm text-rose-600">
                      {formatBDT(s.current_balance)}
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => handlePaySupplier(s.id, Number(s.current_balance))}
                    className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white font-bold inline-flex items-center gap-1 transition"
                  >
                    <Banknote size={14} /> পরিশোধ
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleAddSupplier}
          className="lg:col-span-5 bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-4 h-fit text-xs"
        >
          <h3 className="font-bold text-base text-gray-900 border-b border-gray-100 pb-3 flex items-center gap-2">
            <Plus size={16} className="text-emerald-600" /> নতুন সাপ্লায়ার যুক্ত করুন
          </h3>
          <input
            type="text"
            required
            value={supName}
            onChange={(e) => setSupName(e.target.value)}
            placeholder="ব্যবসায়ী / দোকানের নাম"
            className="w-full px-3 py-2.5 border border-gray-200 rounded-xl outline-none"
          />
          <input
            type="tel"
            required
            value={supPhone}
            onChange={(e) => setSupPhone(e.target.value)}
            placeholder="মোবাইল নম্বর (017XXXXXXXX)"
            className="w-full px-3 py-2.5 border border-gray-200 rounded-xl outline-none font-sans"
          />
          <input
            type="text"
            required
            value={supMarket}
            onChange={(e) => setSupMarket(e.target.value)}
            placeholder="বাজারের অবস্থান"
            className="w-full px-3 py-2.5 border border-gray-200 rounded-xl outline-none"
          />
          <button
            type="submit"
            className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl"
          >
            সাপ্লায়ার সেভ করুন
          </button>
        </form>
      </div>
    </div>
  );
};
