import React, { createContext, useContext, useState, useEffect } from 'react';
import { useColorScheme as useDeviceColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const THEME_STORAGE_KEY = '@user_theme_mode';
const AMOLED_STORAGE_KEY = '@frapp_amoled_mode';
const ACCENT_STORAGE_KEY = '@frapp_accent_color';

export type ThemeMode = 'light' | 'dark';
export type AccentColorId = 'purple' | 'emerald' | 'crimson' | 'cyan' | 'amber';

export interface AccentPalette {
  id: AccentColorId;
  label: string;
  /** Primary button / active capsule / pill background (pairs with white text) */
  primary: string;
  /** Bright toggle / highlight accent */
  soft: string;
  /** Icon tint on light mode cards */
  iconLight: string;
  /** Icon tint on dark mode cards */
  iconDark: string;
  /** Translucent badge/chip background */
  tintBg: string;
}

export const ACCENT_PRESETS: Record<AccentColorId, AccentPalette> = {
  purple: {
    id: 'purple',
    label: 'Purple',
    primary: '#9333ea',
    soft: '#a855f7',
    iconLight: '#7c3aed',
    iconDark: '#a78bfa',
    tintBg: 'rgba(147, 51, 234, 0.16)',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald',
    primary: '#059669',
    soft: '#10b981',
    iconLight: '#047857',
    iconDark: '#34d399',
    tintBg: 'rgba(16, 185, 129, 0.16)',
  },
  crimson: {
    id: 'crimson',
    label: 'Crimson',
    primary: '#e11d48',
    soft: '#f43f5e',
    iconLight: '#be123c',
    iconDark: '#fb7185',
    tintBg: 'rgba(244, 63, 94, 0.16)',
  },
  cyan: {
    id: 'cyan',
    label: 'Cyan',
    primary: '#0891b2',
    soft: '#06b6d4',
    iconLight: '#0e7490',
    iconDark: '#22d3ee',
    tintBg: 'rgba(6, 182, 212, 0.16)',
  },
  amber: {
    id: 'amber',
    label: 'Amber',
    primary: '#d97706',
    soft: '#f59e0b',
    iconLight: '#b45309',
    iconDark: '#fbbf24',
    tintBg: 'rgba(245, 158, 11, 0.16)',
  },
};

export const ACCENT_OPTIONS: AccentPalette[] = [
  ACCENT_PRESETS.purple,
  ACCENT_PRESETS.emerald,
  ACCENT_PRESETS.crimson,
  ACCENT_PRESETS.cyan,
  ACCENT_PRESETS.amber,
];

interface ThemeContextType {
  themeMode: ThemeMode;
  toggleTheme: () => void;
  amoledEnabled: boolean;
  toggleAmoled: () => void;
  accentColor: AccentColorId;
  accent: AccentPalette;
  setAccentColor: (next: AccentColorId) => Promise<void>;
  isThemeLoaded: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function CustomThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useDeviceColorScheme();

  const [themeMode, setThemeMode] = useState<ThemeMode>(
    (systemScheme as ThemeMode) || 'light'
  );
  const [amoledEnabled, setAmoledEnabled] = useState(false);
  const [accentColor, setAccentColorState] = useState<AccentColorId>('purple');
  const [isThemeLoaded, setIsThemeLoaded] = useState(false);

  // 1. Load saved theme, AMOLED & accent preferences on app start
  useEffect(() => {
    async function loadTheme() {
      try {
        const [savedTheme, savedAmoled, savedAccent] = await Promise.all([
          AsyncStorage.getItem(THEME_STORAGE_KEY),
          AsyncStorage.getItem(AMOLED_STORAGE_KEY),
          AsyncStorage.getItem(ACCENT_STORAGE_KEY),
        ]);

        if (savedTheme === 'light' || savedTheme === 'dark') {
          setThemeMode(savedTheme);
        }
        if (savedAmoled === 'true') {
          setAmoledEnabled(true);
        }
        if (savedAccent && savedAccent in ACCENT_PRESETS) {
          setAccentColorState(savedAccent as AccentColorId);
        }
      } catch (error) {
        console.error('Failed to load theme from AsyncStorage:', error);
      } finally {
        setIsThemeLoaded(true);
      }
    }

    loadTheme();
  }, []);

  // 2. Toggle light/dark mode
  const toggleTheme = async () => {
    const nextTheme: ThemeMode = themeMode === 'light' ? 'dark' : 'light';
    setThemeMode(nextTheme);

    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch (error) {
      console.error('Failed to save theme to AsyncStorage:', error);
    }
  };

  // 3. Toggle AMOLED True-Black mode (auto-switches to dark mode if enabled)
  const toggleAmoled = async () => {
    const nextAmoled = !amoledEnabled;
    setAmoledEnabled(nextAmoled);

    try {
      await AsyncStorage.setItem(AMOLED_STORAGE_KEY, nextAmoled ? 'true' : 'false');

      if (nextAmoled && themeMode !== 'dark') {
        setThemeMode('dark');
        await AsyncStorage.setItem(THEME_STORAGE_KEY, 'dark');
      }
    } catch (error) {
      console.error('Failed to save AMOLED preference to AsyncStorage:', error);
    }
  };

  // 4. Select & persist app accent color
  const setAccentColor = async (next: AccentColorId) => {
    setAccentColorState(next);
    try {
      await AsyncStorage.setItem(ACCENT_STORAGE_KEY, next);
    } catch (error) {
      console.error('Failed to save accent color to AsyncStorage:', error);
    }
  };

  return (
    <ThemeContext.Provider
      value={{
        themeMode,
        toggleTheme,
        amoledEnabled,
        toggleAmoled,
        accentColor,
        accent: ACCENT_PRESETS[accentColor],
        setAccentColor,
        isThemeLoaded,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useCustomTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useCustomTheme must be used within a CustomThemeProvider');
  }
  return context;
}