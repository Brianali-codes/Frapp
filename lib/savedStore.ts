import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FreeGiveaway } from '@/types';

const SAVED_KEY = 'saved_giveaways';

let savedList: FreeGiveaway[] = [];
let savedIds = new Set<string>();
let loaded = false;
let loadPromise: Promise<void> | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((cb) => cb());
}

function getItemKey(item: { id?: string | number; dealID?: string }): string {
  return String(item.id ?? item.dealID ?? '');
}

function rebuildIdSet(list: FreeGiveaway[]) {
  savedIds = new Set(list.map(getItemKey).filter(Boolean));
}

export function ensureSavedLoaded(): Promise<void> {
  if (loaded) return Promise.resolve();
  if (!loadPromise) {
    loadPromise = AsyncStorage.getItem(SAVED_KEY)
      .then((raw) => {
        const parsed: FreeGiveaway[] = raw ? JSON.parse(raw) : [];
        savedList = Array.isArray(parsed) ? parsed : [];
        rebuildIdSet(savedList);
      })
      .catch((err) => {
        console.error('Failed to load saved_giveaways:', err);
        savedList = [];
        savedIds = new Set();
      })
      .finally(() => {
        loaded = true;
        notify();
      });
  }
  return loadPromise;
}

export async function refreshSavedStore(): Promise<FreeGiveaway[]> {
  try {
    const raw = await AsyncStorage.getItem(SAVED_KEY);
    const parsed: FreeGiveaway[] = raw ? JSON.parse(raw) : [];
    savedList = Array.isArray(parsed) ? parsed : [];
    rebuildIdSet(savedList);
    loaded = true;
    notify();
  } catch (err) {
    console.error('Failed to refresh saved_giveaways:', err);
  }
  return savedList;
}

/**
 * Replaces the in-memory saved list immediately and persists asynchronously.
 * Pass persist = false if another helper (like claimedArchive) already wrote to AsyncStorage.
 */
export function setSavedItems(nextList: FreeGiveaway[], persist = true): void {
  savedList = Array.isArray(nextList) ? nextList : [];
  rebuildIdSet(savedList);
  loaded = true;
  notify();

  if (persist) {
    AsyncStorage.setItem(SAVED_KEY, JSON.stringify(savedList)).catch((err) => {
      console.error('Failed to persist saved_giveaways:', err);
    });
  }
}

export function removeSavedItem(id: string | number): void {
  const key = String(id);
  if (!savedIds.has(key)) return;

  savedIds.delete(key);
  savedList = savedList.filter((entry) => getItemKey(entry) !== key);
  notify();

  AsyncStorage.setItem(SAVED_KEY, JSON.stringify(savedList)).catch((err) => {
    console.error('Failed to persist saved_giveaways after remove:', err);
  });
}

export function clearSavedItems(): void {
  savedList = [];
  savedIds = new Set();
  loaded = true;
  notify();

  AsyncStorage.removeItem(SAVED_KEY).catch((err) => {
    console.error('Failed to clear saved_giveaways:', err);
  });
}

export function toggleSavedItem(item: FreeGiveaway): boolean {
  const key = getItemKey(item);
  const currentlySaved = savedIds.has(key);

  if (currentlySaved) {
    savedIds.delete(key);
    savedList = savedList.filter((entry) => getItemKey(entry) !== key);
  } else {
    savedIds.add(key);
    savedList = [...savedList, item];
  }

  notify();

  AsyncStorage.setItem(SAVED_KEY, JSON.stringify(savedList)).catch((err) => {
    console.error('Failed to persist saved_giveaways:', err);
  });

  return !currentlySaved;
}

export function useSavedItem(id: string | number) {
  const key = String(id);
  const [isSaved, setIsSaved] = useState<boolean>(() => savedIds.has(key));

  useEffect(() => {
    let active = true;

    const sync = () => {
      if (active) {
        const next = savedIds.has(key);
        setIsSaved((prev) => (prev === next ? prev : next));
      }
    };

    listeners.add(sync);
    ensureSavedLoaded().then(sync);

    return () => {
      active = false;
      listeners.delete(sync);
    };
  }, [key]);

  const toggle = useCallback((item: FreeGiveaway) => {
    return toggleSavedItem(item);
  }, []);

  return { isSaved, toggle };
}

/**
 * Live hook for My Library (saved.tsx) — reads straight from memory with 0ms tab switches.
 */
export function useSavedItems() {
  const [items, setItems] = useState<FreeGiveaway[]>(() => savedList);
  const [isLoaded, setIsLoaded] = useState<boolean>(() => loaded);

  useEffect(() => {
    let active = true;

    const sync = () => {
      if (active) {
        setItems(savedList);
        setIsLoaded(loaded);
      }
    };

    listeners.add(sync);
    ensureSavedLoaded().then(sync);

    return () => {
      active = false;
      listeners.delete(sync);
    };
  }, []);

  return { items, isLoaded };
}