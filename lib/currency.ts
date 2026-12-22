import AsyncStorage from '@react-native-async-storage/async-storage';

export type CurrencyCode = 'USD' | 'KES' | 'EUR' | 'GBP' | 'BRL' | 'INR';

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  label: string;
  decimals: number;
}

export const SUPPORTED_CURRENCIES: CurrencyMeta[] = [
  { code: 'USD', symbol: '$', label: 'US Dollar', decimals: 2 },
  { code: 'KES', symbol: 'KSh ', label: 'Kenyan Shilling', decimals: 0 },
  { code: 'EUR', symbol: '€', label: 'Euro', decimals: 2 },
  { code: 'GBP', symbol: '£', label: 'British Pound', decimals: 2 },
  { code: 'BRL', symbol: 'R$', label: 'Brazilian Real', decimals: 2 },
  { code: 'INR', symbol: '₹', label: 'Indian Rupee', decimals: 0 },
];

const CURRENCY_PREF_KEY = '@frapp_currency_code';
const FX_CACHE_KEY = '@frapp_fx_rates';
const FX_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const FX_API_URL = 'https://open.er-api.com/v6/latest/USD';

// Safe offline fallbacks if the user is offline on first launch
const FALLBACK_RATES: Record<CurrencyCode, number> = {
  USD: 1,
  KES: 129,
  EUR: 0.92,
  GBP: 0.79,
  BRL: 5.5,
  INR: 84,
};

interface CachedRates {
  rates: Record<string, number>;
  updatedAt: number;
}

let memoryRates: Record<string, number> = { ...FALLBACK_RATES };
let memoryCurrency: CurrencyCode = 'USD';
let fetchPromise: Promise<Record<string, number>> | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((cb) => cb());
}

export function subscribeCurrency(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function getCachedCurrency(): CurrencyCode {
  return memoryCurrency;
}

export function getCachedRates(): Record<string, number> {
  return memoryRates;
}

export async function loadSavedCurrency(): Promise<CurrencyCode> {
  try {
    const saved = await AsyncStorage.getItem(CURRENCY_PREF_KEY);
    if (saved && SUPPORTED_CURRENCIES.some((c) => c.code === saved)) {
      memoryCurrency = saved as CurrencyCode;
    }
  } catch {
    // keep default
  }
  return memoryCurrency;
}

export async function saveCurrencyPreference(code: CurrencyCode): Promise<void> {
  memoryCurrency = code;
  notifyListeners();
  try {
    await AsyncStorage.setItem(CURRENCY_PREF_KEY, code);
  } catch (err) {
    console.warn('Failed to save currency preference:', err);
  }
}

export async function loadExchangeRates(): Promise<Record<string, number>> {
  if (fetchPromise) return fetchPromise;

  fetchPromise = (async () => {
    try {
      const rawCache = await AsyncStorage.getItem(FX_CACHE_KEY);
      if (rawCache) {
        const parsed: CachedRates = JSON.parse(rawCache);
        if (parsed?.rates) {
          memoryRates = { ...FALLBACK_RATES, ...parsed.rates };
          if (Date.now() - parsed.updatedAt < FX_TTL_MS) {
            return memoryRates;
          }
        }
      }

      const res = await fetch(FX_API_URL);
      if (res.ok) {
        const json = await res.json();
        if (json?.rates) {
          const filtered: Record<string, number> = { ...FALLBACK_RATES };
          SUPPORTED_CURRENCIES.forEach(({ code }) => {
            if (typeof json.rates[code] === 'number') {
              filtered[code] = json.rates[code];
            }
          });
          memoryRates = filtered;
          const payload: CachedRates = { rates: filtered, updatedAt: Date.now() };
          await AsyncStorage.setItem(FX_CACHE_KEY, JSON.stringify(payload));
          notifyListeners();
        }
      }
    } catch {
      // Silently stay on cached or fallback rates when offline
    } finally {
      fetchPromise = null;
    }
    return memoryRates;
  })();

  return fetchPromise;
}

/**
 * Converts a USD number or price string (e.g. "9.99" or "$19.99") into the
 * selected local currency string, or returns null if USD is selected / item is free.
 */
export function formatSecondaryLocalPrice(
  usdInput: number | string | undefined,
  currency: CurrencyCode = memoryCurrency,
  rates: Record<string, number> = memoryRates
): string | null {
  if (currency === 'USD' || usdInput === undefined || usdInput === null) return null;

  const numeric =
    typeof usdInput === 'number'
      ? usdInput
      : parseFloat(String(usdInput).replace(/[^0-9.]/g, ''));

  if (!Number.isFinite(numeric) || numeric <= 0) return null;

  const meta = SUPPORTED_CURRENCIES.find((c) => c.code === currency);
  const rate = rates[currency] ?? FALLBACK_RATES[currency];
  if (!meta || !rate) return null;

  const converted = numeric * rate;
  const formatted =
    meta.decimals === 0
      ? Math.round(converted).toLocaleString()
      : converted.toFixed(meta.decimals);

  return `≈ ${meta.symbol}${formatted}`;
}