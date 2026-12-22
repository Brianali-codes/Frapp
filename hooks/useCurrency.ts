import { useEffect, useState, useCallback } from 'react';
import {
  CurrencyCode,
  getCachedCurrency,
  getCachedRates,
  loadExchangeRates,
  loadSavedCurrency,
  saveCurrencyPreference,
  subscribeCurrency,
  formatSecondaryLocalPrice,
} from '@/lib/currency';

export function useCurrency() {
  const [currency, setCurrencyState] = useState<CurrencyCode>(getCachedCurrency());
  const [rates, setRates] = useState<Record<string, number>>(getCachedRates());

  useEffect(() => {
    let mounted = true;

    const sync = () => {
      if (!mounted) return;
      setCurrencyState(getCachedCurrency());
      setRates({ ...getCachedRates() });
    };

    const unsubscribe = subscribeCurrency(sync);

    Promise.all([loadSavedCurrency(), loadExchangeRates()]).then(sync);

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const setCurrency = useCallback(async (next: CurrencyCode) => {
    await saveCurrencyPreference(next);
  }, []);

  const formatSecondary = useCallback(
    (usdInput: number | string | undefined) =>
      formatSecondaryLocalPrice(usdInput, currency, rates),
    [currency, rates]
  );

  return { currency, setCurrency, formatSecondary };
}