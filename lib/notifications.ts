import { Alert, NativeModules, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { openDealLink } from '@/lib/openDealLink';
import {
  loadAlertRules,
  shiftOutOfQuietHours,
  findWatchlistMatch,
  QuietHoursConfig,
} from '@/lib/alertRules';

const CHANNEL_ID = 'giveaway_alerts';
const ALARM_PROMPT_KEY = '@exact_alarm_prompted';
const NOTIFICATION_PREFS_KEY = '@frapp_notification_prefs';

const GAMERPOWER_BASE = 'https://www.gamerpower.com/api';
const CHEAPSHARK_DEALS_URL = 'https://www.cheapshark.com/api/1.0/deals';

const CHEAPSHARK_STORE_NAMES: Record<string, string> = {
  '1': 'Steam',
  '2': 'GamersGate',
  '3': 'GreenManGaming',
  '7': 'GOG',
  '8': 'Origin',
  '11': 'Humble Store',
  '13': 'Uplay',
  '15': 'Fanatical',
  '21': 'WinGameStore',
  '23': 'GameBillet',
  '24': 'Voidu',
  '25': 'Epic Games',
  '27': 'Gamesplanet',
  '28': 'Gamesload',
  '29': '2Game',
  '30': 'IndieGala',
  '31': 'Blizzard',
  '33': 'DLGamer',
  '34': 'Noctre',
  '35': 'DreamGame',
};

const GAMERPOWER_PLATFORM_KEYWORDS: Record<string, string[]> = {
  pc: ['pc'],
  steam: ['steam'],
  'epic-games-store': ['epic'],
  gog: ['gog'],
  itchio: ['itch'],
  ps4: ['playstation 4', 'ps4'],
  ps5: ['playstation 5', 'ps5'],
  'xbox-one': ['xbox one'],
  'xbox-series-xs': ['xbox series'],
  switch: ['switch'],
  android: ['android'],
  ios: ['ios'],
  'drm-free': ['drm-free'],
};

/**
 * Safely loads @notifee/react-native only when the native module is actually linked.
 * Prevents "Notifee native module not found" errors in Expo Go / Web.
 */
export function getNotifee(): any | null {
  if (Platform.OS === 'web') return null;
  if (!NativeModules?.NotifeeApiModule) return null;

  try {
    const mod = require('@notifee/react-native');
    return mod?.default ? mod : null;
  } catch {
    return null;
  }
}

export interface NotificationPrefs {
  includeGiveaways: boolean;
  includeDeals: boolean;
  giveawayPlatforms: string[];
  dealStoreIds: string[];
  minDealDiscount: number;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  includeGiveaways: true,
  includeDeals: true,
  giveawayPlatforms: [],
  dealStoreIds: [],
  minDealDiscount: 70,
};

interface AlertCandidate {
  kind: 'giveaway' | 'deal';
  title: string;
  body: string;
  imageUrl?: string;
  openUrl: string;
  matchedKeyword?: string | null;
}

let lastHandledNotificationKey: string | null = null;

export const handleNotificationPress = async (notification?: {
  id?: string;
  data?: Record<string, any>;
}) => {
  if (!notification?.data) return;

  const openUrl =
    typeof notification.data.openUrl === 'string' && notification.data.openUrl.trim()
      ? notification.data.openUrl.trim()
      : typeof notification.data.dealID === 'string' && notification.data.dealID.trim()
        ? `https://www.cheapshark.com/redirect?dealID=${notification.data.dealID.trim()}`
        : '';

  if (!openUrl) return;

  const dedupeKey = `${notification.id || ''}:${openUrl}`;
  if (lastHandledNotificationKey === dedupeKey) return;
  lastHandledNotificationKey = dedupeKey;

  setTimeout(() => {
    if (lastHandledNotificationKey === dedupeKey) {
      lastHandledNotificationKey = null;
    }
  }, 4000);

  await openDealLink(openUrl);
};

export const registerNotificationPressListeners = (): (() => void) => {
  const mod = getNotifee();
  if (!mod) return () => {};

  const notifee = mod.default;
  const { EventType } = mod;

  try {
    notifee
      .getInitialNotification()
      .then((initial: any) => {
        if (initial?.notification) {
          handleNotificationPress(initial.notification);
        }
      })
      .catch(() => {});

    return notifee.onForegroundEvent(({ type, detail }: any) => {
      if (type === EventType.PRESS && detail?.notification) {
        handleNotificationPress(detail.notification);
      }
    });
  } catch {
    return () => {};
  }
};

try {
  const mod = getNotifee();
  if (mod) {
    const notifee = mod.default;
    const { EventType } = mod;
    notifee.onBackgroundEvent(async ({ type, detail }: any) => {
      if (type === EventType.PRESS && detail?.notification) {
        await handleNotificationPress(detail.notification);
      }
    });
  }
} catch {
  // No-op in Expo Go
}

export const getNotificationPermissionGranted = async (): Promise<boolean> => {
  const mod = getNotifee();
  if (!mod) return false;
  try {
    const settings = await mod.default.getNotificationSettings();
    return (
      settings.authorizationStatus === mod.AuthorizationStatus.AUTHORIZED ||
      settings.authorizationStatus === mod.AuthorizationStatus.PROVISIONAL
    );
  } catch {
    return false;
  }
};

export const requestNotificationPermission = async (): Promise<boolean> => {
  const mod = getNotifee();
  if (!mod) return false;
  try {
    const settings = await mod.default.requestPermission();
    return (
      settings.authorizationStatus === mod.AuthorizationStatus.AUTHORIZED ||
      settings.authorizationStatus === mod.AuthorizationStatus.PROVISIONAL
    );
  } catch {
    return false;
  }
};

export const cancelAllScheduledNotifications = async (): Promise<void> => {
  const mod = getNotifee();
  if (!mod) return;
  try {
    await mod.default.cancelAllNotifications();
  } catch {}
};

export const loadNotificationPrefs = async (): Promise<NotificationPrefs> => {
  try {
    const raw = await AsyncStorage.getItem(NOTIFICATION_PREFS_KEY);
    if (!raw) return DEFAULT_NOTIFICATION_PREFS;
    const parsed = JSON.parse(raw);
    return {
      includeGiveaways:
        typeof parsed.includeGiveaways === 'boolean'
          ? parsed.includeGiveaways
          : DEFAULT_NOTIFICATION_PREFS.includeGiveaways,
      includeDeals:
        typeof parsed.includeDeals === 'boolean'
          ? parsed.includeDeals
          : DEFAULT_NOTIFICATION_PREFS.includeDeals,
      giveawayPlatforms: Array.isArray(parsed.giveawayPlatforms)
        ? parsed.giveawayPlatforms
        : [],
      dealStoreIds: Array.isArray(parsed.dealStoreIds) ? parsed.dealStoreIds : [],
      minDealDiscount:
        typeof parsed.minDealDiscount === 'number'
          ? parsed.minDealDiscount
          : DEFAULT_NOTIFICATION_PREFS.minDealDiscount,
    };
  } catch {
    return DEFAULT_NOTIFICATION_PREFS;
  }
};

export const saveNotificationPrefs = async (
  prefs: NotificationPrefs
): Promise<void> => {
  await AsyncStorage.setItem(NOTIFICATION_PREFS_KEY, JSON.stringify(prefs));
};

export const formatNotificationPrefsSummary = (prefs: NotificationPrefs): string => {
  const sources: string[] = [];
  if (prefs.includeGiveaways) sources.push('Giveaways');
  if (prefs.includeDeals) sources.push(`${prefs.minDealDiscount}%+ Deals`);
  if (sources.length === 0) return 'No alert sources selected';

  const storeCount = prefs.giveawayPlatforms.length + prefs.dealStoreIds.length;
  const storeScope =
    storeCount === 0 ? 'All stores' : `${storeCount} store filter${storeCount > 1 ? 's' : ''}`;
  return `${sources.join(' + ')} • ${storeScope}`;
};

const generateTimeOfDayTimestamps = (quietHours?: QuietHoursConfig): number[] => {
  const timestamps: number[] = [];
  const now = new Date();

  const windows = [
    { startHour: 8, endHour: 11 },
    { startHour: 12, endHour: 16 },
    { startHour: 17, endHour: 21 },
  ];

  windows.forEach((window) => {
    const randomHour =
      Math.floor(Math.random() * (window.endHour - window.startHour + 1)) +
      window.startHour;
    const randomMinute = Math.floor(Math.random() * 60);

    const target = new Date(now);
    target.setHours(randomHour, randomMinute, 0, 0);

    if (now >= target) {
      target.setDate(target.getDate() + 1);
    }

    let ts = target.getTime();
    if (quietHours?.enabled) {
      ts = shiftOutOfQuietHours(ts, quietHours);
    }

    timestamps.push(ts);
  });

  // Sort and stagger any slots that shifted into the same wake-up window (min 45 min apart)
  const sorted = timestamps.sort((a, b) => a - b);
  const MIN_GAP_MS = 45 * 60 * 1000;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] - sorted[i - 1] < MIN_GAP_MS) {
      sorted[i] = sorted[i - 1] + MIN_GAP_MS;
    }
  }

  return sorted;
};

const shuffle = <T,>(items: T[]): T[] => [...items].sort(() => 0.5 - Math.random());

async function fetchGiveawayCandidates(
  platforms: string[],
  keywords: string[] = []
): Promise<AlertCandidate[]> {
  try {
    const cleanPlatforms = platforms
      .map((p) => String(p).trim().toLowerCase())
      .filter((p) => p && p !== 'all');

    let url = `${GAMERPOWER_BASE}/giveaways?sort-by=value`;
    if (cleanPlatforms.length === 1) {
      url = `${GAMERPOWER_BASE}/giveaways?platform=${encodeURIComponent(cleanPlatforms[0])}&sort-by=value`;
    } else if (cleanPlatforms.length > 1) {
      url = `${GAMERPOWER_BASE}/filter?platform=${encodeURIComponent(cleanPlatforms.join('.'))}&sort-by=value`;
    }

    if (__DEV__) console.log('[FRAPP NOTIF] GamerPower URL:', url);

    const res = await fetch(url);
    if (!res.ok || res.status === 201) return [];

    const data = await res.json();
    if (!Array.isArray(data)) return [];

    const filtered =
      cleanPlatforms.length === 0
        ? data
        : data.filter((item: any) => {
            const haystack = String(item?.platforms || '').toLowerCase();
            return cleanPlatforms.some((slug) => {
              const kwList = GAMERPOWER_PLATFORM_KEYWORDS[slug] || [slug];
              return kwList.some((kw) => haystack.includes(kw));
            });
          });

    return filtered.slice(0, 25).map((item: any) => {
      const rawTitle = String(item?.title || '');
      const matchedKeyword = findWatchlistMatch(rawTitle, item?.description, keywords);
      const baseTitle = rawTitle ? `Free: ${rawTitle}` : 'New Giveaway Drop!';

      return {
        kind: 'giveaway',
        title: matchedKeyword ? `Watchlist (${matchedKeyword}) • ${baseTitle}` : baseTitle,
        body:
          item?.worth && item.worth !== 'N/A'
            ? `Worth ${item.worth} • Free on ${item.platforms || 'PC'}`
            : item?.description || 'Tap to claim before stock runs out!',
        imageUrl: item?.image || item?.thumbnail || undefined,
        openUrl: item?.open_giveaway_url || '',
        matchedKeyword,
      };
    });
  } catch (err) {
    console.warn('Failed to fetch giveaway alerts:', err);
    return [];
  }
}

async function fetchCrazyDealCandidates(
  storeIds: string[],
  minDiscount: number,
  keywords: string[] = []
): Promise<AlertCandidate[]> {
  try {
    const normalizedStoreIds = storeIds
      .map((id) => String(id).trim())
      .filter((id) => id && id !== 'all');

    const params = new URLSearchParams({
      sortBy: 'Savings',
      onSale: '1',
      pageSize: '30',
    });

    if (normalizedStoreIds.length > 0) {
      params.set('storeID', normalizedStoreIds.join(','));
    }

    const requestUrl = `${CHEAPSHARK_DEALS_URL}?${params.toString()}`;
    if (__DEV__) console.log('[FRAPP NOTIF] CheapShark URL:', requestUrl);

    const res = await fetch(requestUrl);
    if (!res.ok) return [];

    const data = await res.json();
    if (!Array.isArray(data)) return [];

    return data
      .filter((deal: any) => {
        const savings = Math.round(parseFloat(deal?.savings || '0'));
        const salePrice = parseFloat(deal?.salePrice || '0');
        const storeMatch =
          normalizedStoreIds.length === 0 ||
          normalizedStoreIds.includes(String(deal?.storeID));
        return storeMatch && savings >= minDiscount && salePrice > 0;
      })
      .slice(0, 25)
      .map((deal: any) => {
        const savings = Math.round(parseFloat(deal.savings));
        const storeName = CHEAPSHARK_STORE_NAMES[String(deal.storeID)] || 'PC Store';
        const rawTitle = String(deal?.title || '');
        const matchedKeyword = findWatchlistMatch(rawTitle, storeName, keywords);
        const baseTitle = `${savings}% OFF: ${rawTitle}`;

        return {
          kind: 'deal',
          title: matchedKeyword ? `Watchlist (${matchedKeyword}) • ${baseTitle}` : baseTitle,
          body: `Now $${deal.salePrice} (was $${deal.normalPrice}) • ${storeName}`,
          imageUrl: deal.thumb || undefined,
          openUrl: deal.dealID
            ? `https://www.cheapshark.com/redirect?dealID=${deal.dealID}`
            : '',
          matchedKeyword,
        };
      });
  } catch (err) {
    console.warn('Failed to fetch crazy deal alerts:', err);
    return [];
  }
}

function pickPrioritizedAlerts(
  giveawayPool: AlertCandidate[],
  dealPool: AlertCandidate[],
  limit = 3
): AlertCandidate[] {
  const watchlistHits = shuffle([
    ...giveawayPool.filter((g) => Boolean(g.matchedKeyword)),
    ...dealPool.filter((d) => Boolean(d.matchedKeyword)),
  ]);

  const regularGiveaways = shuffle(giveawayPool.filter((g) => !g.matchedKeyword));
  const regularDeals = shuffle(dealPool.filter((d) => !d.matchedKeyword));

  const selected: AlertCandidate[] = [];

  // 1. Prioritize local watchlist keyword matches first
  for (const hit of watchlistHits) {
    if (selected.length >= limit) break;
    selected.push(hit);
  }

  // 2. Fill remaining slots by interleaving giveaways and deals
  const maxLen = Math.max(regularGiveaways.length, regularDeals.length);
  for (let i = 0; i < maxLen && selected.length < limit; i++) {
    if (regularGiveaways[i]) selected.push(regularGiveaways[i]);
    if (regularDeals[i] && selected.length < limit) selected.push(regularDeals[i]);
  }

  return selected;
}

export const checkBackgroundDeliveryHealth = async (): Promise<void> => {
  if (Platform.OS !== 'android') return;
  const mod = getNotifee();
  if (!mod) return;

  const notifee = mod.default;
  const hasPromptedAlarm = await AsyncStorage.getItem(ALARM_PROMPT_KEY);
  const settings = await notifee.getNotificationSettings();

  if (!hasPromptedAlarm && settings.android.alarm === mod.AndroidNotificationSetting.DISABLED) {
    Alert.alert(
      'Allow Exact Alarms',
      'To receive giveaway & deal drops right on time, allow the app to schedule exact alarms.',
      [
        {
          text: 'Allow',
          onPress: async () => {
            await AsyncStorage.setItem(ALARM_PROMPT_KEY, 'true');
            await notifee.openAlarmPermissionSettings();
          },
        },
        {
          text: 'Dismiss',
          style: 'cancel',
          onPress: async () => {
            await AsyncStorage.setItem(ALARM_PROMPT_KEY, 'true');
          },
        },
      ]
    );
  }
};

export const scheduleAllGiveawayTimers = async () => {
  const mod = getNotifee();
  if (!mod) return;

  const notifee = mod.default;
  try {
    await notifee.createChannel({
      id: CHANNEL_ID,
      name: 'Giveaways & Crazy Deals',
      importance: mod.AndroidImportance.HIGH,
      vibration: true,
    });

    let canUseAlarmManager = true;
    if (Platform.OS === 'android') {
      const settings = await notifee.getNotificationSettings();
      if (settings.android.alarm === mod.AndroidNotificationSetting.DISABLED) {
        canUseAlarmManager = false;
      }
    }

    for (let i = 0; i < 3; i++) {
      await notifee.cancelNotification(`giveaway-random-${i}`);
    }

    const [prefs, rules] = await Promise.all([loadNotificationPrefs(), loadAlertRules()]);
    if (!prefs.includeGiveaways && !prefs.includeDeals) return;

    const [giveawayPool, dealPool] = await Promise.all([
      prefs.includeGiveaways
        ? fetchGiveawayCandidates(prefs.giveawayPlatforms, rules.keywords)
        : Promise.resolve([]),
      prefs.includeDeals
        ? fetchCrazyDealCandidates(prefs.dealStoreIds, prefs.minDealDiscount, rules.keywords)
        : Promise.resolve([]),
    ]);

    const mixed = pickPrioritizedAlerts(giveawayPool, dealPool, 3);
    const timeOfDayTimestamps = generateTimeOfDayTimestamps(rules.quietHours);

    for (let i = 0; i < timeOfDayTimestamps.length; i++) {
      const timestamp = timeOfDayTimestamps[i];
      const item = mixed[i] || null;
      const notificationId = `giveaway-random-${i}`;

      const title = item?.title || 'New Drop on FRAPP!';
      const body =
        item?.body || 'Open FRAPP to check fresh freebies and steep store discounts.';
      const imageUrl = item?.imageUrl;

      await notifee.createTriggerNotification(
        {
          id: notificationId,
          title,
          body,
          android: {
            channelId: CHANNEL_ID,
            importance: mod.AndroidImportance.HIGH,
            ...(imageUrl && {
              style: {
                type: mod.AndroidStyle.BIGPICTURE,
                picture: imageUrl,
              },
            }),
            pressAction: { id: 'default', launchActivity: 'default' },
          },
          ios: {
            sound: 'default',
            ...(imageUrl && { attachments: [{ url: imageUrl }] }),
            foregroundPresentationOptions: { alert: true, badge: true, sound: true },
          },
          data: {
            openUrl: item?.openUrl || '',
            kind: item?.kind || 'giveaway',
            watchlistMatch: item?.matchedKeyword || '',
          },
        },
        {
          type: mod.TriggerType.TIMESTAMP,
          timestamp,
          repeatFrequency: mod.RepeatFrequency.DAILY,
          ...(canUseAlarmManager && {
            alarmManager: { type: mod.AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE },
          }),
        }
      );
    }
  } catch (error) {
    console.error('Failed to schedule notifications:', error);
  }
};

export const initNotifications = async () => {
  const mod = getNotifee();
  if (!mod) return;

  try {
    const granted = await requestNotificationPermission();
    if (granted) {
      await scheduleAllGiveawayTimers();
      await checkBackgroundDeliveryHealth();
    } else {
      Alert.alert(
        'Notifications Disabled',
        'Enable notifications in your device settings to receive giveaway & deal alerts.'
      );
    }
  } catch (error) {
    console.error('Error initializing notifications:', error);
  }
};

/**
 * DEV ONLY: Logs prefs + rules + matched items to Metro.
 * Fires real Notifee notifications on dev APK, or shows an Alert preview in Expo Go.
 */
export const testNotificationPrefsNow = async () => {
  const [prefs, rules] = await Promise.all([loadNotificationPrefs(), loadAlertRules()]);

  console.log('\n========== [FRAPP NOTIF DEBUG] ==========');
  console.log('Saved Prefs:', JSON.stringify(prefs, null, 2));
  console.log('Alert Rules:', JSON.stringify(rules, null, 2));

  const [giveaways, deals] = await Promise.all([
    prefs.includeGiveaways
      ? fetchGiveawayCandidates(prefs.giveawayPlatforms, rules.keywords)
      : Promise.resolve([]),
    prefs.includeDeals
      ? fetchCrazyDealCandidates(prefs.dealStoreIds, prefs.minDealDiscount, rules.keywords)
      : Promise.resolve([]),
  ]);

  const watchlistMatches = [...giveaways, ...deals].filter((c) => Boolean(c.matchedKeyword));
  console.log(`Matched Giveaways: ${giveaways.length} | Matched Deals: ${deals.length} | Watchlist Hits: ${watchlistMatches.length}`);

  const previews = pickPrioritizedAlerts(giveaways, deals, 2);

  if (previews.length === 0) {
    console.log('=========================================\n');
    Alert.alert(
      'No Matches Found',
      'No giveaways or deals matched your current store/discount filters. Check Metro logs for details.'
    );
    return;
  }

  const mod = getNotifee();
  if (!mod) {
    console.log('(Expo Go detected — showing Alert preview instead of Notifee)');
    console.log('=========================================\n');
    const summary = previews.map((p) => `• ${p.title}\n  ${p.body}`).join('\n\n');
    Alert.alert('Expo Go Alert Preview', summary, [
      { text: 'Close', style: 'cancel' },
      ...(previews[0]?.openUrl
        ? [
            {
              text: 'Test Open Deal',
              onPress: () => openDealLink(previews[0].openUrl),
            },
          ]
        : []),
    ]);
    return;
  }

  const notifee = mod.default;
  await scheduleAllGiveawayTimers();
  const queued = await notifee.getTriggerNotifications();
  const frappQueued = queued.filter((q: any) => q.notification.id?.startsWith('giveaway-random-'));

  console.log(`Queued Daily Triggers (${frappQueued.length}):`);
  frappQueued.forEach((q: any) => {
    const ts = q.trigger?.timestamp;
    console.log(
      `  [${q.notification.id}] (${q.notification.data?.kind}) ${q.notification.title} -> ${
        ts ? new Date(ts).toLocaleTimeString() : 'N/A'
      }`
    );
  });
  console.log('=========================================\n');

  await notifee.createChannel({
    id: CHANNEL_ID,
    name: 'Giveaways & Crazy Deals',
    importance: mod.AndroidImportance.HIGH,
    vibration: true,
  });

  for (let i = 0; i < previews.length; i++) {
    const item = previews[i];
    await notifee.displayNotification({
      id: `frapp-debug-preview-${i}`,
      title: item.title,
      body: item.body,
      android: {
        channelId: CHANNEL_ID,
        importance: mod.AndroidImportance.HIGH,
        ...(item.imageUrl && {
          style: { type: mod.AndroidStyle.BIGPICTURE, picture: item.imageUrl },
        }),
        pressAction: { id: 'default', launchActivity: 'default' },
      },
      data: { openUrl: item.openUrl, kind: item.kind },
    });
  }
};