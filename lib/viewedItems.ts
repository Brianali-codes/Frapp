import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const VIEWED_ITEMS_KEY = '@frapp_viewed_items_v1';
const MAX_STORED_IDS = 400;
const NEW_WINDOW_MS = 48 * 60 * 60 * 1000; // 48 hours

let viewedCache: Set<string> | null = null;
let loadPromise: Promise<Set<string>> | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((cb) => cb());
}

async function ensureLoaded(): Promise<Set<string>> {
  if (viewedCache) return viewedCache;
  if (!loadPromise) {
    loadPromise = AsyncStorage.getItem(VIEWED_ITEMS_KEY)
      .then((raw) => {
        const list: string[] = raw ? JSON.parse(raw) : [];
        viewedCache = new Set(list);
        return viewedCache;
      })
      .catch(() => {
        viewedCache = new Set();
        return viewedCache;
      });
  }
  return loadPromise;
}

export async function markItemViewed(id: string | number): Promise<void> {
  const key = String(id);
  const cache = await ensureLoaded();
  if (cache.has(key)) return;

  cache.add(key);

  // Keep storage bounded to the most recent 400 items
  const arr = Array.from(cache);
  const trimmed = arr.length > MAX_STORED_IDS ? arr.slice(arr.length - MAX_STORED_IDS) : arr;
  viewedCache = new Set(trimmed);

  notifyListeners();

  try {
    await AsyncStorage.setItem(VIEWED_ITEMS_KEY, JSON.stringify(trimmed));
  } catch (error) {
    console.error('Failed to persist viewed item:', error);
  }
}

function isPublishedRecently(publishedDate?: string): boolean {
  if (!publishedDate || publishedDate === 'N/A') return false;
  // Normalize GamerPower format ("YYYY-MM-DD HH:mm:ss") for Hermes/Android
  const normalized = publishedDate.includes('T')
    ? publishedDate
    : `${publishedDate.replace(' ', 'T')}Z`;
  const ts = Date.parse(normalized);
  if (Number.isNaN(ts)) return false;
  const age = Date.now() - ts;
  return age >= 0 && age <= NEW_WINDOW_MS;
}

export function useViewedItem(id: string | number, publishedDate?: string) {
  const key = String(id);
  const [isViewed, setIsViewed] = useState<boolean>(() => viewedCache?.has(key) ?? false);

  useEffect(() => {
    let active = true;

    ensureLoaded().then((cache) => {
      if (active) setIsViewed(cache.has(key));
    });

    const onUpdate = () => {
      if (active && viewedCache) {
        setIsViewed(viewedCache.has(key));
      }
    };

    listeners.add(onUpdate);
    return () => {
      active = false;
      listeners.delete(onUpdate);
    };
  }, [key]);

  const markViewed = useCallback(() => {
    markItemViewed(key);
  }, [key]);

  const isNew = !isViewed && isPublishedRecently(publishedDate);

  return { isViewed, isNew, markViewed };
}