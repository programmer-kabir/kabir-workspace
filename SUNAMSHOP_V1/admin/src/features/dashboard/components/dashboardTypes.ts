import type { ComponentType } from 'react';
import type { TFunction } from 'i18next';
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  ClipboardList,
  DollarSign,
  FileText,
  Layers,
  Package,
  PlusSquare,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Tag,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';

export const QUICK_LINK_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  Users,
  FileText,
  Package,
  Tag,
  ShoppingBag,
  ShoppingCart,
  Receipt,
  Layers,
  Wallet,
  PlusSquare,
  SlidersHorizontal,
  DollarSign,
  ClipboardList,
  BarChart3,
  TrendingUp,
  ArrowLeftRight,
  AlertTriangle,
};

export const REPORT_DATE_PRESETS: [string, string, string][] = [
  ['today', 'আজ', 'Today'],
  ['yesterday', 'গতকাল', 'Yesterday'],
  ['last_7_days', 'গত ৭ দিন', 'Last 7 Days'],
  ['last_30_days', 'গত ৩০ দিন', 'Last 30 Days'],
  ['this_month', 'এই মাস', 'This Month'],
  ['last_month', 'গত মাস', 'Last Month'],
  ['this_month_last_year', 'গত বছরের এই মাস', 'This Month Last Year'],
  ['this_year', 'এই বছর', 'This Year'],
  ['last_year', 'গত বছর', 'Last Year'],
  ['current_fy', 'চলতি অর্থবছর', 'Current Financial Year'],
  ['last_fy', 'গত অর্থবছর', 'Last Financial Year'],
  ['custom', 'নিজের মতো তারিখ', 'Custom Range'],
];

export type AlertTabKey =
  | 'stock_alert'
  | 'purchase_dues'
  | 'sales_dues'
  | 'stock_expiry'
  | 'quotations';

export interface DashboardTotals {
  purchase: {
    total_purchase: number;
    purchase_due: number;
    purchase_paid: number;
    prev_due_paid: number;
    purchase_return: number;
    total_qty: number;
  };
  sales: {
    total_sell: number;
    sell_due: number;
    sell_paid: number;
    prev_due_paid: number;
    sell_return: number;
    invoice_count: number;
  };
  expenses: { total_expense: number; expense_paid: number; expense_due: number };
  profit_loss: { balance: number; yesterday_sales: number; total_products: number };
  account_report?: { total_in: number; total_out: number; net_flow: number; total_balance: number };
}

export interface ChartPoint {
  date: string;
  label: string;
  total_sell: number;
  total_purchase: number;
  total_expense: number;
}

export interface StockAlertItem {
  product_name: string;
  sku: string;
  location_name: string;
  qty_available: string;
  alert_quantity: string;
  unit_short_name: string;
}

export interface PurchaseDueItem {
  id: number;
  ref_no: string;
  transaction_date: string;
  supplier_name: string;
  location_name: string;
  due_amount: number;
}

export interface SalesDueItem {
  id: number;
  invoice_no: string;
  transaction_date: string;
  customer_name: string;
  location_name: string;
  due_amount: number;
}

export interface StockExpiryItem {
  product_name: string;
  sku: string;
  lot_number: string | null;
  exp_date: string;
  location_name: string;
  stock_left: string;
}

export interface QuotationItem {
  id: number;
  ref_no: string;
  transaction_date: string;
  customer_name: string;
  location_name: string;
  final_total: string;
}

export function buildDashboardKpiCards(isBn: boolean, t: TFunction, totals?: DashboardTotals) {
  return [
    {
      title: isBn ? 'মোট ক্রয় (Purchase)' : t('dashboard.purchase_data'),
      to: '/purchases',
      accentRing: 'bg-amber-500',
      badgeBg: 'bg-amber-500/15 text-amber-600 border border-amber-500/20',
      chevronClass: 'bg-slate-500/10 hover:bg-amber-500/15 hover:text-amber-600',
      heroValue: formatBDT(totals?.purchase.total_purchase ?? 0),
      icon: ShoppingBag,
      rows: [
        [isBn ? 'বাকি (Due)' : 'Due', formatBDT(totals?.purchase.purchase_due ?? 0)],
        [isBn ? 'পরিশোধিত' : 'Paid', formatBDT(totals?.purchase.purchase_paid ?? 0)],
        [isBn ? 'আগের বাকি পেমেন্ট' : 'Prev Due Paid', formatBDT(totals?.purchase.prev_due_paid ?? 0)],
        [isBn ? 'ফেরত (Return)' : 'Return', formatBDT(totals?.purchase.purchase_return ?? 0)],
        [isBn ? 'পণ্যের পরিমাণ' : 'Total Qty', Number(totals?.purchase.total_qty ?? 0).toFixed(2)],
      ],
    },
    {
      title: isBn ? 'মোট বিক্রয় (Sales)' : t('dashboard.sales_data'),
      to: '/sells',
      accentRing: 'bg-emerald-500',
      badgeBg: 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/20',
      chevronClass: 'bg-slate-500/10 hover:bg-emerald-500/15 hover:text-emerald-600',
      heroValue: formatBDT(totals?.sales.total_sell ?? 0),
      icon: ShoppingCart,
      rows: [
        [isBn ? 'বাকি (Due)' : 'Due', formatBDT(totals?.sales.sell_due ?? 0)],
        [isBn ? 'পরিশোধিত' : 'Paid', formatBDT(totals?.sales.sell_paid ?? 0)],
        [isBn ? 'আগের বাকি আদায়' : 'Prev Due Paid', formatBDT(totals?.sales.prev_due_paid ?? 0)],
        [isBn ? 'ফেরত (Return)' : 'Return', formatBDT(totals?.sales.sell_return ?? 0)],
        [isBn ? 'ইনভয়েস সংখ্যা' : 'Invoices', String(totals?.sales.invoice_count ?? 0)],
      ],
    },
    {
      title: isBn ? 'খরচ (Expenses)' : 'Expenses',
      to: '/expenses',
      accentRing: 'bg-sky-500',
      badgeBg: 'bg-sky-500/15 text-sky-600 border border-sky-500/20',
      chevronClass: 'bg-slate-500/10 hover:bg-sky-500/15 hover:text-sky-600',
      heroValue: formatBDT(totals?.expenses.total_expense ?? 0),
      icon: Wallet,
      rows: [
        [isBn ? 'পরিশোধিত' : 'Paid', formatBDT(totals?.expenses.expense_paid ?? 0)],
        [isBn ? 'বকেয়া' : 'Due', formatBDT(totals?.expenses.expense_due ?? 0)],
      ],
    },
    {
      title: isBn ? 'নিট ব্যালেন্স' : 'Net Balance',
      to: '/reports/profit-loss',
      accentRing: 'bg-violet-500',
      badgeBg: 'bg-violet-500/15 text-violet-600 border border-violet-500/20',
      chevronClass: 'bg-slate-500/10 hover:bg-violet-500/15 hover:text-violet-600',
      heroValue: formatBDT(totals?.profit_loss.balance ?? 0),
      icon: DollarSign,
      rows: [
        [isBn ? 'গতকালের বিক্রয়' : 'Yesterday Sales', formatBDT(totals?.profit_loss.yesterday_sales ?? 0)],
        [isBn ? 'সক্রিয় পণ্য' : 'Total Products', String(totals?.profit_loss.total_products ?? 0)],
      ],
    },
  ];
}
