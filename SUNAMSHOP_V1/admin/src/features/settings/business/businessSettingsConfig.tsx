import React from 'react';
import {
  Boxes,
  Building2,
  CreditCard,
  Gift,
  Hash,
  Info,
  LayoutDashboard,
  MonitorSmartphone,
  Package,
  Palette,
  Percent,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Users,
} from 'lucide-react';

export interface BusinessSettingsData {
  business: Record<string, unknown>;
  settings: Record<string, Record<string, unknown>>;
  modules_unlocked: boolean;
  meta: {
    units: { id: number; actual_name: string }[];
    tax_rates: { id: number; name: string; amount: string }[];
  };
}

export type GetGroupFieldFn = <T = unknown>(group: string, key: string, fallback: T) => T;
export type SetGroupFieldFn = (group: string, key: string, val: unknown) => void;

export function InfoTip({ tip }: { tip: string }) {
  return (
    <span title={tip} className="inline-flex items-center text-sky-600 cursor-help ml-1 align-middle">
      <Info className="w-3.5 h-3.5" />
    </span>
  );
}

export interface TabDef {
  key:
    | 'business'
    | 'tax'
    | 'product'
    | 'contact'
    | 'sale'
    | 'pos'
    | 'purchase'
    | 'payment'
    | 'dashboard'
    | 'system'
    | 'prefixes'
    | 'reward_points'
    | 'modules'
    | 'custom_labels';
  num: string;
  labelBn: string;
  labelEn: string;
  descBn: string;
  descEn: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const TABS: TabDef[] = [
  {
    key: 'business',
    num: '01',
    labelBn: 'ব্যবসা (Business)',
    labelEn: 'Business',
    descBn: 'ব্যবসার নাম, মুদ্রা, স্টক পদ্ধতি, তারিখ ও লোগো কনফিগার করুন',
    descEn: 'Company info, currency, accounting method, date format & logo',
    icon: Building2,
  },
  {
    key: 'tax',
    num: '02',
    labelBn: 'ট্যাক্স (Tax)',
    labelEn: 'Tax',
    descBn: 'ভ্যাট/ট্যাক্স নম্বর ও ইনলাইন ট্যাক্স সেটিংস',
    descEn: 'Tax labels, registration numbers & inline line-item tax',
    icon: Percent,
  },
  {
    key: 'product',
    num: '03',
    labelBn: 'পণ্য (Product)',
    labelEn: 'Product',
    descBn: 'SKU প্রিফিক্স, ডিফল্ট ইউনিট, মেয়াদ, ব্র্যান্ড ও র‍্যাক সেটিংস',
    descEn: 'SKU prefix, default unit, expiry, categories, brands & warranty',
    icon: Package,
  },
  {
    key: 'contact',
    num: '04',
    labelBn: 'কন্টাক্ট (Contact)',
    labelEn: 'Contact',
    descBn: 'কাস্টমারদের ডিফল্ট ক্রেডিট লিমিট নির্ধারণ করুন',
    descEn: 'Default customer credit limit policy',
    icon: Users,
  },
  {
    key: 'sale',
    num: '05',
    labelBn: 'বিক্রয় (Sale)',
    labelEn: 'Sale',
    descBn: 'ডিফল্ট ডিসকাউন্ট, বিক্রয় ট্যাক্স, ওভারসেলিং ও কমিশন এজেন্ট',
    descEn: 'Default discount, sales tax, overselling & commission rules',
    icon: ShoppingCart,
  },
  {
    key: 'pos',
    num: '06',
    labelBn: 'POS Mode',
    labelEn: 'POS Mode',
    descBn: 'পয়েন্ট অফ সেল স্ক্রিনের বাটন, শর্টকাট ও ওয়েইং স্কেল সেটিংস',
    descEn: 'POS checkout toggles, receipt options & barcode weighing scale',
    icon: MonitorSmartphone,
  },
  {
    key: 'purchase',
    num: '07',
    labelBn: 'ক্রয় (Purchase)',
    labelEn: 'Purchase',
    descBn: 'ক্রয় মূল্য আপডেট, লট নম্বর ও অর্ডার রিকুইজিশন চালু করুন',
    descEn: 'Purchase pricing edits, lot tracking, PO & requisition options',
    icon: ShoppingBag,
  },
  {
    key: 'payment',
    num: '08',
    labelBn: 'পেমেন্ট (Payment)',
    labelEn: 'Payment',
    descBn: 'ক্যাশ ডিনোমিনেশন নোট ও স্ট্রিক্ট চেকিং সেটিংস',
    descEn: 'Cash drawer denominations & payment validation checks',
    icon: CreditCard,
  },
  {
    key: 'dashboard',
    num: '09',
    labelBn: 'ড্যাশবোর্ড (Dashboard)',
    labelEn: 'Dashboard',
    descBn: 'ড্যাশবোর্ডে মেয়াদোত্তীর্ণ স্টক সতর্কতা দেখানোর দিন নির্ধারণ',
    descEn: 'Configure stock expiry alert window on dashboard',
    icon: LayoutDashboard,
  },
  {
    key: 'system',
    num: '10',
    labelBn: 'সিস্টেম ও থিম',
    labelEn: 'System & Theme',
    descBn: 'টেবিল পেজিনেশন ও সাইটের লাইভ থিম কালার কাস্টমাইজ করুন',
    descEn: 'Datatable defaults, tooltips & live workspace theme colors',
    icon: Palette,
  },
  {
    key: 'prefixes',
    num: '11',
    labelBn: 'Prefixes',
    labelEn: 'Prefixes',
    descBn: 'ক্রয়, বিক্রয়, পেমেন্ট, ড্রাফট ও খরচের অটো-রেফারেন্স প্রিফিক্স',
    descEn: 'Custom reference prefixes for invoices, payments & vouchers',
    icon: Hash,
  },
  {
    key: 'reward_points',
    num: '12',
    labelBn: 'Reward Points',
    labelEn: 'Reward Points',
    descBn: 'কাস্টমার লয়্যালটি পয়েন্ট অর্জন ও রিডিম করার নিয়ম',
    descEn: 'Customer loyalty points earning & redemption thresholds',
    icon: Gift,
  },
  {
    key: 'modules',
    num: '13',
    labelBn: 'Modules',
    labelEn: 'Modules',
    descBn: 'পিন-সুরক্ষিত সিস্টেম মডিউল চালু বা বন্ধ করুন',
    descEn: 'PIN-protected feature modules enable/disable controls',
    icon: Boxes,
  },
  {
    key: 'custom_labels',
    num: '14',
    labelBn: 'Custom Labels',
    labelEn: 'Custom Labels',
    descBn: 'কাস্টম পেমেন্ট মেথড ও অতিরিক্ত ফিল্ডের নাম সেট করুন',
    descEn: 'Customize custom payment names & module custom fields',
    icon: Tag,
  },
];

export type TabKey = TabDef['key'];

export const POS_TOGGLE_OPTIONS: [string, string][] = [
  ['disable_pay_checkout', 'Disable Pay & Checkout'],
  ['disable_draft', 'Disable Draft'],
  ['disable_express_checkout', 'Disable Express Checkout'],
  ['hide_product_suggestion', 'Hide Product Suggestion'],
  ['hide_recent_trans', 'Hide Recent Transactions'],
  ['disable_discount', 'Disable Discount'],
  ['disable_order_tax', 'Disable Order Tax'],
  ['is_pos_subtotal_editable', 'Subtotal Editable'],
  ['disable_suspend', 'Disable Suspend Sale'],
  ['enable_transaction_date', 'Enable Transaction Date on POS'],
  ['print_invoice_on_suspend', 'Print Invoice on Suspend'],
  ['enable_service_staff_in_product_line', 'Enable Service Staff in Product Line'],
  ['is_service_staff_required', 'Service Staff Required'],
  ['disable_credit_sale_button', 'Disable Credit Sale Button'],
  ['enable_weighing_scale', 'Enable Weighing Scale'],
  ['show_invoice_scheme', 'Show Invoice Scheme'],
  ['show_invoice_layout', 'Show Invoice Layout'],
  ['show_pricing_on_product_suggesstion', 'Show Pricing on Product Suggestion'],
];

export const PREFIX_FIELDS: [string, string][] = [
  ['purchase', 'ক্রয় (Purchase)'],
  ['purchase_return', 'ক্রয় ফেরত'],
  ['purchase_requisition', 'Purchase Requisition'],
  ['purchase_order', 'Purchase Order'],
  ['stock_transfer', 'Stock Transfer'],
  ['stock_adjustment', 'স্টক অ্যাডজাস্টমেন্ট'],
  ['sell_return', 'বিক্রয় ফেরত'],
  ['expenses', 'খরচ'],
  ['contacts', 'কন্টাক্ট'],
  ['purchase_payment', 'Purchase Payment'],
  ['sell_payment', 'Sell Payment'],
  ['expense_payment', 'Expense Payment'],
  ['business_location', 'ব্যবসার শাখা'],
  ['username', 'ইউজারনেম'],
  ['subscription', 'Subscription No.'],
  ['draft', 'ড্রাফট'],
  ['sales_order', 'Sales Order'],
];

export const MODULE_LIST: [string, string][] = [
  ['purchases', 'Purchases'],
  ['add_sale', 'Add Sale'],
  ['pos', 'POS'],
  ['stock_transfers', 'Stock Transfers'],
  ['stock_adjustment', 'Stock Adjustment'],
  ['expenses', 'Expenses'],
  ['account', 'Account'],
  ['tables', 'Tables'],
  ['modifiers', 'Modifiers'],
  ['service_staff', 'Service Staff'],
  ['booking', 'Booking'],
  ['kitchen', 'Kitchen'],
  ['subscription', 'Subscription'],
  ['types_of_service', 'Types of Service'],
];

export function ToggleCard({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <label
      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-medium cursor-pointer transition-all ${
        checked
          ? 'border-sky-500/35 bg-sky-500/8'
          : 'border-slate-500/15 bg-slate-500/3 hover:bg-slate-500/8'
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="shrink-0 accent-sky-600"
      />
      <span className="leading-snug">{label}</span>
    </label>
  );
}
