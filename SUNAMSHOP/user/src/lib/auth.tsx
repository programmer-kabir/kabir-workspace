import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getUserToken, setUserToken, userApi } from './api';

export interface PortalUser {
  id: number;
  business_id: number;
  first_name: string;
  last_name: string | null;
  username: string;
  phone: string | null;
  email: string | null;
  language: 'bn' | 'en';
  profile_photo: string | null;
}

interface AuthResponse {
  token?: string;
  user: PortalUser;
  roles: string[];
  contact_id: number | null;
  investor_id: number | null;
  is_approved_investor?: boolean;
  investor_discount_percent?: number;
  business?: { name?: string };
}

interface AuthContextValue {
  user: PortalUser | null;
  roles: string[];
  contactId: number | null;
  investorId: number | null;
  isApprovedInvestor: boolean;
  investorDiscountPercent: number;
  businessName: string;
  loading: boolean;
  login: (loginId: string, password: string) => Promise<void>;
  register: (payload: { name: string; phone: string; password: string; address: string }) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PortalUser | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [contactId, setContactId] = useState<number | null>(null);
  const [investorId, setInvestorId] = useState<number | null>(null);
  const [isApprovedInvestor, setIsApprovedInvestor] = useState(false);
  const [investorDiscountPercent, setInvestorDiscountPercent] = useState(0);
  const [businessName, setBusinessName] = useState('SunamShop');
  const [loading, setLoading] = useState<boolean>(() => Boolean(getUserToken()));

  const applySession = (data: AuthResponse) => {
    setUser(data.user);
    setRoles(data.roles ?? []);
    setContactId(data.contact_id ?? null);
    setInvestorId(data.investor_id ?? null);
    setIsApprovedInvestor(Boolean(data.is_approved_investor));
    setInvestorDiscountPercent(Number(data.investor_discount_percent ?? 0));
    if (data.business?.name) {
      setBusinessName(data.business.name);
    }
  };

  const refresh = useCallback(async () => {
    if (!getUserToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await userApi<AuthResponse>('/auth/me.php');
      applySession(data);
    } catch {
      setUserToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null);
      setRoles([]);
      setContactId(null);
      setInvestorId(null);
      setIsApprovedInvestor(false);
      setInvestorDiscountPercent(0);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'sunamshop_user_token' && !e.newValue) {
        onUnauthorized();
      }
    };
    window.addEventListener('sunamshop:unauthorized', onUnauthorized);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('sunamshop:unauthorized', onUnauthorized);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const login = async (loginId: string, password: string) => {
    const data = await userApi<AuthResponse>('/auth/login.php', {
      method: 'POST',
      body: JSON.stringify({ login: loginId, password }),
    });
    if (data.token) {
      setUserToken(data.token);
    }
    applySession(data);
  };

  const register = async (payload: {
    name: string;
    phone: string;
    password: string;
    address: string;
  }) => {
    const data = await userApi<AuthResponse>('/auth/register.php', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data.token) {
      setUserToken(data.token);
    }
    applySession(data);
  };

  const logout = async () => {
    try {
      await userApi('/auth/logout.php', { method: 'POST' });
    } catch {
      // ignore network error on logout
    } finally {
      setUserToken(null);
      setUser(null);
      setRoles([]);
      setContactId(null);
      setInvestorId(null);
      setIsApprovedInvestor(false);
      setInvestorDiscountPercent(0);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        roles,
        contactId,
        investorId,
        isApprovedInvestor,
        investorDiscountPercent,
        businessName,
        loading,
        login,
        register,
        logout,
        refresh,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
