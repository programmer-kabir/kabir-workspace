import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User } from '@/types';
import { AUTH_TOKEN_KEY, AUTH_USER_KEY, fetchApi } from '@/lib/api';

interface AuthActionResult {
  success: boolean;
  message: string;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isHydrated: boolean;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  login: (phone: string, password: string) => Promise<AuthActionResult>;
  register: (fullName: string, phone: string, password: string, email?: string) => Promise<AuthActionResult>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  useEffect(() => {
    async function initAuth() {
      try {
        const savedToken = localStorage.getItem(AUTH_TOKEN_KEY);
        const savedUser = localStorage.getItem(AUTH_USER_KEY);
        if (savedToken && savedUser) {
          setToken(savedToken);
          setUser(JSON.parse(savedUser));
          // Verify token freshness quietly
          const meRes = await fetchApi<User>('/auth/me');
          if (meRes.success && meRes.data) {
            setUser(meRes.data);
            localStorage.setItem(AUTH_USER_KEY, JSON.stringify(meRes.data));
          } else if (meRes.status_code === 401) {
            localStorage.removeItem(AUTH_TOKEN_KEY);
            localStorage.removeItem(AUTH_USER_KEY);
            setToken(null);
            setUser(null);
          }
        }
      } catch {
        // Ignore parse failures
      } finally {
        setIsHydrated(true);
      }
    }
    initAuth();
  }, []);

  const persistSession = (nextToken: string, nextUser: User) => {
    setToken(nextToken);
    setUser(nextUser);
    try {
      localStorage.setItem(AUTH_TOKEN_KEY, nextToken);
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(nextUser));
    } catch {
      // Ignore
    }
  };

  const login = useCallback(async (phone: string, password: string): Promise<AuthActionResult> => {
    const res = await fetchApi<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone, password }),
    });
    if (res.success && res.data?.token) {
      persistSession(res.data.token, res.data.user);
      setIsAuthModalOpen(false);
      return { success: true, message: res.message || 'লগইন সফল হয়েছে!' };
    }
    return { success: false, message: res.message || 'লগইন ব্যর্থ হয়েছে। মোবাইল নম্বর ও পাসওয়ার্ড চেক করুন।' };
  }, []);

  const register = useCallback(
    async (fullName: string, phone: string, password: string, email?: string): Promise<AuthActionResult> => {
      const res = await fetchApi<{ token: string; user: User }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ full_name: fullName, phone, password, email: email || undefined }),
      });
      if (res.success && res.data?.token) {
        persistSession(res.data.token, res.data.user);
        setIsAuthModalOpen(false);
        return { success: true, message: res.message || 'রেজিস্ট্রেশন সফল হয়েছে!' };
      }
      return { success: false, message: res.message || 'রেজিস্ট্রেশন ব্যর্থ হয়েছে। অনুগ্রহ করে তথ্য চেক করুন।' };
    },
    []
  );

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    try {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(AUTH_USER_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const openAuthModal = useCallback(() => setIsAuthModalOpen(true), []);
  const closeAuthModal = useCallback(() => setIsAuthModalOpen(false), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isHydrated,
        isAuthModalOpen,
        openAuthModal,
        closeAuthModal,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
