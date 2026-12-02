import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  ChevronRight,
  CreditCard,
  Flame,
  Landmark,
  Plus,
  Scale,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import AmountText from '../components/common/AmountText';
import { MonthlyTrendChart, TopCategoriesDonut } from '../components/dashboard/MonitorCharts';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const WALLET_META = {
  cash: {
    label: 'নগদ ক্যাশ',
    icon: Banknote,
    accent: 'bg-emerald-500',
    iconCls: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/15',
  },
  mfs: {
    label: 'মোবাইল ব্যাংকিং',
    icon: Smartphone,
    accent: 'bg-pink-500',
    iconCls: 'text-pink-600 dark:text-pink-400 bg-pink-50 dark:bg-pink-500/15',
  },
  bank: {
    label: 'ব্যাংক অ্যাকাউন্ট',
    icon: Landmark,
    accent: 'bg-sky-500',
    iconCls: 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-500/15',
  },
  credit_card: {
    label: 'ক্রেডিট কার্ড',
    icon: CreditCard,
    accent: 'bg-amber-500',
    iconCls: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/15',
  },
};

export default function MonitorBoardPage({
  refreshTrigger,
  onNavigate,
  onQuickAdd,
  onOpenTxModal,
  onOpenReconcile,
  onOpenParty,
}) {
  const { wallets } = useAuth();
  const { language, t } = useLanguage();

  const [monthKey, setMonthKey] = useState(() => new Date().toISOString().slice(0, 7));
  const [monitor, setMonitor] = useState(null);

  useEffect(() => {
    apiRequest(`/dashboard/monitor?month=${monthKey}`)
      .then((res) => setMonitor(res.data))
      .catch(() => {});
  }, [monthKey, refreshTrigger]);

  const activeWallets = wallets.filter((w) => w.is_active);
  const kpis = monitor?.kpis || {
    liquid_cash: 0,
    total_receivables: 0,
    total_liabilities: 0,
    total_savings: 0,
    active_deposits: 0,
    active_assets: 0,
    net_worth: 0,
    loan_receivable: 0,
    loan_payable: 0,
    shop_baki: 0,
    shop_advance: 0,
    credit_card_due: 0,
    remaining_emi: 0,
  };
  const health = monitor?.health || {
    monthly_income: 0,
    operating_expense: 0,
    debt_outflow: 0,
    savings_rate_percent: 0,
    daily_burn_rate: 0,
    runway_days: null,
    overall_budget: null,
  };
  const alerts = monitor?.alerts || [];
  const charts = monitor?.charts || { monthly_trend: [], top_categories: [] };
  const recentTx = monitor?.recent_transactions || [];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight">আর্থিক সারসংক্ষেপ</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            নগদ, লোন, দোকান বাকি, সঞ্চয় এবং মাসিক প্রবাহ একসাথে
          </p>
        </div>
        <input
          type="month"
          value={monthKey}
          onChange={(e) => setMonthKey(e.target.value)}
          className="h-9 px-3 rounded-xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 text-xs font-semibold shadow-soft"
        />
      </div>

      {/* 1. Signature Deep Jade Net-Worth Hero Card */}
      <section className="rounded-3xl bg-gradient-to-br from-[#064E3B] via-[#065F46] to-[#047857] text-white p-6 shadow-elevated relative overflow-hidden space-y-5">
        <div className="absolute -right-20 -top-20 w-72 h-72 rounded-full bg-emerald-300/10 blur-3xl pointer-events-none" />

        <div className="relative flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-emerald-100/80">প্রকৃত নিট সম্পদ (Net Worth)</div>
            <div className="text-3xl sm:text-4xl font-extrabold tracking-tight mt-1 tabular-nums">
              <AmountText value={kpis.net_worth} />
            </div>
            <div className="text-xs text-emerald-100/80 mt-1.5">
              সঞ্চয় ও DPS: <span className="font-semibold text-white tabular-nums"><AmountText value={kpis.total_savings} /></span> • স্থায়ী সম্পদ: <span className="font-semibold text-white tabular-nums"><AmountText value={kpis.active_assets} /></span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onOpenTxModal('expense')}
              className="h-9 px-3.5 rounded-xl bg-white text-[#064E3B] hover:bg-emerald-50 text-xs font-bold flex items-center gap-1.5 shadow-sm transition"
            >
              <ArrowUpRight className="w-3.5 h-3.5" /> খরচ
            </button>
            <button
              type="button"
              onClick={() => onOpenTxModal('income')}
              className="h-9 px-3.5 rounded-xl bg-white/15 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <ArrowDownLeft className="w-3.5 h-3.5" /> আয়
            </button>
            <button
              type="button"
              onClick={() => onOpenTxModal('transfer')}
              className="h-9 px-3.5 rounded-xl bg-white/15 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" /> ট্রান্সফার
            </button>
            <button
              type="button"
              onClick={() => onOpenReconcile(activeWallets[0]?.id)}
              className="h-9 px-3.5 rounded-xl bg-white/15 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <Scale className="w-3.5 h-3.5" /> মিলাও
            </button>
          </div>
        </div>

        <div className="relative grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="rounded-2xl bg-black/20 backdrop-blur-sm border border-white/10 p-3.5">
            <div className="text-[11px] text-emerald-100/80">হাতে ও ব্যাংকে ক্যাশ</div>
            <div className="text-lg font-bold mt-0.5 tabular-nums"><AmountText value={kpis.liquid_cash} /></div>
          </div>
          <div className="rounded-2xl bg-black/20 backdrop-blur-sm border border-white/10 p-3.5">
            <div className="text-[11px] text-emerald-100/80">মোট পাওনা ও জামানত</div>
            <div className="text-lg font-bold text-emerald-300 mt-0.5 tabular-nums">+<AmountText value={kpis.total_receivables} /></div>
          </div>
          <div className="rounded-2xl bg-black/20 backdrop-blur-sm border border-white/10 p-3.5">
            <div className="text-[11px] text-emerald-100/80">মোট দেনা ও বাকি</div>
            <div className="text-lg font-bold text-rose-200 mt-0.5 tabular-nums">-<AmountText value={kpis.total_liabilities} /></div>
          </div>
          <div className="rounded-2xl bg-black/20 backdrop-blur-sm border border-white/10 p-3.5">
            <div className="text-[11px] text-emerald-100/80">দোকান বাকি / অগ্রিম</div>
            <div className="text-sm font-bold mt-1 flex items-center gap-1.5 tabular-nums">
              <span className="text-amber-200">-<AmountText value={kpis.shop_baki} /></span>
              <span className="text-white/30">/</span>
              <span className="text-emerald-200">+<AmountText value={kpis.shop_advance} /></span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Tactile Wallet Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#064E3B] dark:text-emerald-400" />
            {t('myWallets')}
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="text-xs text-[#064E3B] dark:text-emerald-400 font-semibold hover:underline flex items-center gap-0.5"
          >
            ওয়ালেট ম্যানেজ <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {activeWallets.map((w) => {
            const meta = WALLET_META[w.wallet_type] || WALLET_META.cash;
            const Icon = meta.icon;
            const isCard = w.wallet_type === 'credit_card';
            const usedPct = isCard && w.credit_limit ? Math.min(100, Math.round((w.balance / w.credit_limit) * 100)) : 0;

            return (
              <div
                key={w.id}
                className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-4 shadow-soft relative overflow-hidden space-y-3"
              >
                <div className={`absolute top-0 inset-x-0 h-1 ${meta.accent}`} />

                <div className="flex items-center justify-between pt-0.5">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${meta.iconCls}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-bold">{w.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {meta.label}
                        {w.account_last4 ? ` ••${w.account_last4}` : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenReconcile(w.id)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1 transition"
                  >
                    <Scale className="w-3 h-3" /> মিলাও
                  </button>
                </div>

                <div className={`text-2xl font-extrabold tabular-nums ${isCard ? 'text-amber-600 dark:text-amber-400' : ''}`}>
                  <AmountText value={w.balance} showDecimals />
                </div>

                {isCard && w.credit_limit && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>বাকি লিমিট: <AmountText value={w.available_credit} /></span>
                      <span>{usedPct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${usedPct > 80 ? 'bg-rose-500' : 'bg-amber-500'}`}
                        style={{ width: `${usedPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Asymmetric Bento Grid: Analytics & Cashflow vs Health & Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          <MonthlyTrendChart data={charts.monthly_trend} />

          {/* Recent Cashbook Table/List */}
          <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 shadow-soft overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold">সাম্প্রতিক লেনদেন</h3>
              <button
                type="button"
                onClick={() => onNavigate('transactions')}
                className="text-xs font-semibold text-[#064E3B] dark:text-emerald-400 hover:underline flex items-center gap-0.5"
              >
                সব দেখুন <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentTx.length === 0 ? (
                <div className="p-6 text-center space-y-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400">এই মাসে এখনো কোনো লেনদেন যোগ করা হয়নি।</p>
                  <button
                    type="button"
                    onClick={onQuickAdd}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-[#064E3B] dark:text-emerald-400 text-xs font-bold"
                  >
                    <Plus className="w-3.5 h-3.5" /> প্রথম লেনদেন যোগ করুন
                  </button>
                </div>
              ) : (
                recentTx.map((tx) => {
                  const catName = language === 'en' ? tx.category_name_en : tx.category_name_bn;
                  const isInc = tx.tx_type === 'income';
                  const isTr = tx.tx_type === 'transfer';
                  return (
                    <div key={tx.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          isInc
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : isTr
                            ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400'
                            : 'bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        }`}>
                          {isInc ? <ArrowDownLeft className="w-4 h-4" /> : isTr ? <ArrowLeftRight className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{catName || tx.note || tx.tx_type}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {tx.wallet_name} • {(tx.tx_date || '').slice(0, 10)}
                          </div>
                        </div>
                      </div>
                      <div className={`text-sm font-bold tabular-nums shrink-0 ${isInc ? 'text-emerald-600 dark:text-emerald-400' : isTr ? 'text-sky-600 dark:text-sky-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {isInc ? '+' : isTr ? '⇄ ' : '-'}
                        <AmountText value={tx.amount} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Column (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Health & Burn Rate Card */}
          <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-5 shadow-soft space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-amber-500" />
                মাসিক হেলথ ও বার্ন-রেট
              </h3>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                health.savings_rate_percent >= 20
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                  : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400'
              }`}>
                সেভিংস {health.savings_rate_percent}%
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200/70 dark:border-slate-800 p-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">মাসিক আয়</div>
                <div className="text-base font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                  +<AmountText value={health.monthly_income} />
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200/70 dark:border-slate-800 p-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">পরিচালন খরচ</div>
                <div className="text-base font-bold text-rose-600 dark:text-rose-400 mt-0.5 tabular-nums">
                  -<AmountText value={health.operating_expense} />
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200/70 dark:border-slate-800 p-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">দৈনিক গড় খরচ</div>
                <div className="text-base font-bold mt-0.5 tabular-nums"><AmountText value={health.daily_burn_rate} />/দিন</div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200/70 dark:border-slate-800 p-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">ক্যাশ রানওয়ে</div>
                <div className="text-base font-bold text-sky-600 dark:text-sky-400 mt-0.5 tabular-nums">
                  {health.runway_days !== null ? `~${health.runway_days} দিন` : '—'}
                </div>
              </div>
            </div>

            {health.overall_budget && (
              <div className="pt-1 space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">মাসিক বাজেট</span>
                  <span className={`font-bold tabular-nums ${
                    health.overall_budget.alert_level === 'exceeded'
                      ? 'text-rose-600 dark:text-rose-400'
                      : health.overall_budget.alert_level === 'warning'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}>
                    {health.overall_budget.percent_used}% (<AmountText value={health.overall_budget.spent_amount} /> / <AmountText value={health.overall_budget.limit_amount} />)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      health.overall_budget.alert_level === 'exceeded'
                        ? 'bg-rose-500'
                        : health.overall_budget.alert_level === 'warning'
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${Math.min(100, health.overall_budget.percent_used)}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Alerts Card */}
          {alerts.length > 0 && (
            <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-5 shadow-soft space-y-3">
              <h3 className="text-sm font-bold flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="w-4 h-4" />
                জরুরি অ্যালার্ট ({alerts.length})
              </h3>
              <div className="space-y-2">
                {alerts.map((al, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      if (al.party_id && onOpenParty) {
                        onOpenParty(al.party_id);
                      } else if (al.target_tab) {
                        onNavigate(al.target_tab === 'more' ? 'vaults' : al.target_tab);
                      }
                    }}
                    className={`w-full text-left rounded-xl p-3 border text-xs flex items-center justify-between gap-2 transition ${
                      al.severity === 'danger'
                        ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300'
                        : 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-200'
                    }`}
                  >
                    <div>
                      <div className="font-bold">{al.title}</div>
                      <div className="text-[11px] opacity-80">{al.detail}</div>
                    </div>
                    <ChevronRight className="w-4 h-4 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          <TopCategoriesDonut data={charts.top_categories} />
        </div>
      </div>
    </div>
  );
}
