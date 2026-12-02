import { createContext, useContext, useState } from 'react';

const PrivacyContext = createContext(null);

export function PrivacyProvider({ children }) {
  const [hideBalances, setHideBalances] = useState(() => localStorage.getItem('my_cash_hide_bal') === '1');

  const togglePrivacy = () => {
    setHideBalances((prev) => {
      const next = !prev;
      localStorage.setItem('my_cash_hide_bal', next ? '1' : '0');
      return next;
    });
  };

  const formatMoney = (value, { showDecimals = false, language = 'bn' } = {}) => {
    if (hideBalances) {
      return '৳ •••••';
    }
    const num = Number(value || 0);
    const locale = language === 'bn' ? 'bn-BD' : 'en-BD';
    const formatted = new Intl.NumberFormat(locale, {
      minimumFractionDigits: showDecimals ? 2 : 0,
      maximumFractionDigits: showDecimals ? 2 : 0,
    }).format(num);
    return `৳ ${formatted}`;
  };

  return (
    <PrivacyContext.Provider value={{ hideBalances, togglePrivacy, formatMoney }}>
      {children}
    </PrivacyContext.Provider>
  );
}

export function usePrivacy() {
  return useContext(PrivacyContext);
}
