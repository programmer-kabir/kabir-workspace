import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AuthUser, studioApi } from '../services/api';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  setAuthenticatedUser: (user: AuthUser) => void;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const refreshSession = useCallback(async () => {
    try {
      const me = await studioApi.getMe();
      setUser(me.authenticated && me.user ? me.user : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();

    const handleExpired = () => {
      setUser((prev) => {
        if (prev !== null) {
          setSessionNotice('Your session expired. Please sign in again.');
        }
        return null;
      });
    };

    window.addEventListener('renderpy:auth-expired', handleExpired);
    return () => window.removeEventListener('renderpy:auth-expired', handleExpired);
  }, [refreshSession]);

  const setAuthenticatedUser = useCallback((nextUser: AuthUser) => {
    setSessionNotice(null);
    setUser(nextUser);
    setLoading(false);
  }, []);

  const logout = useCallback(async () => {
    await studioApi.logout();
    setSessionNotice(null);
    setUser(null);
  }, []);

  const clearSessionNotice = useCallback(() => setSessionNotice(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        sessionNotice,
        clearSessionNotice,
        setAuthenticatedUser,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
