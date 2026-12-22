import AsyncStorage from '@react-native-async-storage/async-storage';

export interface CachedFeed<T> {
  data: T[];
  updatedAt: number;
}

export async function saveFeedCache<T>(cacheKey: string, data: T[]): Promise<void> {
  try {
    const payload: CachedFeed<T> = {
      data,
      updatedAt: Date.now(),
    };
    await AsyncStorage.setItem(cacheKey, JSON.stringify(payload));
  } catch (error) {
    console.warn(`Failed to save feed cache (${cacheKey}):`, error);
  }
}

export async function loadFeedCache<T>(cacheKey: string): Promise<CachedFeed<T> | null> {
  try {
    const raw = await AsyncStorage.getItem(cacheKey);
    if (!raw) return null;
    const parsed: CachedFeed<T> = JSON.parse(raw);
    if (!Array.isArray(parsed?.data)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function formatCacheAge(timestamp: number | null): string {
  if (!timestamp) return 'recently';
  const diffMins = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${Math.floor(diffHours / 24)}d ago`;
}