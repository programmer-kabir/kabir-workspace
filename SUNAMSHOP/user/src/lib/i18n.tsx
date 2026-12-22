import React, { createContext, useContext, useState } from 'react';

export type Lang = 'bn' | 'en';

const DICT = {
  bn: {
    overview: 'হোম',
    order: 'অর্ডার',
    ordersNav: 'হিসাব',
    purchases: 'আমার কেনাকাটা',
    dues: 'বকেয়া ও পেমেন্ট',
    investor: 'ইনভেস্টর',
    profile: 'প্রোফাইল',
    logout: 'লগআউট',
    welcomeBack: 'স্বাগতম',
    customerBadge: 'কাস্টমার',
    investorBadge: 'ইনভেস্টর ★ ২% ছাড়',
    investorRoleBadge: 'ইনভেস্টর',
    shopAccount: 'আমার শপ হিসাব (কাস্টমার)',
    investmentAccount: 'আমার ইনভেস্টমেন্ট (শেয়ার)',
    investorSavings: '২% ইনভেস্টর ছাড় সাশ্রয়',
    pendingOrders: 'পেন্ডিং অর্ডার',
    netPayableDue: 'মোট বকেয়া',
    totalPurchases: 'মোট কেনাকাটা',
    totalPaid: 'মোট পরিশোধিত',
    currentDue: 'বর্তমান বকেয়া',
    investorSlot: 'ইনভেস্টর স্লট',
    shareValue: 'শেয়ারের মূল্য',
    verifiedPaid: 'ভেরিফায়েড জমা',
    pendingVerify: 'যাচাইাধীন',
    recentPurchases: 'সাম্প্রতিক কেনাকাটা',
    topProducts: 'সবচেয়ে বেশি কেনা পণ্য',
    monthlyChart: 'মাসিক কেনাকাটা ও পেমেন্ট',
    viewAll: 'সব দেখুন →',
    dueAlertTitle: 'আপনার বকেয়া রয়েছে',
    dueAlertAction: 'বকেয়া ও পেমেন্ট দেখুন',
    printReceipt: 'রিসিট প্রিন্ট করুন',
    invoices: 'ইনভয়েস তালিকা',
    dueInvoices: 'বকেয়া ইনভয়েস',
    shopPayments: 'শপের পেমেন্ট',
    sharePayments: 'শেয়ার পেমেন্ট',
    paymentHistory: 'পেমেন্ট হিস্ট্রি',
    noDueInvoices: 'কোনো বকেয়া ইনভয়েস নেই।',
    noPaymentsYet: 'এখনো কোনো পেমেন্ট রেকর্ড নেই।',
    paid: 'পরিশোধিত',
    partial: 'আংশিক পরিশোধ',
    due: 'বাকি',
    cancelled: 'বাতিল',
    pendingApproval: 'অনুমোদনের অপেক্ষায়',
    kycPendingTitle: 'KYC তথ্য এখনো অসম্পূর্ণ (KYC Pending)',
    kycPendingHint: 'আপনার স্লটটি নিশ্চিত হয়েছে। অ্যাডমিনের কাছে এনআইডি ও নমিনির তথ্য জমা দিলে অফিশিয়াল সার্টিফিকেট ও চুক্তিপত্র সক্রিয় হবে।',
    viewSlip: 'স্লিপ দেখুন',
    paymentSlip: 'পেমেন্ট স্লিপ / স্ক্রিনশট',
    close: 'বন্ধ করুন',
    openingBalance: 'প্রারম্ভিক ব্যালেন্স',
    totalReturns: 'রিটার্ন',
    advance: 'অ্যাডভান্স',
    netDue: 'নিট বকেয়া',
    searchInvoice: 'ইনভয়েস নম্বর খুঁজুন...',
    allStatus: 'সব স্ট্যাটাস',
    details: 'বিস্তারিত',
    noInvoices: 'কোনো কেনাকাটার ইনভয়েস পাওয়া যায়নি।',
    investorPaymentsTitle: 'ইনভেস্টর পেমেন্টসমূহ',
    slotDetails: 'স্লট বিবরণ',
    kycNominee: 'KYC ও নমিনি',
    noInvestorLinked: 'আপনার অ্যাকাউন্টের সাথে এখনো কোনো ইনভেস্টর স্লট যুক্ত নেই।',
    allPayments: 'সব পেমেন্ট',
  },
  en: {
    overview: 'Home',
    order: 'Order',
    ordersNav: 'Orders',
    purchases: 'My Purchases',
    dues: 'Due & Payments',
    investor: 'Investor',
    profile: 'Profile',
    logout: 'Logout',
    welcomeBack: 'Welcome back',
    customerBadge: 'Customer',
    investorBadge: 'Investor ★ 2% Off',
    investorRoleBadge: 'Investor',
    shopAccount: 'My Shop Account (Customer)',
    investmentAccount: 'My Investment (Share)',
    investorSavings: '2% Investor Savings',
    pendingOrders: 'Pending Orders',
    netPayableDue: 'Net Payable Due',
    totalPurchases: 'Total Purchases',
    totalPaid: 'Total Paid',
    currentDue: 'Current Due',
    investorSlot: 'Investor Slot',
    shareValue: 'Share Value',
    verifiedPaid: 'Verified Paid',
    pendingVerify: 'Pending Verify',
    recentPurchases: 'Recent Purchases',
    topProducts: 'Top Purchased Items',
    monthlyChart: 'Monthly Purchases vs Paid',
    viewAll: 'View all →',
    dueAlertTitle: 'Outstanding Balance Notice',
    dueAlertAction: 'View Due & Payments',
    printReceipt: 'Print Receipt',
    invoices: 'Invoices',
    dueInvoices: 'Due Invoices',
    shopPayments: 'Shop Payments',
    sharePayments: 'Share Payments',
    paymentHistory: 'Payment History',
    noDueInvoices: 'No outstanding due invoices.',
    noPaymentsYet: 'No payments recorded yet.',
    paid: 'Paid',
    partial: 'Partial',
    due: 'Due',
    cancelled: 'Cancelled',
    pendingApproval: 'Pending Approval',
    kycPendingTitle: 'KYC Documents Pending',
    kycPendingHint: 'Your slot is confirmed. Please submit your NID & Nominee details to admin to activate official certificate & agreement downloads.',
    viewSlip: 'View Slip',
    paymentSlip: 'Payment Slip / Screenshot',
    close: 'Close',
    openingBalance: 'Opening Balance',
    totalReturns: 'Returns',
    advance: 'Advance',
    netDue: 'Net Due',
    searchInvoice: 'Search invoice no...',
    allStatus: 'All Status',
    details: 'Details',
    noInvoices: 'No purchase invoices found.',
    investorPaymentsTitle: 'Investor Payments',
    slotDetails: 'Slot Details',
    kycNominee: 'KYC & Nominee',
    noInvestorLinked: 'No investor slot is linked to your account yet.',
    allPayments: 'All Payments',
  },
} as const;

export type DictKey = keyof (typeof DICT)['en'];

export function formatBilingualName(raw: string | null | undefined, lang: Lang): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  const m = s.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  if (!m) return s;
  const bnPart = m[1].trim();
  const enPart = m[2].trim();
  if (lang === 'en' && enPart) return enPart;
  if (lang === 'bn' && bnPart) return bnPart;
  return s;
}

export function formatPayMethod(method: string | null | undefined, lang: Lang = 'bn'): string {
  const m = String(method || '').toLowerCase();
  if (lang === 'bn') {
    if (m === 'cash') return 'ক্যাশ';
    if (m === 'bkash') return 'বিকাশ';
    if (m === 'nagad') return 'নগদ';
    if (m === 'bank_transfer' || m === 'bank_deposit') return 'ব্যাংক';
    if (m === 'card') return 'কার্ড';
    if (m === 'cheque') return 'চেক';
    if (m === 'advance') return 'অ্যাডভান্স';
  }
  return m.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) || '—';
}

interface LangContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  toggleLang: () => void;
  t: (k: DictKey) => string;
}

const LangContext = createContext<LangContextValue | null>(null);

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem('sunamshop_user_lang');
    return saved === 'en' ? 'en' : 'bn';
  });

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem('sunamshop_user_lang', l);
  };

  const toggleLang = () => setLang(lang === 'bn' ? 'en' : 'bn');
  const t = (k: DictKey) => DICT[lang][k];

  return (
    <LangContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLang(): LangContextValue {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useLang must be used inside LangProvider');
  return ctx;
}
