import AsyncStorage from '@react-native-async-storage/async-storage';

export interface FeedPrefs {
  /** Empty array = All Platforms. Multiple entries use GamerPower /filter?platform=a+b */
  defaultGiveawayPlatforms: string[];
  /** 'all' or CheapShark storeID string ('1' Steam, '25' Epic, '7' GOG, etc.) */
  defaultDealsStore: string;
  /** Hide DLCs and in-game loot items from the Giveaways feed */
  hideDlcs: boolean;
}

export const GIVEAWAY_PLATFORM_OPTIONS = [
  { id: 'pc', label: 'PC' },
  { id: 'steam', label: 'Steam' },
  { id: 'epic-games-store', label: 'Epic Games' },
  { id: 'gog', label: 'GOG' },
  { id: 'ps4', label: 'PS4' },
  { id: 'ps5', label: 'PS5' },
  { id: 'xbox-series-xs', label: 'Xbox Series' },
  { id: 'xbox-one', label: 'Xbox One' },
  { id: 'switch', label: 'Switch' },
  { id: 'android', label: 'Android' },
  { id: 'ios', label: 'iOS' },
  { id: 'drm-free', label: 'DRM-Free' },
  { id: 'itchio', label: 'itch.io' },
] as const;

export const DEALS_STORE_OPTIONS = [
  { id: 'all', label: 'All Stores' },
  { id: '1', label: 'Steam' },
  { id: '25', label: 'Epic Games Store' },
  { id: '7', label: 'GOG' },
  { id: '8', label: 'Humble Store' },
  { id: '15', label: 'Fanatical' },
  { id: '3', label: 'GreenManGaming' },
  { id: '13', label: 'Ubisoft Store' },
] as const;

const FEED_PREFS_KEY = '@frapp_feed_prefs';

const DEFAULT_PREFS: FeedPrefs = {
  defaultGiveawayPlatforms: [],
  defaultDealsStore: 'all',
  hideDlcs: false,
};

let memoryPrefs: FeedPrefs = { ...DEFAULT_PREFS };
let loadedOnce = false;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((cb) => cb());
}

export function subscribeFeedPrefs(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function getCachedFeedPrefs(): FeedPrefs {
  return memoryPrefs;
}

export async function loadFeedPrefs(): Promise<FeedPrefs> {
  try {
    const raw = await AsyncStorage.getItem(FEED_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      memoryPrefs = {
        defaultGiveawayPlatforms: Array.isArray(parsed?.defaultGiveawayPlatforms)
          ? parsed.defaultGiveawayPlatforms.filter((v: unknown): v is string => typeof v === 'string')
          : [],
        defaultDealsStore:
          typeof parsed?.defaultDealsStore === 'string' ? parsed.defaultDealsStore : 'all',
        hideDlcs: Boolean(parsed?.hideDlcs),
      };
    }
  } catch {
    // keep current defaults
  } finally {
    loadedOnce = true;
  }
  return memoryPrefs;
}

export function hasLoadedFeedPrefs(): boolean {
  return loadedOnce;
}

export async function updateFeedPrefs(patch: Partial<FeedPrefs>): Promise<FeedPrefs> {
  memoryPrefs = { ...memoryPrefs, ...patch };
  notifyListeners();
  try {
    await AsyncStorage.setItem(FEED_PREFS_KEY, JSON.stringify(memoryPrefs));
  } catch (err) {
    console.warn('Failed to save feed prefs:', err);
  }
  return memoryPrefs;
}

/**
 * Returns true if a GamerPower giveaway item is DLC or in-game loot.
 */
export function isDlcOrLootItem(item: { type?: string }): boolean {
  const typeStr = (item.type || '').toLowerCase();
  return typeStr.includes('dlc') || typeStr.includes('loot') || typeStr.includes('in-game');
}

/**
 * Builds a clean short summary label for the default Giveaways startup filter.
 */
export function formatGiveawayDefaultLabel(platforms: string[]): string {
  if (platforms.length === 0) return 'All Platforms';
  const labels = platforms.map(
    (id) => GIVEAWAY_PLATFORM_OPTIONS.find((opt) => opt.id === id)?.label || id
  );
  if (labels.length <= 2) return labels.join(' + ');
  return `${labels.slice(0, 2).join(' + ')} +${labels.length - 2}`;
}

/**
 * Builds the GamerPower endpoint URL for single or multi-platform defaults.
 */
export function buildGiveawaysUrl(
  platforms: string[],
  type: string = 'all',
  sort: string = 'date'
): string {
  const base = 'https://www.gamerpower.com/api';

  // Multi-platform uses GamerPower's /filter endpoint with '+' separators
  if (platforms.length > 1) {
    const params: string[] = [`platform=${platforms.map(encodeURIComponent).join('+')}`];
    if (type !== 'all') params.push(`type=${encodeURIComponent(type)}`);
    if (sort !== 'date') params.push(`sort-by=${encodeURIComponent(sort)}`);
    return `${base}/filter?${params.join('&')}`;
  }

  const params: string[] = [];
  if (platforms.length === 1 && platforms[0] !== 'all') {
    params.push(`platform=${encodeURIComponent(platforms[0])}`);
  }
  if (type !== 'all') params.push(`type=${encodeURIComponent(type)}`);
  if (sort !== 'date') params.push(`sort-by=${encodeURIComponent(sort)}`);
  return `${base}/giveaways${params.length > 0 ? `?${params.join('&')}` : ''}`;
}