import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Calendar,
  CheckCircle2,
  Clock,
  Landmark,
  PiggyBank,
  Plus,
  Receipt,
  ShieldAlert,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import AmountText from '../components/common/AmountText';
import { useAuth } from '../context/AuthContext';

export default function VaultsPage() {
  const { wallets, categories, refreshWallets } = useAuth();
  const activeWallets = useMemo(() => wallets.filter((w) => w.is_active), [wallets]);
  const nonCardWallets = useMemo(() => activeWallets.filter((w) => w.wallet_type !== 'credit_card'), [activeWallets]);

  const [section, setSection] = useState('savings'); // savings | assets | budgets | emi_bills
  const [payWalletId, setPayWalletId] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Savings state
  const [goals, setGoals] = useState([]);
  const [totalSaved, setTotalSaved] = useState(0);
  const [sTitle, setSTitle] = useState('');
  const [sType, setSType] = useState('goal');
  const [sTarget, setSTarget] = useState('');
  const [sMonthly, setSMonthly] = useState('');
  const [sAmtMap, setSAmtMap] = useState({});

  // Assets & Deposits state
  const [assets, setAssets] = useState([]);
  const [assetSummary, setAssetSummary] = useState({ active_deposits: 0, active_investments_assets: 0 });
  const [aTitle, setATitle] = useState('');
  const [aType, setAType] = useState('security_deposit');
  const [aHolder, setAHolder] = useState('');
  const [aInvested, setAInvested] = useState('');
  const [aDeductWallet, setADeductWallet] = useState('');
  const [refundTarget, setRefundTarget] = useState(null);
  const [refAmt, setRefAmt] = useState('');
  const [dedAmt, setDedAmt] = useState('0');

  // Budgets state
  const [monthKey, setMonthKey] = useState(() => new Date().toISOString().slice(0, 7));
  const [budgets, setBudgets] = useState([]);
  const [overallSpent, setOverallSpent] = useState(0);
  const [bBudgetCatId, setBBudgetCatId] = useState('');
  const [bBudgetLimit, setBBudgetLimit] = useState('');

  // EMI & Bills state
  const [emiLoans, setEmiLoans] = useState([]);
  const [emiTotalRem, setEmiTotalRem] = useState(0);
  const [bills, setBills] = useState([]);
  const [eTitle, setETitle] = useState('');
  const [eLender, setELender] = useState('');
  const [eTotalPayable, setETotalPayable] = useState('');
  const [eInstAmt, setEInstAmt] = useState('');
  const [eTotalInst, setETotalInst] = useState('12');
  const [eDueDate, setEDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [bTitle, setBTitle] = useState('');
  const [bFlow, setBFlow] = useState('expense');
  const [bFreq, setBFreq] = useState('monthly');
  const [bAmount, setBAmount] = useState('');
  const [bDay, setBDay] = useState('5');
  const [bCatId, setBCatId] = useState('10');

  useEffect(() => {
    if (!payWalletId && nonCardWallets[0]?.id) {
      setPayWalletId(String(nonCardWallets[0].id));
    }
  }, [nonCardWallets, payWalletId]);

  const loadAll = useCallback(async () => {
    try {
      const [savRes, astRes, budRes, emiRes, billRes] = await Promise.all([
        apiRequest('/savings'),
        apiRequest('/assets'),
        apiRequest(`/budgets?month=${monthKey}`),
        apiRequest('/emi'),
        apiRequest('/bills'),
      ]);
      setGoals(savRes.data.savings_goals || []);
      setTotalSaved(savRes.data.total_saved || 0);
      setAssets(astRes.data.assets || []);
      setAssetSummary(astRes.data.summary || { active_deposits: 0, active_investments_assets: 0 });
      setBudgets(budRes.data.budgets || []);
      setOverallSpent(budRes.data.overall_spent || 0);
      setEmiLoans(emiRes.data.emi_loans || []);
      setEmiTotalRem(emiRes.data.total_remaining_payable || 0);
      setBills(billRes.data.bills || []);
    } catch {
      // ignore
    }
  }, [monthKey]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const notify = (m, e = '') => {
    setMsg(m);
    setErr(e);
  };

  // Savings handlers
  const handleAddSaving = async (e) => {
    e.preventDefault();
    notify('', '');
    try {
      await apiRequest('/savings', {
        method: 'POST',
        body: JSON.stringify({
          title: sTitle,
          goal_type: sType,
          target_amount: Number(sTarget),
          monthly_installment: sMonthly ? Number(sMonthly) : null,
        }),
      });
      setSTitle('');
      setSTarget('');
      setSMonthly('');
      await loadAll();
      notify('নতুন সঞ্চয় লক্ষ্য/DPS যুক্ত হয়েছে');
    } catch (e2) {
      notify('', e2.message);
    }
  };

  const handleSavingMove = async (goalId, action) => {
    notify('', '');
    const amt = Number(sAmtMap[goalId] || 0);
    if (amt <= 0) {
      notify('', 'টাকার পরিমাণ লিখুন');
      return;
    }
    try {
      await apiRequest(`/savings/${goalId}/${action}`, {
        method: 'POST',
        body: JSON.stringify({ wallet_id: Number(payWalletId), amount: amt }),
      });
      setSAmtMap((prev) => ({ ...prev, [goalId]: '' }));
      await Promise.all([refreshWallets(), loadAll()]);
      notify(action === 'deposit' ? 'সঞ্চয়ে টাকা জমা হয়েছে' : 'সঞ্চয় থেকে টাকা ওয়ালেটে আনা হয়েছে');
    } catch (e2) {
      notify('', e2.message);
    }
  };

  // Assets & Deposits handlers
  const handleAddAsset = async (e) => {
    e.preventDefault();
    notify('', '');
    try {
      await apiRequest('/assets', {
        method: 'POST',
        body: JSON.stringify({
          asset_type: aType,
          title: aTitle,
          holder_name: aHolder,
          invested_amount: Number(aInvested),
          deduct_wallet_id: aDeductWallet ? Number(aDeductWallet) : null,
        }),
      });
      setATitle('');
      setAHolder('');
      setAInvested('');
      setADeductWallet('');
      await Promise.all([refreshWallets(), loadAll()]);
      notify('জামানত / সম্পদ যুক্ত হয়েছে');
    } catch (e2) {
      notify('', e2.message);
    }
  };

  const handleRefundSubmit = async (e) => {
    e.preventDefault();
    if (!refundTarget) return;
    notify('', '');
    try {
      await apiRequest(`/assets/${refundTarget.id}/refund`, {
        method: 'POST',
        body: JSON.stringify({
          refund_amount: Number(refAmt || 0),
          deduction_amount: Number(dedAmt || 0),
          wallet_id: Number(payWalletId),
        }),
      });
      setRefundTarget(null);
      await Promise.all([refreshWallets(), loadAll()]);
      notify('জামানত/সম্পদ নিষ্পত্তি সম্পন্ন হয়েছে');
    } catch (e2) {
      notify('', e2.message);
    }
  };

  // Budget handler
  const handleSaveBudget = async (e) => {
    e.preventDefault();
    notify('', '');
    try {
      await apiRequest('/budgets', {
        method: 'POST',
        body: JSON.stringify({
          category_id: bBudgetCatId ? Number(bBudgetCatId) : null,
          month_key: monthKey,
          limit_amount: Number(bBudgetLimit),
        }),
      });
      setBBudgetLimit('');
      await loadAll();
      notify('মাসিক বাজেট সংরক্ষিত হয়েছে');
    } catch (e2) {
      notify('', e2.message);
    }
  };

  // EMI & Bill handlers
  const handleAddEmi = async (e) => {
    e.preventDefault();
    notify('', '');
    try {
      await apiRequest('/emi', {
        method: 'POST',
        body: JSON.stringify({
          title: eTitle,
          lender_name: eLender,
          principal_amount: Number(eTotalPayable),
          total_payable: Number(eTotalPayable),
          installment_amount: Number(eInstAmt),
          total_installments: Number(eTotalInst),
          next_due_date: eDueDate,
        }),
      });
      setETitle('');
      setELender('');
      setETotalPayable('');
      setEInstAmt('');
      await loadAll();
      notify('নতুন EMI / কিস্তি যুক্ত হয়েছে');
    } catch (e2) {
      notify('', e2.message);
    }
  };

  const handlePayEmi = async (emi) => {
    notify('', '');
    try {
      await apiRequest(`/emi/${emi.id}/pay`, {
        method: 'POST',
        body: JSON.stringify({ wallet_id: Number(payWalletId) }),
      });
      await Promise.all([refreshWallets(), loadAll()]);
      notify(`${emi.title}-এর কিস্তি পরিশোধ সফল হয়েছে`);
    } catch (e2) {
      notify('', e2.message);
    }
  };

  const handleAddBill = async (e) => {
    e.preventDefault();
    notify('', '');
    try {
      await apiRequest('/bills', {
        method: 'POST',
        body: JSON.stringify({
          title: bTitle,
          flow_type: bFlow,
          frequency: bFreq,
          amount: Number(bAmount),
          day_of_month: Number(bDay),
          category_id: bCatId ? Number(bCatId) : null,
          wallet_id: payWalletId ? Number(payWalletId) : null,
        }),
      });
      setBTitle('');
      setBAmount('');
      await loadAll();
      notify('নতুন ফিক্সড বিল/আয় যুক্ত হয়েছে');
    } catch (e2) {
      notify('', e2.message);
    }
  };

  const handlePayBill = async (bill) => {
    notify('', '');
    try {
      await apiRequest(`/bills/${bill.id}/pay`, {
        method: 'POST',
        body: JSON.stringify({ wallet_id: Number(payWalletId || bill.wallet_id) }),
      });
      await Promise.all([refreshWallets(), loadAll()]);
      notify(`${bill.title} সম্পন্ন হয়েছে`);
    } catch (e2) {
      notify('', e2.message);
    }
  };

  return (
    <div className="space-y-4">
      {msg && (
        <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/30 px-4 py-3 text-xs text-emerald-400">
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-2xl bg-rose-500/15 border border-rose-500/30 px-4 py-3 text-xs text-rose-300">
          {err}
        </div>
      )}

      {/* Sub-navigation inside Vaults */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {[
            { id: 'savings', label: 'সঞ্চয় ও DPS', icon: PiggyBank },
            { id: 'assets', label: 'জামানত ও সম্পদ', icon: TrendingUp },
            { id: 'budgets', label: 'মাসিক বাজেট', icon: Target },
            { id: 'emi_bills', label: 'EMI ও বিল', icon: Landmark },
          ].map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSection(s.id)}
                className={`h-9 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 shadow-soft transition ${
                  section === s.id
                    ? 'bg-[#064E3B] dark:bg-emerald-500 text-white dark:text-slate-950'
                    : 'bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {s.label}
              </button>
            );
          })}
        </div>

        <select
          value={payWalletId}
          onChange={(e) => setPayWalletId(e.target.value)}
          className="h-9 px-3 rounded-xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 text-xs shadow-soft"
        >
          {nonCardWallets.map((w) => (
            <option key={w.id} value={w.id}>ওয়ালেট: {w.name} (৳{w.balance})</option>
          ))}
        </select>
      </div>

      {/* SECTION 1: SAVINGS / DPS / FDR */}
      {section === 'savings' && (
        <section className="rounded-3xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold flex items-center gap-2">
              <PiggyBank className="w-4 h-4 text-emerald-500" />
              সঞ্চয় লক্ষ্য, DPS ও FDR
            </h2>
            <span className="text-xs font-bold text-emerald-500">
              মোট জমা: <AmountText value={totalSaved} />
            </span>
          </div>

          <div className="space-y-3">
            {goals.length === 0 ? (
              <p className="text-xs text-slate-400">কোনো সঞ্চয় লক্ষ্য বা DPS এখনো যোগ করা হয়নি।</p>
            ) : (
              goals.map((g) => (
                <div
                  key={g.id}
                  className="rounded-2xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold flex items-center gap-2">
                        <span>{g.title}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 uppercase">
                          {g.goal_type}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        জমা: <AmountText value={g.current_amount} /> / লক্ষ্য: <AmountText value={g.target_amount} /> ({g.progress_percent}%)
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/savings/${g.id}`, { method: 'DELETE' });
                        loadAll();
                      }}
                      className="p-1.5 text-slate-400 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${g.progress_percent}%` }} />
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="1"
                      value={sAmtMap[g.id] || ''}
                      onChange={(e) => setSAmtMap((prev) => ({ ...prev, [g.id]: e.target.value }))}
                      placeholder={g.monthly_installment ? `কিস্তি ৳${g.monthly_installment}` : 'টাকা লিখুন'}
                      className="flex-1 h-9 px-3 rounded-xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleSavingMove(g.id, 'deposit')}
                      className="h-9 px-3 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-1"
                    >
                      <ArrowDownToLine className="w-3.5 h-3.5" /> জমা
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSavingMove(g.id, 'withdraw')}
                      className="h-9 px-3 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-bold flex items-center gap-1"
                    >
                      <ArrowUpFromLine className="w-3.5 h-3.5" /> উত্তোলন
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleAddSaving} className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <input
              type="text"
              required
              value={sTitle}
              onChange={(e) => setSTitle(e.target.value)}
              placeholder="নাম (জরুরি ফান্ড / DPS)"
              className="col-span-2 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs"
            />
            <select
              value={sType}
              onChange={(e) => setSType(e.target.value)}
              className="h-10 px-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs"
            >
              <option value="goal">Savings Goal</option>
              <option value="dps">DPS</option>
              <option value="fdr">FDR</option>
              <option value="emergency">Emergency Fund</option>
            </select>
            <input
              type="number"
              required
              min="1"
              value={sTarget}
              onChange={(e) => setSTarget(e.target.value)}
              placeholder="লক্ষ্য ৳"
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs"
            />
            <button
              type="submit"
              className="h-10 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> যোগ করুন
            </button>
          </form>
        </section>
      )}

      {/* SECTION 2: SECURITY DEPOSITS & ASSETS */}
      {section === 'assets' && (
        <section className="rounded-3xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-base font-bold flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-sky-400" />
              জামানত ও স্থায়ী সম্পদ (বাসা অ্যাডভান্স / গোল্ড / বিনিয়োগ)
            </h2>
            <div className="text-xs space-x-3">
              <span className="text-sky-400">জামানত: <AmountText value={assetSummary.active_deposits} /></span>
              <span className="text-emerald-400">সম্পদ: <AmountText value={assetSummary.active_investments_assets} /></span>
            </div>
          </div>

          <div className="space-y-2.5">
            {assets.length === 0 ? (
              <p className="text-xs text-slate-400">কোনো জামানত বা সম্পদ এখনো যোগ করা হয়নি।</p>
            ) : (
              assets.map((a) => (
                <div
                  key={a.id}
                  className="rounded-2xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-bold flex items-center gap-2">
                      <span>{a.title}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800">
                        {a.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {a.holder_name ? `${a.holder_name} • ` : ''}
                      জমা: <AmountText value={a.invested_amount} /> • বর্তমান মূল্য: <AmountText value={a.current_value} />
                      {a.deducted_amount > 0 && ` • কর্তন: ৳${a.deducted_amount}`}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {a.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => {
                          setRefundTarget(a);
                          setRefAmt(String(a.current_value));
                          setDedAmt('0');
                        }}
                        className="h-8 px-3 rounded-xl bg-sky-500 text-slate-950 font-bold text-xs"
                      >
                        রিফান্ড / বিক্রি
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/assets/${a.id}`, { method: 'DELETE' });
                        loadAll();
                      }}
                      className="p-1.5 text-slate-400 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleAddAsset} className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <input
              type="text"
              required
              value={aTitle}
              onChange={(e) => setATitle(e.target.value)}
              placeholder="নাম (বাসা ভাড়া অ্যাডভান্স)"
              className="col-span-2 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs"
            />
            <select
              value={aType}
              onChange={(e) => setAType(e.target.value)}
              className="h-10 px-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs"
            >
              <option value="security_deposit">জামানত/অ্যাডভান্স</option>
              <option value="investment">বিনিয়োগ/শেয়ার</option>
              <option value="gold_property">স্বর্ণ/জমি</option>
              <option value="equipment">ইকুইপমেন্ট</option>
            </select>
            <input
              type="text"
              value={aHolder}
              onChange={(e) => setAHolder(e.target.value)}
              placeholder="বাড়িওয়ালা / মাধ্যম"
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs"
            />
            <input
              type="number"
              required
              min="1"
              value={aInvested}
              onChange={(e) => setAInvested(e.target.value)}
              placeholder="টাকা ৳"
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs"
            />
            <button
              type="submit"
              className="h-10 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
            >
              + যোগ করুন
            </button>
            <div className="col-span-2 sm:col-span-4 flex items-center gap-2 text-xs">
              <span className="text-slate-400">এখনই ওয়ালেট থেকে কাটলে সিলেক্ট করুন (ঐচ্ছিক):</span>
              <select
                value={aDeductWallet}
                onChange={(e) => setADeductWallet(e.target.value)}
                className="h-9 px-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs"
              >
                <option value="">ওয়ালেট থেকে কাটবেন না (আগে দেওয়া)</option>
                {nonCardWallets.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </div>
          </form>

          {refundTarget && (
            <form onSubmit={handleRefundSubmit} className="rounded-2xl bg-slate-50 dark:bg-[#0B0F14] border border-sky-500/40 p-4 space-y-3">
              <div className="text-sm font-bold">{refundTarget.title} — ফেরত ও কর্তন হিসাব</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">ওয়ালেটে ফেরত পেলেন (৳)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={refAmt}
                    onChange={(e) => setRefAmt(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">মেরামত/কর্তন খরচ (৳)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={dedAmt}
                    onChange={(e) => setDedAmt(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 text-xs"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setRefundTarget(null)} className="px-4 h-9 rounded-xl bg-slate-800 text-xs">
                  বাতিল
                </button>
                <button type="submit" className="px-4 h-9 rounded-xl bg-sky-500 text-slate-950 font-bold text-xs">
                  নিষ্পত্তি সেভ করুন
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* SECTION 3: MONTHLY BUDGETS & GUARDRAILS */}
      {section === 'budgets' && (
        <section className="rounded-3xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Target className="w-4 h-4 text-rose-400" />
              মাসিক বাজেট ও গার্ডরেল (মোট খরচ: <AmountText value={overallSpent} />)
            </h2>
            <input
              type="month"
              value={monthKey}
              onChange={(e) => setMonthKey(e.target.value)}
              className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs"
            />
          </div>

          <div className="space-y-3">
            {budgets.length === 0 ? (
              <p className="text-xs text-slate-400">এই মাসের জন্য এখনো কোনো বাজেট সেট করা হয়নি।</p>
            ) : (
              budgets.map((b) => {
                const barColor =
                  b.alert_level === 'exceeded'
                    ? 'bg-rose-500'
                    : b.alert_level === 'warning'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500';

                return (
                  <div
                    key={b.id}
                    className="rounded-2xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between text-sm font-bold">
                      <div className="flex items-center gap-2">
                        <span>{b.category_name_bn}</span>
                        {b.alert_level !== 'ok' && (
                          <span className={`text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1 ${b.alert_level === 'exceeded' ? 'bg-rose-500/15 text-rose-400' : 'bg-amber-500/15 text-amber-400'}`}>
                            <ShieldAlert className="w-3 h-3" />
                            {b.alert_level === 'exceeded' ? 'সীমা অতিক্রম!' : '৮০%+ ব্যবহৃত'}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/budgets/${b.id}`, { method: 'DELETE' });
                          loadAll();
                        }}
                        className="text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-400">
                      <span>খরচ: <AmountText value={b.spent_amount} /></span>
                      <span>সীমা: <AmountText value={b.limit_amount} /> ({b.percent_used}%)</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.min(100, b.percent_used)}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={handleSaveBudget} className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <select
              value={bBudgetCatId}
              onChange={(e) => setBBudgetCatId(e.target.value)}
              className="col-span-2 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs"
            >
              <option value="">সর্বমোট মাসিক বাজেট (Overall)</option>
              {categories
                .filter((c) => c.type === 'expense')
                .map((c) => (
                  <option key={c.id} value={c.id}>{c.name_bn}</option>
                ))}
            </select>
            <input
              type="number"
              required
              min="1"
              value={bBudgetLimit}
              onChange={(e) => setBBudgetLimit(e.target.value)}
              placeholder="সর্বোচ্চ সীমা (৳)"
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs"
            />
            <button type="submit" className="h-10 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs">
              বাজেট সেভ করুন
            </button>
          </form>
        </section>
      )}

      {/* SECTION 4: EMI & RECURRING BILLS */}
      {section === 'emi_bills' && (
        <div className="space-y-6">
          <section className="rounded-3xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Landmark className="w-4 h-4 text-amber-400" />
                ব্যাংক / এনজিও / কিস্তি লোন (EMI)
              </h2>
              <span className="text-xs font-bold text-amber-400">মোট বাকি: <AmountText value={emiTotalRem} /></span>
            </div>

            <div className="space-y-2.5">
              {emiLoans.map((emi) => {
                const pct = Math.min(100, Math.round((emi.paid_amount / emi.total_payable) * 100));
                return (
                  <div key={emi.id} className="rounded-2xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold">{emi.title}</div>
                        <div className="text-[11px] text-slate-400">
                          {emi.lender_name} • কিস্তি {emi.paid_installments}/{emi.total_installments} • পরবর্তী: {emi.next_due_date}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {emi.status === 'active' ? (
                          <button type="button" onClick={() => handlePayEmi(emi)} className="h-8 px-3 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs">
                            কিস্তি দিন (৳{emi.installment_amount})
                          </button>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 text-[11px] font-semibold">Completed</span>
                        )}
                        <button type="button" onClick={async () => { await apiRequest(`/emi/${emi.id}`, { method: 'DELETE' }); loadAll(); }} className="p-1.5 text-slate-400 hover:text-rose-400">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-amber-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddEmi} className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <input type="text" required value={eTitle} onChange={(e) => setETitle(e.target.value)} placeholder="লোনের নাম" className="col-span-2 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs" />
              <input type="text" required value={eLender} onChange={(e) => setELender(e.target.value)} placeholder="প্রতিষ্ঠান" className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs" />
              <input type="number" required min="1" value={eTotalPayable} onChange={(e) => setETotalPayable(e.target.value)} placeholder="মোট টাকা" className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs" />
              <input type="number" required min="1" value={eInstAmt} onChange={(e) => setEInstAmt(e.target.value)} placeholder="প্রতি কিস্তি" className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs" />
              <button type="submit" className="h-10 rounded-xl bg-indigo-500 text-white font-bold text-xs">+ EMI যোগ</button>
              <div className="col-span-2 sm:col-span-3 flex items-center gap-2 text-xs">
                <span className="text-slate-400">কিস্তি:</span>
                <input type="number" min="1" value={eTotalInst} onChange={(e) => setETotalInst(e.target.value)} className="w-16 h-9 px-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs" />
                <span className="text-slate-400">তারিখ:</span>
                <input type="date" value={eDueDate} onChange={(e) => setEDueDate(e.target.value)} className="h-9 px-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs" />
              </div>
            </form>
          </section>

          <section className="rounded-3xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Receipt className="w-4 h-4 text-sky-400" />
              মাসিক ফিক্সড বিল ও সাবস্ক্রিপশন
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {bills.map((b) => (
                <div key={b.id} className="rounded-2xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold flex items-center gap-1.5">
                      <span>{b.title}</span>
                      {b.is_paid_current_period ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] flex items-center gap-0.5"><CheckCircle2 className="w-3 h-3" /> Paid</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 text-[10px] flex items-center gap-0.5"><Clock className="w-3 h-3" /> Pending</span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                      <Calendar className="w-3 h-3" /> {b.day_of_month} তারিখ • <AmountText value={b.amount} />
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => handlePayBill(b)} className="h-8 px-3 rounded-xl bg-sky-500 text-slate-950 text-xs font-bold">
                      {b.flow_type === 'income' ? 'গ্রহণ' : 'পরিশোধ'}
                    </button>
                    <button type="button" onClick={async () => { await apiRequest(`/bills/${b.id}`, { method: 'DELETE' }); loadAll(); }} className="p-1.5 text-slate-400 hover:text-rose-400">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddBill} className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <input type="text" required value={bTitle} onChange={(e) => setBTitle(e.target.value)} placeholder="বিল নাম" className="col-span-2 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs" />
              <select value={bFlow} onChange={(e) => setBFlow(e.target.value)} className="h-10 px-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs">
                <option value="expense">বিল খরচ</option>
                <option value="income">নিয়মিত আয়</option>
              </select>
              <select value={bFreq} onChange={(e) => setBFreq(e.target.value)} className="h-10 px-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs">
                <option value="monthly">মাসিক</option>
                <option value="weekly">সাপ্তাহিক</option>
                <option value="yearly">বাৎসরিক</option>
              </select>
              <input type="number" required min="1" value={bAmount} onChange={(e) => setBAmount(e.target.value)} placeholder="টাকা ৳" className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs" />
              <button type="submit" className="h-10 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs">+ বিল যোগ</button>
              <div className="col-span-2 sm:col-span-3 flex items-center gap-2 text-xs">
                <span className="text-slate-400">তারিখ:</span>
                <input type="number" min="1" max="31" value={bDay} onChange={(e) => setBDay(e.target.value)} className="w-16 h-9 px-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs" />
                <select value={bCatId} onChange={(e) => setBCatId(e.target.value)} className="flex-1 h-9 px-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-xs">
                  {categories.filter((c) => c.type === bFlow).map((c) => <option key={c.id} value={c.id}>{c.name_bn}</option>)}
                </select>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
