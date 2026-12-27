import AsyncStorage from '@react-native-async-storage/async-storage';

export const ALERT_RULES_KEY = '@frapp_alert_rules_v1';
export const MAX_WATCHLIST_KEYWORDS = 15;

export interface QuietHoursConfig {
  enabled: boolean;
  /** 0–23 local hour (e.g., 22 = 10:00 PM) */
  startHour: number;
  /** 0–23 local hour (e.g., 7 = 7:00 AM) */
  endHour: number;
}

export interface AlertRules {
  quietHours: QuietHoursConfig;
  keywords: string[];
}

export const DEFAULT_ALERT_RULES: AlertRules = {
  quietHours: {
    enabled: false,
    startHour: 22,
    endHour: 7,
  },
  keywords: [],
};

export function formatHourLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const display = h % 12 === 0 ? 12 : h % 12;
  return `${display}:00 ${suffix}`;
}

export function isHourInQuietHours(hour: number, qh: QuietHoursConfig): boolean {
  if (!qh.enabled || qh.startHour === qh.endHour) return false;
  if (qh.startHour < qh.endHour) {
    return hour >= qh.startHour && hour < qh.endHour;
  }
  // Overnight window (e.g. 22:00 -> 07:00)
  return hour >= qh.startHour || hour < qh.endHour;
}

/**
 * If a scheduled timestamp falls inside Quiet Hours, shifts it to right after endHour.
 */
export function shiftOutOfQuietHours(timestampMs: number, qh: QuietHoursConfig): number {
  if (!qh.enabled || qh.startHour === qh.endHour) return timestampMs;

  const target = new Date(timestampMs);
  const hour = target.getHours();
  if (!isHourInQuietHours(hour, qh)) return timestampMs;

  // Overnight window & currently before midnight -> push to next morning
  if (qh.startHour > qh.endHour && hour >= qh.startHour) {
    target.setDate(target.getDate() + 1);
  }

  const jitterMinutes = 5 + Math.floor(Math.random() * 20);
  target.setHours(qh.endHour, jitterMinutes, 0, 0);
  return target.getTime();
}

/**
 * Returns the first matching watchlist keyword found in title/description, or null.
 */
export function findWatchlistMatch(
  title: string,
  description: string | undefined,
  keywords: string[]
): string | null {
  if (!keywords.length) return null;
  const haystack = `${title} ${description || ''}`.toLowerCase();

  for (const raw of keywords) {
    const term = raw.trim().toLowerCase();
    if (term.length >= 2 && haystack.includes(term)) {
      return raw.trim();
    }
  }
  return null;
}

export function normalizeKeywords(list: string[]): string[] {
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const item of list) {
    const trimmed = item.trim();
    const key = trimmed.toLowerCase();
    if (trimmed.length >= 2 && !seen.has(key)) {
      seen.add(key);
      cleaned.push(trimmed);
      if (cleaned.length >= MAX_WATCHLIST_KEYWORDS) break;
    }
  }
  return cleaned;
}

export async function loadAlertRules(): Promise<AlertRules> {
  try {
    const raw = await AsyncStorage.getItem(ALERT_RULES_KEY);
    if (!raw) return DEFAULT_ALERT_RULES;
    const parsed = JSON.parse(raw);

    const startHour =
      typeof parsed?.quietHours?.startHour === 'number'
        ? parsed.quietHours.startHour
        : DEFAULT_ALERT_RULES.quietHours.startHour;
    const endHour =
      typeof parsed?.quietHours?.endHour === 'number'
        ? parsed.quietHours.endHour
        : DEFAULT_ALERT_RULES.quietHours.endHour;

    return {
      quietHours: {
        enabled: Boolean(parsed?.quietHours?.enabled),
        startHour: Math.max(0, Math.min(23, Math.floor(startHour))),
        endHour: Math.max(0, Math.min(23, Math.floor(endHour))),
      },
      keywords: Array.isArray(parsed?.keywords)
        ? normalizeKeywords(parsed.keywords.filter((k: unknown): k is string => typeof k === 'string'))
        : [],
    };
  } catch {
    return DEFAULT_ALERT_RULES;
  }
}

export async function saveAlertRules(rules: AlertRules): Promise<AlertRules> {
  const normalized: AlertRules = {
    quietHours: {
      enabled: Boolean(rules.quietHours.enabled),
      startHour: Math.max(0, Math.min(23, Math.floor(rules.quietHours.startHour))),
      endHour: Math.max(0, Math.min(23, Math.floor(rules.quietHours.endHour))),
    },
    keywords: normalizeKeywords(rules.keywords),
  };

  await AsyncStorage.setItem(ALERT_RULES_KEY, JSON.stringify(normalized));
  return normalized;
}

export function formatAlertRulesSummary(rules: AlertRules): string {
  const parts: string[] = [];
  if (rules.quietHours.enabled) {
    parts.push(
      `Quiet ${formatHourLabel(rules.quietHours.startHour)}–${formatHourLabel(rules.quietHours.endHour)}`
    );
  } else {
    parts.push('Quiet hours off');
  }

  if (rules.keywords.length > 0) {
    parts.push(`${rules.keywords.length} watchlist ${rules.keywords.length === 1 ? 'keyword' : 'keywords'}`);
  } else {
    parts.push('No watchlist keywords');
  }

  return parts.join(' • ');
}