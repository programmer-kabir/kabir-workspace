import React, { createContext, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import i18n from './i18n';
import { ADMIN_TOKEN_KEY, apiRequest, getStoredToken, setStoredToken } from './api';
import { setMoneyFormatConfig } from './formatters';
import { useTheme, type ThemeConfig } from './theme-context';

export interface UserProfile {
  id: number;
  business_id: number;
  role_id: number | null;
  role_name: string | null;
  role_display_name: string | null;
  prefix: string | null;
  first_name: string;
  last_name: string | null;
  username: string;
  email: string | null;
  language: 'bn' | 'en';
  profile_photo: string | null;
  more_info_json?: Record<string, string>;
  bank_details_json?: Record<string, string>;
}

export interface BusinessInfo {
  id: number;
  business_code: string;
  name: string;
  logo?: string | null;
  currency_symbol: string;
  currency_symbol_placement?: 'before' | 'after';
  currency_precision?: number;
  theme_config?: Partial<ThemeConfig> | null;
}

export interface BusinessLocation {
  id: number;
  location_id: string;
  name: string;
  landmark: string | null;
}

interface AuthContextValue {
  user: UserProfile | null;
  business: BusinessInfo | null;
  locations: BusinessLocation[];
  permissions: string[];
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  switchLanguage: (lang: 'bn' | 'en') => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const { patchTheme, setTheme } = useTheme();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [business, setBusiness] = useState<BusinessInfo | null>(null);
  const [locations, setLocations] = useState<BusinessLocation[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const applySession = (data: {
    user: UserProfile;
    business: BusinessInfo | null;
    locations: BusinessLocation[];
    permissions: string[];
  }) => {
    setUser(data.user);
    setBusiness(data.business);
    setLocations(data.locations);
    setPermissions(data.permissions);
    if (data.business) {
      setMoneyFormatConfig({
        symbol: data.business.currency_symbol || '৳',
        placement: data.business.currency_symbol_placement === 'after' ? 'after' : 'before',
        precision:
          typeof data.business.currency_precision === 'number'
            ? data.business.currency_precision
            : Number(data.business.currency_precision ?? 2),
      });
      if (data.business.theme_config && typeof data.business.theme_config === 'object') {
        const tc = data.business.theme_config;
        if (tc.sidebarBg && tc.layoutBg) {
          setTheme(tc as ThemeConfig);
        } else {
          patchTheme(tc);
        }
      }
    }
    const lang = data.user.language === 'en' ? 'en' : 'bn';
    i18n.changeLanguage(lang);
    localStorage.setItem('sunamshop_lang', lang);
    document.documentElement.lang = lang;
  };

  const refreshMe = async () => {
    if (!getStoredToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest<{
        user: UserProfile;
        business: BusinessInfo | null;
        locations: BusinessLocation[];
        permissions: string[];
      }>('/auth/me');
      applySession(data);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshMe();
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      queryClient.clear();
      setUser(null);
      setBusiness(null);
      setLocations([]);
      setPermissions([]);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === ADMIN_TOKEN_KEY && !e.newValue) {
        onUnauthorized();
      }
    };
    window.addEventListener('sunamshop:unauthorized', onUnauthorized);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('sunamshop:unauthorized', onUnauthorized);
      window.removeEventListener('storage', onStorage);
    };
  }, [queryClient]);

  const login = async (username: string, password: string) => {
    const data = await apiRequest<{
      token: string;
      user: UserProfile;
      business: BusinessInfo | null;
      locations: BusinessLocation[];
      permissions: string[];
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setStoredToken(data.token);
    applySession(data);
  };

  const logout = async () => {
    try {
      if (getStoredToken()) {
        await apiRequest('/auth/logout', { method: 'POST' });
      }
    } finally {
      setStoredToken(null);
      queryClient.clear();
      setUser(null);
      setPermissions([]);
    }
  };

  const switchLanguage = async (lang: 'bn' | 'en') => {
    await i18n.changeLanguage(lang);
    localStorage.setItem('sunamshop_lang', lang);
    document.documentElement.lang = lang;
    if (getStoredToken()) {
      await apiRequest('/auth/language', {
        method: 'POST',
        body: JSON.stringify({ language: lang }),
      }).catch(() => undefined);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        business,
        locations,
        permissions,
        loading,
        login,
        logout,
        refreshMe,
        switchLanguage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
