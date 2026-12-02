import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken, setUnauthorizedHandler } from '../api/client';
import { useLanguage } from './LanguageContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { changeLanguage } = useLanguage();
  const [user, setUser] = useState(null);
  const [wallets, setWallets] = useState([]);
  const [walletSummary, setWalletSummary] = useState({ liquid_cash: 0, credit_card_due: 0 });
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pinUnlocked, setPinUnlocked] = useState(() => sessionStorage.getItem('my_cash_pin_ok') === '1');
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  const clearSession = useCallback(() => {
    setStoredToken(null);
    sessionStorage.removeItem('my_cash_pin_ok');
    setUser(null);
    setWallets([]);
    setCategories([]);
    setPinUnlocked(false);
    setNeedsOnboarding(false);
  }, []);

  const refreshWallets = useCallback(async () => {
    const res = await apiRequest('/wallets');
    setWallets(res.data.wallets || []);
    setWalletSummary(res.data.summary || { liquid_cash: 0, credit_card_due: 0 });
    return res.data;
  }, []);

  const refreshCategories = useCallback(async () => {
    const res = await apiRequest('/categories');
    setCategories(res.data.categories || []);
    return res.data.categories || [];
  }, []);

  const bootstrapSession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      const profileRes = await apiRequest('/profile');
      const profile = profileRes.data;
      setUser(profile);
      changeLanguage(profile.language);
      if (!profile.has_pin) {
        setPinUnlocked(true);
      }
      await Promise.all([refreshWallets(), refreshCategories()]);
    } catch {
      clearSession();
    } finally {
      setLoading(false);
    }
  }, [changeLanguage, clearSession, refreshCategories, refreshWallets]);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    bootstrapSession();
  }, [bootstrapSession, clearSession]);

  const login = async (identifier, password) => {
    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setStoredToken(res.data.token);
    setUser(res.data.user);
    changeLanguage(res.data.user.language);
    if (!res.data.user.has_pin) {
      setPinUnlocked(true);
      sessionStorage.setItem('my_cash_pin_ok', '1');
    } else {
      setPinUnlocked(true); // Just logged in with password
      sessionStorage.setItem('my_cash_pin_ok', '1');
    }
    await Promise.all([refreshWallets(), refreshCategories()]);
    return res.data;
  };

  const register = async (payload) => {
    const res = await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setStoredToken(res.data.token);
    setUser(res.data.user);
    changeLanguage(res.data.user.language);
    setPinUnlocked(true);
    sessionStorage.setItem('my_cash_pin_ok', '1');
    setNeedsOnboarding(Boolean(res.data.needs_onboarding));
    await Promise.all([refreshWallets(), refreshCategories()]);
    return res.data;
  };

  const logout = () => {
    clearSession();
  };

  const logoutAll = async () => {
    try {
      await apiRequest('/auth/logout-all', { method: 'POST', body: JSON.stringify({}) });
    } finally {
      clearSession();
    }
  };

  const unlockPin = async (pin) => {
    await apiRequest('/auth/pin-verify', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    });
    setPinUnlocked(true);
    sessionStorage.setItem('my_cash_pin_ok', '1');
  };

  const lockApp = () => {
    if (user?.has_pin) {
      setPinUnlocked(false);
      sessionStorage.removeItem('my_cash_pin_ok');
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        wallets,
        walletSummary,
        categories,
        loading,
        pinUnlocked,
        needsOnboarding,
        setNeedsOnboarding,
        login,
        register,
        logout,
        logoutAll,
        unlockPin,
        lockApp,
        refreshWallets,
        refreshCategories,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
