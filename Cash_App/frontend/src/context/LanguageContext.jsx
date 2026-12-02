import { createContext, useContext, useState } from 'react';

const DICT = {
  bn: {
    appName: 'My Cash',
    tagline: 'স্মার্ট মানি, লোন ও বাকি খাতা',
    monitor: 'মনিটর',
    cashbook: 'খাতা',
    loansBaki: 'লোন ও বাকি',
    more: 'আরও',
    settings: 'সেটিংস',
    liquidCash: 'হাতের ও ব্যাংকের মোট টাকা',
    cardDue: 'ক্রেডিট কার্ড বকেয়া',
    myWallets: 'আমার ওয়ালেটসমূহ',
    addWallet: 'নতুন ওয়ালেট',
    categories: 'আয়-ব্যয়ের খাত (Categories)',
    addCategory: 'নতুন খাত',
    security: 'নিরাপত্তা ও পিন লক',
    profile: 'প্রোফাইল ও ভাষা',
    logout: 'লগআউট',
    logoutAll: 'সব ডিভাইস থেকে লগআউট',
    offlineMsg: 'আপনি এখন অফলাইনে আছেন — সংযোগ ফিরলে ডেটা সিঙ্ক হবে।',
  },
  en: {
    appName: 'My Cash',
    tagline: 'Smart Money, Loan & Shop Baki',
    monitor: 'Monitor',
    cashbook: 'Cashbook',
    loansBaki: 'Loans & Baki',
    more: 'More',
    settings: 'Settings',
    liquidCash: 'Total Liquid Cash',
    cardDue: 'Credit Card Due',
    myWallets: 'My Wallets',
    addWallet: 'Add Wallet',
    categories: 'Categories',
    addCategory: 'Add Category',
    security: 'Security & PIN Lock',
    profile: 'Profile & Language',
    logout: 'Logout',
    logoutAll: 'Logout All Devices',
    offlineMsg: 'You are offline — changes will sync when back online.',
  },
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => localStorage.getItem('my_cash_lang') || 'bn');

  const changeLanguage = (lang) => {
    const safe = lang === 'en' ? 'en' : 'bn';
    setLanguage(safe);
    localStorage.setItem('my_cash_lang', safe);
  };

  const t = (key) => DICT[language]?.[key] || DICT.bn[key] || key;

  return (
    <LanguageContext.Provider value={{ language, changeLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
