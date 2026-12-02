import React, { useEffect, useState, useCallback } from 'react';
import { Warehouse, Plus, History, AlertTriangle, X, Loader2 } from 'lucide-react';
import { adminFetch, formatBDT } from '../services/api';

export const InventoryPage: React.FC<{ refreshSignal: number }> = ({ refreshSignal }) => {
  const [subTab, setSubTab] = useState<'stock' | 'movements'>('stock');
  const [inventory, setInventory] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  // Stock Adjust Modal
  const [adjustTarget, setAdjustTarget] = useState<any | null>(null);
  const [adjType, setAdjType] = useState('STOCK_IN');
  const [adjQty, setAdjQty] = useState('10');
  const [adjRemarks, setAdjRemarks] = useState('');

  // Purchase Restock Modal
  const [showPurchase, setShowPurchase] = useState(false);
  const [purSupplierId, setPurSupplierId] = useState<number>(3);
  const [purProductId, setPurProductId] = useState<number>(3);
  const [purQty, setPurQty] = useState('10');
  const [purCost, setPurCost] = useState('315');
  const [purPaid, setPurPaid] = useState('2000');

  const loadData = useCallback(() => {
    setLoading(true);
    Promise.all([
      adminFetch(`/admin/inventory${lowStockOnly ? '?low_stock=1' : ''}`),
      adminFetch('/admin/inventory/movements?limit=50'),
      adminFetch('/admin/suppliers'),
    ])
      .then(([invRes, movRes, supRes]) => {
        if (invRes.success && Array.isArray(invRes.data)) {
          setInventory(invRes.data);
          if (invRes.data[0]) setPurProductId(invRes.data[0].product_id);
        }
        if (movRes.success && Array.isArray(movRes.data)) setMovements(movRes.data);
        if (supRes.success && Array.isArray(supRes.data)) {
          setSuppliers(supRes.data);
          if (supRes.data[0]) setPurSupplierId(supRes.data[0].id);
        }
      })
      .finally(() => setLoading(false));
  }, [lowStockOnly, refreshSignal]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const res = await adminFetch('/admin/inventory/adjust', {
      method: 'POST',
      body: JSON.stringify({
        product_id: adjustTarget.product_id,
        movement_type: adjType,
        quantity: Number(adjQty),
        remarks: adjRemarks,
      }),
    });
    if (res.success) {
      setAdjustTarget(null);
      setAdjRemarks('');
      setMsg(res.message);
      loadData();
    } else {
      alert(res.message);
    }
  };

  const handlePurchaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await adminFetch('/admin/purchases', {
      method: 'POST',
      body: JSON.stringify({
        supplier_id: Number(purSupplierId),
        paid_amount: Number(purPaid || 0),
        purchase_date: new Date().toISOString().slice(0, 10),
        items: [
          {
            product_id: Number(purProductId),
            quantity: Number(purQty),
            unit_cost: Number(purCost),
          },
        ],
      }),
    });
    if (res.success) {
      setShowPurchase(false);
      setMsg(res.message);
      loadData();
    } else {
      alert(res.message);
    }
  };

  return (
    <div className="p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-2 bg-white p-1.5 rounded-2xl border border-gray-200">
          <button
            type="button"
            onClick={() => setSubTab('stock')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
              subTab === 'stock' ? 'bg-emerald-600 text-white' : 'text-gray-600'
            }`}
          >
            <Warehouse size={14} /> বর্তমান স্টক ({inventory.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('movements')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
              subTab === 'movements' ? 'bg-emerald-600 text-white' : 'text-gray-600'
            }`}
          >
            <History size={14} /> স্টক অডিট লগ ({movements.length})
          </button>
        </div>

        <div className="flex items-center gap-3">
          {subTab === 'stock' && (
            <label className="flex items-center gap-2 text-xs font-bold text-gray-700 bg-white px-3 py-2 rounded-xl border border-gray-200 cursor-pointer">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
              />
              <span>শুধু লো-স্টক দেখুন</span>
            </label>
          )}
          <button
            type="button"
            onClick={() => setShowPurchase(true)}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 shadow-sm"
          >
            <Plus size={15} /> নতুন পাইকারি ক্রয় (Purchase)
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          {msg}
        </div>
      )}

      {loading ? (
        <div className="p-12 flex justify-center text-emerald-600">
          <Loader2 size={28} className="animate-spin" />
        </div>
      ) : subTab === 'stock' ? (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-bold">
              <tr>
                <th className="p-4">পণ্য ও SKU</th>
                <th className="p-4">বর্তমান স্টক</th>
                <th className="p-4">রিজার্ভ (Orders)</th>
                <th className="p-4">বিক্রয়যোগ্য (Available)</th>
                <th className="p-4">ক্রয়মূল্য</th>
                <th className="p-4 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {inventory.map((row) => (
                <tr key={row.id} className="hover:bg-gray-50/70">
                  <td className="p-4">
                    <strong className="text-gray-900 block">{row.name_bn}</strong>
                    <span className="text-gray-400 font-sans text-[11px]">{row.sku}</span>
                  </td>
                  <td className="p-4 font-sans font-bold">
                    {row.current_stock} {row.unit}
                  </td>
                  <td className="p-4 font-sans text-amber-700 font-bold">
                    {row.reserved_stock} {row.unit}
                  </td>
                  <td className="p-4 font-sans font-black">
                    <span className={Number(row.is_low_stock) ? 'text-rose-600' : 'text-emerald-700'}>
                      {row.available_stock} {row.unit}
                    </span>
                    {Number(row.is_low_stock) === 1 && (
                      <span className="ml-2 inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px]">
                        <AlertTriangle size={10} /> Low
                      </span>
                    )}
                  </td>
                  <td className="p-4 font-sans">{formatBDT(row.cost_price)}</td>
                  <td className="p-4 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setAdjustTarget(row);
                        setAdjQty('10');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-emerald-600 hover:text-white text-slate-700 font-bold transition"
                    >
                      স্টক অ্যাডজাস্ট
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-bold">
              <tr>
                <th className="p-4">সময়</th>
                <th className="p-4">পণ্য</th>
                <th className="p-4">ধরন</th>
                <th className="p-4">পরিমাণ</th>
                <th className="p-4">পূর্বের ➜ নতুন</th>
                <th className="p-4">রেফারেন্স / মন্তব্য</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="p-4 font-sans text-gray-500">
                    {new Date(m.created_at).toLocaleString('bn-BD')}
                  </td>
                  <td className="p-4 font-semibold text-gray-900">{m.name_bn}</td>
                  <td className="p-4">
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-sans font-bold text-[10px]">
                      {m.movement_type}
                    </span>
                  </td>
                  <td className="p-4 font-sans font-bold">
                    {m.quantity} {m.unit}
                  </td>
                  <td className="p-4 font-sans">
                    {m.previous_stock} ➜ <strong>{m.new_stock}</strong>
                  </td>
                  <td className="p-4 text-gray-500">
                    {m.reference_id && <span className="font-sans font-bold mr-1">[{m.reference_id}]</span>}
                    {m.remarks}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Stock Adjust Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <form
            onSubmit={handleAdjustSubmit}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="font-black text-base text-gray-900">স্টক পরিবর্তন: {adjustTarget.name_bn}</h3>
              <button type="button" onClick={() => setAdjustTarget(null)} className="text-gray-400">
                <X size={18} />
              </button>
            </div>

            <div>
              <label className="font-bold block mb-1">মুভমেন্ট টাইপ</label>
              <select
                value={adjType}
                onChange={(e) => setAdjType(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl font-sans"
              >
                <option value="STOCK_IN">STOCK_IN (নতুন মজুদ যোগ)</option>
                <option value="STOCK_OUT">STOCK_OUT (স্টক কমানো)</option>
                <option value="DAMAGED">DAMAGED (ক্ষতিগ্রস্ত পণ্য)</option>
                <option value="WASTED">WASTED (নষ্ট/মেয়াদোত্তীর্ণ)</option>
                <option value="ADJUSTMENT">ADJUSTMENT (সরাসরি মোট স্টক সেট)</option>
              </select>
            </div>

            <div>
              <label className="font-bold block mb-1">পরিমাণ ({adjustTarget.unit})</label>
              <input
                type="number"
                step="0.01"
                required
                value={adjQty}
                onChange={(e) => setAdjQty(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl font-sans"
              />
            </div>

            <div>
              <label className="font-bold block mb-1">মন্তব্য / কারণ</label>
              <input
                type="text"
                value={adjRemarks}
                onChange={(e) => setAdjRemarks(e.target.value)}
                placeholder="যেমন: অডিট সমন্বয় বা প্যাকেট নষ্ট"
                className="w-full px-3 py-2 border border-gray-200 rounded-xl"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl"
            >
              আপডেট করুন
            </button>
          </form>
        </div>
      )}

      {/* Purchase Restock Modal */}
      {showPurchase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <form
            onSubmit={handlePurchaseSubmit}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="font-black text-base text-gray-900">পাইকারি ক্রয় ও স্টক ইন (Purchase)</h3>
              <button type="button" onClick={() => setShowPurchase(false)} className="text-gray-400">
                <X size={18} />
              </button>
            </div>

            <div>
              <label className="font-bold block mb-1">সাপ্লায়ার</label>
              <select
                value={purSupplierId}
                onChange={(e) => setPurSupplierId(Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name_bn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold block mb-1">পণ্য</label>
              <select
                value={purProductId}
                onChange={(e) => setPurProductId(Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl"
              >
                {inventory.map((i) => (
                  <option key={i.product_id} value={i.product_id}>
                    {i.name_bn}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-bold block mb-1">পরিমাণ</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={purQty}
                  onChange={(e) => setPurQty(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl font-sans"
                />
              </div>
              <div>
                <label className="font-bold block mb-1">প্রতি ইউনিট ক্রয়মূল্য ৳</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={purCost}
                  onChange={(e) => setPurCost(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl font-sans"
                />
              </div>
            </div>

            <div>
              <label className="font-bold block mb-1">নগদ পরিশোধ (Paid Amount ৳)</label>
              <input
                type="number"
                step="0.01"
                value={purPaid}
                onChange={(e) => setPurPaid(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl font-sans"
              />
              <span className="text-[11px] text-gray-500 block mt-1 font-sans">
                মোট বিল: {formatBDT(Number(purQty) * Number(purCost))} • বাকি:{' '}
                {formatBDT(Math.max(0, Number(purQty) * Number(purCost) - Number(purPaid)))}
              </span>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl"
            >
              ক্রয় ইনভয়েস সেভ করুন
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
