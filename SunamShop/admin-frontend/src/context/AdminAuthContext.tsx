import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { ADMIN_TOKEN_KEY, ADMIN_USER_KEY, adminFetch } from '../services/api';

export interface AdminUser {
  user_id?: number;
  id?: number;
  phone: string;
  full_name: string;
  role_id: number;
  role_name: string;
  role_display?: string;
}

interface AdminAuthContextValue {
  user: AdminUser | null;
  isHydrated: boolean;
  login: (phone: string, password: string) => Promise<{ success: boolean; message: string }>;
  logout: () => void;
}

const AdminAuthContext = createContext<AdminAuthContextValue | undefined>(undefined);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    async function verifySession() {
      try {
        const savedToken = localStorage.getItem(ADMIN_TOKEN_KEY);
        const savedUser = localStorage.getItem(ADMIN_USER_KEY);
        if (savedToken && savedUser) {
          const parsed = JSON.parse(savedUser) as AdminUser;
          if ([1, 2, 3, 4].includes(Number(parsed.role_id))) {
            setUser(parsed);
            const me = await adminFetch<AdminUser>('/auth/me');
            if (me.success && me.data && [1, 2, 3, 4].includes(Number(me.data.role_id))) {
              setUser(me.data);
              localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(me.data));
            } else if (me.status_code === 401 || me.status_code === 403) {
              localStorage.removeItem(ADMIN_TOKEN_KEY);
              localStorage.removeItem(ADMIN_USER_KEY);
              setUser(null);
            }
          }
        }
      } catch {
        // Ignore
      } finally {
        setIsHydrated(true);
      }
    }
    verifySession();
  }, []);

  const login = useCallback(async (phone: string, password: string) => {
    const res = await adminFetch<{ token: string; user: AdminUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone, password }),
    });

    if (!res.success || !res.data?.token) {
      return { success: false, message: res.message || 'লগইন ব্যর্থ হয়েছে।' };
    }

    if (![1, 2, 3, 4].includes(Number(res.data.user.role_id))) {
      return {
        success: false,
        message: 'এই পোর্টালটি কেবল অ্যাডমিন, স্টোর ম্যানেজার ও ডেলিভারি রাইডারদের জন্য সংরক্ষিত।',
      };
    }

    localStorage.setItem(ADMIN_TOKEN_KEY, res.data.token);
    localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(res.data.user));
    setUser(res.data.user);
    return { success: true, message: 'সফলভাবে লগইন হয়েছে।' };
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_USER_KEY);
    setUser(null);
  }, []);

  return (
    <AdminAuthContext.Provider value={{ user, isHydrated, login, logout }}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  return ctx;
}
