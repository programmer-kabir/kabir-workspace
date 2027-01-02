import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { API_BASE, getStoredToken } from './api';
import { useAuth } from './auth-context';

export type ShortcutAction =
  | 'pos.searchProduct'
  | 'pos.quickPay'
  | 'pos.saveDraft'
  | 'pos.clearCart'
  | 'sales.newSale'
  | 'sales.search';

export type ShortcutMap = Record<ShortcutAction, string>;

export const DEFAULT_SHORTCUTS: ShortcutMap = {
  'pos.searchProduct': 'F2',
  'pos.quickPay': 'F9',
  'pos.saveDraft': 'F4',
  'pos.clearCart': 'Shift+Delete',
  'sales.newSale': 'Alt+N',
  'sales.search': 'F3',
};

export const SHORTCUT_META: Record<ShortcutAction, { label: string; group: 'POS' | 'Sales' }> = {
  'pos.searchProduct': { label: 'Focus Product Search', group: 'POS' },
  'pos.quickPay': { label: 'Quick Pay / Checkout', group: 'POS' },
  'pos.saveDraft': { label: 'Save as Draft', group: 'POS' },
  'pos.clearCart': { label: 'Clear Cart', group: 'POS' },
  'sales.newSale': { label: 'New Sale', group: 'Sales' },
  'sales.search': { label: 'Focus Sales Search', group: 'Sales' },
};

export function formatKeyEvent(e: KeyboardEvent | React.KeyboardEvent): string {
  const key = e.key;
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(key)) {
    return '';
  }

  const parts: string[] = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  if (e.metaKey) parts.push('Meta');

  const normalizedKey =
    key === ' '
      ? 'Space'
      : key.length === 1
        ? key.toUpperCase()
        : key;

  parts.push(normalizedKey);
  return parts.join('+');
}

interface ShortcutsContextValue {
  shortcuts: ShortcutMap;
  loading: boolean;
  saveShortcuts: (next: ShortcutMap) => Promise<void>;
  resetShortcuts: () => Promise<void>;
}

const ShortcutsContext = createContext<ShortcutsContextValue | null>(null);

export function ShortcutsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [shortcuts, setShortcuts] = useState<ShortcutMap>(DEFAULT_SHORTCUTS);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) {
      setShortcuts(DEFAULT_SHORTCUTS);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const token = getStoredToken();
    fetch(`${API_BASE}/user/shortcuts.php`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((r) => r.json())
      .then((res: { data?: { shortcuts?: Partial<ShortcutMap> } }) => {
        if (!cancelled && res?.data?.shortcuts) {
          setShortcuts({ ...DEFAULT_SHORTCUTS, ...res.data.shortcuts });
        }
      })
      .catch(() => {
        // Fallback to defaults silently if offline or unauthenticated
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const saveShortcuts = useCallback(async (next: ShortcutMap) => {
    setShortcuts(next);
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/user/shortcuts.php`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ shortcuts: next }),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      throw new Error(errBody?.message || `HTTP ${res.status}`);
    }
  }, []);

  const resetShortcuts = useCallback(async () => {
    await saveShortcuts(DEFAULT_SHORTCUTS);
  }, [saveShortcuts]);

  return (
    <ShortcutsContext.Provider value={{ shortcuts, loading, saveShortcuts, resetShortcuts }}>
      {children}
    </ShortcutsContext.Provider>
  );
}

export function useShortcuts(): ShortcutsContextValue {
  const ctx = useContext(ShortcutsContext);
  if (!ctx) {
    return {
      shortcuts: DEFAULT_SHORTCUTS,
      loading: false,
      saveShortcuts: async () => {},
      resetShortcuts: async () => {},
    };
  }
  return ctx;
}

export function useKeyboardShortcuts(
  handlers: Partial<Record<ShortcutAction, () => void>>,
  enabled = true
) {
  const { shortcuts } = useShortcuts();

  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const pressed = formatKeyEvent(e);
      if (!pressed) return;

      for (const [action, handler] of Object.entries(handlers) as [
        ShortcutAction,
        (() => void) | undefined,
      ][]) {
        if (!handler) continue;
        if (shortcuts[action] === pressed) {
          e.preventDefault();
          handler();
          return;
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shortcuts, handlers, enabled]);
}
