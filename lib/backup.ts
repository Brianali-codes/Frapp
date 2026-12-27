import AsyncStorage from '@react-native-async-storage/async-storage';
import { CLAIMED_GAMES_KEY, SAVED_GIVEAWAYS_KEY } from '@/lib/claimedArchive';
import { loadSavedCurrency } from '@/lib/currency';
import { loadFeedPrefs } from '@/lib/feedPrefs';
import { refreshSavedStore } from '@/lib/savedStore';

export const BACKUP_SCHEMA_VERSION = 1;

// All portable local-first keys across FRAPP
const BACKUP_KEYS = [
  SAVED_GIVEAWAYS_KEY,
  CLAIMED_GAMES_KEY,
  '@frapp_price_alerts',
  '@frapp_alert_email',
  '@frapp_currency_code',
  '@frapp_feed_prefs',
  '@frapp_notification_prefs',
  '@frapp_alert_rules_v1',
  '@user_theme_mode',
  '@frapp_accent_color',
  '@frapp_amoled_mode',
  '@frapp_user_language',
  '@frapp_open_external_browser',
  '@giveaways_layout_variant',
  '@deals_layout_variant',
] as const;

export interface FrappBackupPayload {
  app: 'FRAPP';
  schemaVersion: number;
  exportedAt: string;
  data: Record<string, string>;
}

export interface BackupRestoreSummary {
  savedCount: number;
  claimedCount: number;
  alertsCount: number;
  keysRestored: number;
}

/**
 * Exports all FRAPP user data & preferences as a formatted JSON string.
 */
export async function buildFrappBackupJson(): Promise<{
  json: string;
  summary: BackupRestoreSummary;
}> {
  const pairs = await AsyncStorage.multiGet([...BACKUP_KEYS]);
  const data: Record<string, string> = {};

  pairs.forEach(([key, value]) => {
    if (value !== null) {
      data[key] = value;
    }
  });

  const payload: FrappBackupPayload = {
    app: 'FRAPP',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data,
  };

  return {
    json: JSON.stringify(payload, null, 2),
    summary: summarizeDataMap(data),
  };
}

/**
 * Validates and restores a FRAPP backup JSON string into AsyncStorage.
 * Only keys in the known allowlist are written so stray/corrupt data is ignored.
 */
export async function restoreFrappBackupJson(
  rawJson: string
): Promise<BackupRestoreSummary> {
  const trimmed = rawJson.trim();
  if (!trimmed) {
    throw new Error('Paste a valid FRAPP backup JSON string first.');
  }

  let parsed: any;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error('Invalid JSON format. Make sure the entire backup text was copied.');
  }

  if (parsed?.app !== 'FRAPP' || typeof parsed?.data !== 'object' || !parsed.data) {
    throw new Error('This JSON is not a recognized FRAPP backup file.');
  }

  const allowedSet = new Set<string>(BACKUP_KEYS);
  const toWrite: [string, string][] = [];
  const cleanData: Record<string, string> = {};

  Object.entries(parsed.data).forEach(([key, value]) => {
    if (allowedSet.has(key) && typeof value === 'string') {
      toWrite.push([key, value]);
      cleanData[key] = value;
    }
  });

  if (toWrite.length === 0) {
    throw new Error('No restorable FRAPP settings or library entries were found.');
  }

  await AsyncStorage.multiSet(toWrite);

  // Refresh in-memory singletons immediately
  await Promise.all([loadSavedCurrency(), loadFeedPrefs(), refreshSavedStore()]);

  return summarizeDataMap(cleanData);
}

function safeArrayLength(raw?: string): number {
  if (!raw) return 0;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

function summarizeDataMap(data: Record<string, string>): BackupRestoreSummary {
  return {
    savedCount: safeArrayLength(data[SAVED_GIVEAWAYS_KEY]),
    claimedCount: safeArrayLength(data[CLAIMED_GAMES_KEY]),
    alertsCount: safeArrayLength(data['@frapp_price_alerts']),
    keysRestored: Object.keys(data).length,
  };
}