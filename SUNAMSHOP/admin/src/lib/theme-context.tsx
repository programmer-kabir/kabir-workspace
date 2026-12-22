import React, { createContext, useContext, useEffect, useState } from 'react';

export interface ThemeConfig {
  preset: string;
  sidebarBg: string;
  sidebarText: string;
  sidebarActiveBg: string;
  sidebarActiveText: string;
  topbarBg: string;
  topbarText: string;
  layoutBg: string;
  cardBg: string;
  textPrimary: string;
  accentColor: string;
}

export const THEME_PRESETS: Record<string, { label: string; config: ThemeConfig }> = {
  dark_slate: {
    label: 'Modern Dark Slate',
    config: {
      preset: 'dark_slate',
      sidebarBg: '#0f172a',
      sidebarText: '#cbd5e1',
      sidebarActiveBg: '#2563eb',
      sidebarActiveText: '#ffffff',
      topbarBg: '#ffffff',
      topbarText: '#0f172a',
      layoutBg: '#f1f5f9',
      cardBg: '#ffffff',
      textPrimary: '#0f172a',
      accentColor: '#2563eb',
    },
  },
  crisp_light: {
    label: 'Crisp Light Minimal',
    config: {
      preset: 'crisp_light',
      sidebarBg: '#ffffff',
      sidebarText: '#334155',
      sidebarActiveBg: '#1976d2',
      sidebarActiveText: '#ffffff',
      topbarBg: '#ffffff',
      topbarText: '#1e293b',
      layoutBg: '#f8fafc',
      cardBg: '#ffffff',
      textPrimary: '#0f172a',
      accentColor: '#1976d2',
    },
  },
  midnight_indigo: {
    label: 'Midnight Indigo',
    config: {
      preset: 'midnight_indigo',
      sidebarBg: '#1e1b4b',
      sidebarText: '#c7d2fe',
      sidebarActiveBg: '#4f46e5',
      sidebarActiveText: '#ffffff',
      topbarBg: '#ffffff',
      topbarText: '#1e1b4b',
      layoutBg: '#eef2ff',
      cardBg: '#ffffff',
      textPrimary: '#1e1b4b',
      accentColor: '#4f46e5',
    },
  },
  emerald_pos: {
    label: 'Emerald POS',
    config: {
      preset: 'emerald_pos',
      sidebarBg: '#064e3b',
      sidebarText: '#d1fae5',
      sidebarActiveBg: '#10b981',
      sidebarActiveText: '#ffffff',
      topbarBg: '#ffffff',
      topbarText: '#064e3b',
      layoutBg: '#ecfdf5',
      cardBg: '#ffffff',
      textPrimary: '#064e3b',
      accentColor: '#059669',
    },
  },
};

const STORAGE_KEY = 'sunamshop_theme_config';

function loadInitialTheme(): ThemeConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ThemeConfig>;
      return { ...THEME_PRESETS.dark_slate.config, ...parsed };
    }
  } catch {
    // ignore invalid localStorage
  }
  return THEME_PRESETS.dark_slate.config;
}

function applyCssVars(cfg: ThemeConfig): void {
  const r = document.documentElement.style;
  r.setProperty('--ss-sidebar-bg', cfg.sidebarBg);
  r.setProperty('--ss-sidebar-text', cfg.sidebarText);
  r.setProperty('--ss-sidebar-active-bg', cfg.sidebarActiveBg);
  r.setProperty('--ss-sidebar-active-text', cfg.sidebarActiveText);
  r.setProperty('--ss-topbar-bg', cfg.topbarBg);
  r.setProperty('--ss-topbar-text', cfg.topbarText);
  r.setProperty('--ss-layout-bg', cfg.layoutBg);
  r.setProperty('--ss-card-bg', cfg.cardBg);
  r.setProperty('--ss-text-primary', cfg.textPrimary);
  r.setProperty('--ss-accent', cfg.accentColor);
}

interface ThemeContextValue {
  theme: ThemeConfig;
  setTheme: (next: ThemeConfig) => void;
  patchTheme: (patch: Partial<ThemeConfig>) => void;
  applyPreset: (presetKey: string) => void;
  resetTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeConfig>(loadInitialTheme);

  useEffect(() => {
    applyCssVars(theme);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(theme));
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const setTheme = (next: ThemeConfig) => {
    setThemeState({ ...THEME_PRESETS.dark_slate.config, ...next });
  };

  const patchTheme = (patch: Partial<ThemeConfig>) => {
    setThemeState((prev) => ({ ...prev, ...patch, preset: 'custom' }));
  };

  const applyPreset = (presetKey: string) => {
    const found = THEME_PRESETS[presetKey];
    if (found) {
      setThemeState(found.config);
    }
  };

  const resetTheme = () => {
    setThemeState(THEME_PRESETS.dark_slate.config);
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme, patchTheme, applyPreset, resetTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
