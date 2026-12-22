import AsyncStorage from '@react-native-async-storage/async-storage';
import { FreeGiveaway } from '@/types';

export interface ClaimedGame extends FreeGiveaway {
  claimedAt: number;
  savedValueUsd: number;
}

export const SAVED_GIVEAWAYS_KEY = 'saved_giveaways';
export const CLAIMED_GAMES_KEY = '@frapp_claimed_games';

function parseUsd(raw?: string | number | null): number {
  if (raw === undefined || raw === null) return 0;
  if (typeof raw === 'number') return Number.isFinite(raw) ? Math.max(0, raw) : 0;
  const cleaned = String(raw).replace(/[^0-9.]/g, '');
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

/**
 * Calculates money saved for both GamerPower giveaways and CheapShark deals.
 * - Deals (has normalPrice > salePrice): normalPrice - salePrice
 * - Giveaways (100% free): full `worth` valuation (e.g. "$19.99" -> 19.99)
 */
export function calculateItemSavingsUsd(item: Partial<FreeGiveaway>): number {
  const normal = parseUsd(item.normalPrice);
  const sale = parseUsd(item.salePrice);

  if (normal > 0 && normal >= sale) {
    return Number((normal - sale).toFixed(2));
  }

  const worthVal = parseUsd(item.worth);
  return Number(worthVal.toFixed(2));
}

export async function loadClaimedGames(): Promise<ClaimedGame[]> {
  try {
    const raw = await AsyncStorage.getItem(CLAIMED_GAMES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function markItemAsClaimed(item: FreeGiveaway): Promise<{
  claimed: ClaimedGame[];
  saved: FreeGiveaway[];
}> {
  const [rawSaved, existingClaimed] = await Promise.all([
    AsyncStorage.getItem(SAVED_GIVEAWAYS_KEY),
    loadClaimedGames(),
  ]);

  const savedList: FreeGiveaway[] = rawSaved ? JSON.parse(rawSaved) : [];
  const nextSaved = savedList.filter((entry) => String(entry.id) !== String(item.id));

  const alreadyClaimed = existingClaimed.some(
    (entry) => String(entry.id) === String(item.id)
  );

  const entry: ClaimedGame = {
    ...item,
    claimedAt: Date.now(),
    savedValueUsd: calculateItemSavingsUsd(item),
  };

  const nextClaimed = alreadyClaimed
    ? existingClaimed
    : [entry, ...existingClaimed];

  await Promise.all([
    AsyncStorage.setItem(SAVED_GIVEAWAYS_KEY, JSON.stringify(nextSaved)),
    AsyncStorage.setItem(CLAIMED_GAMES_KEY, JSON.stringify(nextClaimed)),
  ]);

  return { claimed: nextClaimed, saved: nextSaved };
}

export async function restoreClaimedToSaved(itemId: string | number): Promise<{
  claimed: ClaimedGame[];
  saved: FreeGiveaway[];
}> {
  const [rawSaved, existingClaimed] = await Promise.all([
    AsyncStorage.getItem(SAVED_GIVEAWAYS_KEY),
    loadClaimedGames(),
  ]);

  const target = existingClaimed.find((c) => String(c.id) === String(itemId));
  const nextClaimed = existingClaimed.filter((c) => String(c.id) !== String(itemId));
  const savedList: FreeGiveaway[] = rawSaved ? JSON.parse(rawSaved) : [];

  const nextSaved =
    target && !savedList.some((s) => String(s.id) === String(target.id))
      ? [target, ...savedList]
      : savedList;

  await Promise.all([
    AsyncStorage.setItem(SAVED_GIVEAWAYS_KEY, JSON.stringify(nextSaved)),
    AsyncStorage.setItem(CLAIMED_GAMES_KEY, JSON.stringify(nextClaimed)),
  ]);

  return { claimed: nextClaimed, saved: nextSaved };
}

export async function removeClaimedGame(itemId: string | number): Promise<ClaimedGame[]> {
  const existing = await loadClaimedGames();
  const next = existing.filter((c) => String(c.id) !== String(itemId));
  await AsyncStorage.setItem(CLAIMED_GAMES_KEY, JSON.stringify(next));
  return next;
}

export async function clearClaimedArchive(): Promise<void> {
  await AsyncStorage.removeItem(CLAIMED_GAMES_KEY);
}

export function getLifetimeSavingsUsd(items: ClaimedGame[]): number {
  return Number(
    items.reduce((sum, item) => sum + (Number(item.savedValueUsd) || 0), 0).toFixed(2)
  );
}