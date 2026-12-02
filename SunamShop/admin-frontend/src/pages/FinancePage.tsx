import React, { useEffect, useState, useCallback } from 'react';
import { Receipt, TrendingUp, Plus, Loader2 } from 'lucide-react';
import { adminFetch, formatBDT } from '../services/api';

export const FinancePage: React.FC<{ refreshSignal: number }> = ({ refreshSignal }) => {
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = today.slice(0, 8) + '01';

  const [startDate, setStartDate] = useState(monthStart);
  const [endDate, setEndDate] = useState(today);
  const [pnl, setPnl] = useState<any>(null);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [sales, setSales] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  // Add Expense form
  const [expCategory, setExpCategory] = useState('Packaging');
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(today);

  const loadData = useCallback(() => {
    setLoading(true);
    Promise.all([
      adminFetch(`/admin/reports/profit-loss?start_date=${startDate}&end_date=${endDate}`),
      adminFetch(`/admin/expenses?start_date=${startDate}&end_date=${endDate}`),
      adminFetch(`/admin/reports/sales?start_date=${startDate}&end_date=${endDate}`),
    ])
      .then(([pnlRes, expRes, salRes]) => {
        if (pnlRes.success) setPnl(pnlRes.data);
        if (expRes.success && Array.isArray(expRes.data)) setExpenses(expRes.data);
        if (salRes.success && Array.isArray(salRes.data)) setSales(salRes.data);
      })
      .finally(() => setLoading(false));
  }, [startDate, endDate, refreshSignal]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await adminFetch('/admin/expenses', {
      method: 'POST',
      body: JSON.stringify({
        expense_category: expCategory,
        title: expTitle,
        amount: Number(expAmount),
        expense_date: expDate,
      }),
    });
    if (res.success) {
      setExpTitle('');
      setExpAmount('');
      setMsg(res.message);
      loadData();
    } else {
      alert(res.message);
    }
  };

  return (
    <div className="p-6 sm:p-8 space-y-8">
      {/* Date Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-2 font-bold text-gray-700">
          <TrendingUp size={16} className="text-emerald-600" />
          <span>আয়-ব্যয় ও লাভ-ক্ষতি রিপোর্ট (Exact DECIMAL PnL)</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-1.5 border border-gray-200 rounded-xl font-sans"
          />
          <span>থেকে</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-1.5 border border-gray-200 rounded-xl font-sans"
          />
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
      ) : (
        <>
          {/* PnL Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-gray-200">
              <span className="text-[11px] text-gray-500 block">পণ্য বিক্রয় (Revenue)</span>
              <strong className="text-lg font-black text-gray-900 font-sans">
                {formatBDT(pnl?.product_revenue)}
              </strong>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-gray-200">
              <span className="text-[11px] text-gray-500 block">ক্রয়মূল্য (COGS)</span>
              <strong className="text-lg font-black text-slate-700 font-sans">
                {formatBDT(pnl?.cogs)}
              </strong>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-gray-200">
              <span className="text-[11px] text-gray-500 block">গ্রস প্রফিট (Gross)</span>
              <strong className="text-lg font-black text-emerald-700 font-sans">
                {formatBDT(pnl?.gross_profit)}
              </strong>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-gray-200">
              <span className="text-[11px] text-gray-500 block">ডেলিভারি আয়</span>
              <strong className="text-lg font-black text-blue-700 font-sans">
                {formatBDT(pnl?.delivery_income)}
              </strong>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-gray-200">
              <span className="text-[11px] text-gray-500 block">অপারেটিং খরচ</span>
              <strong className="text-lg font-black text-rose-600 font-sans">
                {formatBDT(pnl?.operating_expenses)}
              </strong>
            </div>
            <div className="bg-emerald-700 text-white p-4 rounded-2xl shadow-sm">
              <span className="text-[11px] text-emerald-100 block">নিট লাভ (Net Profit)</span>
              <strong className="text-xl font-black font-sans">{formatBDT(pnl?.net_profit)}</strong>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Expenses List */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-4">
              <h3 className="font-bold text-base text-gray-900 border-b border-gray-100 pb-3 flex items-center gap-2">
                <Receipt size={17} className="text-rose-500" />
                <span>ব্যবসায়িক খরচের তালিকা ({expenses.length})</span>
              </h3>

              {expenses.length === 0 ? (
                <p className="text-xs text-gray-400 py-8 text-center">এই সময়ে কোনো খরচ রেকর্ড করা হয়নি।</p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {expenses.map((ex) => (
                    <div
                      key={ex.id}
                      className="p-3 rounded-xl bg-gray-50 flex items-center justify-between"
                    >
                      <div>
                        <strong className="text-gray-900 block">{ex.title}</strong>
                        <span className="text-gray-500 font-sans">
                          {ex.expense_category} • {ex.expense_date}
                        </span>
                      </div>
                      <strong className="font-sans text-rose-600">{formatBDT(ex.amount)}</strong>
                    </div>
                  ))}
                </div>
              )}

              {/* Daily Sales Table */}
              {sales.length > 0 && (
                <div className="pt-4 border-t border-gray-100">
                  <h4 className="font-bold text-xs text-gray-700 mb-2">দৈনিক বিক্রয় সারসংক্ষেপ</h4>
                  <div className="space-y-1.5 text-xs">
                    {sales.map((s) => (
                      <div key={s.sale_date} className="flex justify-between p-2 rounded-lg bg-emerald-50/40 font-sans">
                        <span>{s.sale_date} ({s.orders_count} অর্ডার)</span>
                        <strong className="text-emerald-700">{formatBDT(s.total_sales)}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Add Expense Form */}
            <form
              onSubmit={handleAddExpense}
              className="lg:col-span-5 bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-4 h-fit text-xs"
            >
              <h3 className="font-bold text-base text-gray-900 border-b border-gray-100 pb-3 flex items-center gap-2">
                <Plus size={16} className="text-emerald-600" /> নতুন খরচ এন্ট্রি (Add Expense)
              </h3>

              <div>
                <label className="font-bold block mb-1">খরচের খাত (Category)</label>
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl font-sans"
                >
                  <option value="Packaging">Packaging (পলিথিন / ব্যাগ / বরফ)</option>
                  <option value="Fuel">Delivery Fuel (রাইডার জ্বালানি)</option>
                  <option value="Salary">Staff Salary (কর্মচারী বেতন)</option>
                  <option value="Rent">Shop / Hub Rent (ভাড়া)</option>
                  <option value="Utilities">Utilities (বিদ্যুৎ / ইন্টারনেট)</option>
                </select>
              </div>

              <div>
                <label className="font-bold block mb-1">বিবরণ / শিরোনাম *</label>
                <input
                  type="text"
                  required
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder="যেমন: বাজার পলিথিন ও বরফ ক্রয়"
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold block mb-1">টাকার পরিমাণ ৳ *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl font-sans"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">তারিখ</label>
                  <input
                    type="date"
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl font-sans"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl"
              >
                খরচ সংরক্ষণ করুন
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
};
