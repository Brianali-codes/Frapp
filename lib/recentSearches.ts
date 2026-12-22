import AsyncStorage from '@react-native-async-storage/async-storage';

export type SearchScope = 'giveaways' | 'deals';

const MAX_RECENT_SEARCHES = 5;

const STORAGE_KEYS: Record<SearchScope, string> = {
  giveaways: '@frapp_recent_searches_giveaways',
  deals: '@frapp_recent_searches_deals',
};

export async function loadRecentSearches(scope: SearchScope): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS[scope]);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).slice(0, MAX_RECENT_SEARCHES)
      : [];
  } catch {
    return [];
  }
}

export async function addRecentSearch(scope: SearchScope, query: string): Promise<string[]> {
  const cleaned = query.trim();
  if (cleaned.length < 2) {
    return loadRecentSearches(scope);
  }

  try {
    const existing = await loadRecentSearches(scope);
    const deduped = existing.filter((item) => item.toLowerCase() !== cleaned.toLowerCase());
    const next = [cleaned, ...deduped].slice(0, MAX_RECENT_SEARCHES);
    await AsyncStorage.setItem(STORAGE_KEYS[scope], JSON.stringify(next));
    return next;
  } catch (err) {
    console.warn(`Failed to save recent search (${scope}):`, err);
    return [];
  }
}

export async function removeRecentSearch(scope: SearchScope, query: string): Promise<string[]> {
  try {
    const existing = await loadRecentSearches(scope);
    const next = existing.filter((item) => item.toLowerCase() !== query.trim().toLowerCase());
    await AsyncStorage.setItem(STORAGE_KEYS[scope], JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

export async function clearRecentSearches(scope: SearchScope): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS[scope]);
  } catch {
    // ignore
  }
}