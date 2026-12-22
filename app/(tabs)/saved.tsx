import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
  ScrollView,
  View,
  Pressable,
  Platform,
  LayoutAnimation,
  UIManager,
  Modal,
  Text,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import notifee, { TriggerType, AndroidImportance } from '@notifee/react-native';
import * as Haptics from 'expo-haptics';
import Moon from 'iconsax-react-nativejs/dist/cjs/Moon';
import Sun1 from 'iconsax-react-nativejs/dist/cjs/Sun1';
import Heart from 'iconsax-react-nativejs/dist/cjs/Heart';
import Trash from 'iconsax-react-nativejs/dist/cjs/Trash';
import Element3 from 'iconsax-react-nativejs/dist/cjs/Element3';
import RowVertical from 'iconsax-react-nativejs/dist/cjs/RowVertical';
import Shop from 'iconsax-react-nativejs/dist/cjs/Shop';
import ArchiveBook from 'iconsax-react-nativejs/dist/cjs/ArchiveBook';
import TimerStart from 'iconsax-react-nativejs/dist/cjs/TimerStart';
import TickCircle from 'iconsax-react-nativejs/dist/cjs/TickCircle';
import Refresh2 from 'iconsax-react-nativejs/dist/cjs/Refresh2';
import Gift from 'iconsax-react-nativejs/dist/cjs/Gift';

import DealItem from '@/components/custom/DealItem';
import GiveawayItem from '@/components/custom/GiveawayItem';
import Button from '@/components/custom/Button';
import { ThemedText } from '@/components/ThemedText';

import { useThemeColor } from '@/hooks/useThemeColor';
import { useCustomTheme } from '@/context/ThemeContext';
import { useCurrency } from '@/hooks/useCurrency';
import {
  ClaimedGame,
  loadClaimedGames,
  markItemAsClaimed,
  restoreClaimedToSaved,
  removeClaimedGame,
  clearClaimedArchive,
  getLifetimeSavingsUsd,
  calculateItemSavingsUsd,
} from '@/lib/claimedArchive';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const LAYOUT_STORAGE_KEY = '@saved_items_layout_variant';

const FILTER_OPTIONS = [
  { id: 'all', key: 'giveaways.platforms.all', label: 'All Saved', icon: ArchiveBook, iconUri: null },
  { id: 'pc', key: 'giveaways.platforms.pc', label: 'PC', icon: Shop, iconUri: 'https://www.svgrepo.com/show/382713/windows-applications.svg' },
  { id: 'steam', key: 'giveaways.platforms.steam', label: 'Steam', icon: Shop, iconUri: 'https://www.svgrepo.com/show/452107/steam.svg' },
  { id: 'epic-games-store', key: 'giveaways.platforms.epic', label: 'Epic', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/24.png' },
  { id: 'gog', key: 'giveaways.platforms.gog', label: 'GOG', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/6.png' },
  { id: 'ps4', key: 'giveaways.platforms.ps4', label: 'PS4', icon: Shop, iconUri: 'https://www.svgrepo.com/show/452087/playstation.svg' },
  { id: 'ps5', key: 'giveaways.platforms.ps5', label: 'PS5', icon: Shop, iconUri: 'https://www.svgrepo.com/show/452087/playstation.svg' },
  { id: 'xbox-series-xs', key: 'giveaways.platforms.xboxSeries', label: 'Xbox Series', icon: Shop, iconUri: 'https://www.svgrepo.com/show/303368/xbox-9-logo.svg' },
  { id: 'xbox-one', key: 'giveaways.platforms.xboxOne', label: 'Xbox One', icon: Shop, iconUri: 'https://www.svgrepo.com/show/452137/xbox.svg' },
  { id: 'switch', key: 'giveaways.platforms.switch', label: 'Switch', icon: Shop, iconUri: 'https://www.svgrepo.com/show/388137/nintendo-switch.svg' },
  { id: 'android', key: 'giveaways.platforms.android', label: 'Android', icon: Shop, iconUri: 'https://www.svgrepo.com/show/475427/android.svg' },
  { id: 'ios', key: 'giveaways.platforms.ios', label: 'iOS', icon: Shop, iconUri: 'https://www.svgrepo.com/show/494331/apple-round.svg' },
  { id: 'drm-free', key: 'giveaways.platforms.drmFree', label: 'DRM-Free', icon: Shop, iconUri: 'https://www.svgrepo.com/show/477064/unlock.svg' },
  { id: 'itchio', key: 'giveaways.platforms.itchio', label: 'itch.io', icon: Shop, iconUri: 'https://www.svgrepo.com/show/452232/itch-io.svg' },

  // CheapShark Store ID Filters
  { id: '1', key: 'deals.stores.steam', label: 'Steam', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/0.png' },
  { id: '2', key: 'deals.stores.gamersgate', label: 'GamersGate', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/1.png' },
  { id: '3', key: 'deals.stores.gmg', label: 'GreenManGaming', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/2.png' },
  { id: '7', key: 'deals.stores.gog', label: 'GOG', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/6.png' },
  { id: '8', key: 'deals.stores.humble', label: 'Humble Store', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/7.png' },
  { id: '11', key: 'deals.stores.macgamestore', label: 'MacGamestore', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/10.png' },
  { id: '13', key: 'deals.stores.ubisoft', label: 'Ubisoft Store', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/12.png' },
  { id: '15', key: 'deals.stores.fanatical', label: 'Fanatical', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/14.png' },
  { id: '21', key: 'deals.stores.wingamestore', label: 'WinGameStore', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/20.png' },
  { id: '23', key: 'deals.stores.gamebillet', label: 'GameBillet', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/22.png' },
  { id: '24', key: 'deals.stores.voidu', label: 'Voidu', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/23.png' },
  { id: '25', key: 'deals.stores.epic', label: 'Epic Games Store', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/24.png' },
  { id: '27', key: 'deals.stores.gamesplanet', label: 'Gamesplanet', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/26.png' },
  { id: '28', key: 'deals.stores.gamesload', label: 'Gamesload', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/27.png' },
  { id: '29', key: 'deals.stores.2game', label: '2Game', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/28.png' },
  { id: '30', key: 'deals.stores.indiegala', label: 'IndieGala', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/29.png' },
  { id: '31', key: 'deals.stores.blizzard', label: 'Blizzard Shop', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/30.png' },
  { id: '32', key: 'deals.stores.allyouplay', label: 'AllYouPlay', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/31.png' },
  { id: '33', key: 'deals.stores.dlgamer', label: 'DLGamer', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/32.png' },
  { id: '34', key: 'deals.stores.noctre', label: 'Noctre', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/33.png' },
  { id: '35', key: 'deals.stores.dreamgame', label: 'DreamGame', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/34.png' },
];

const STORE_ID_TO_PLATFORM_KEYWORDS: Record<string, string[]> = {
  '1': ['steam'],
  '7': ['gog'],
  '8': ['humble'],
  '13': ['ubisoft', 'uplay'],
  '25': ['epic'],
  '30': ['indiegala'],
  '31': ['blizzard', 'battle.net'],
};

const PLATFORM_SLUG_TO_STORE_IDS: Record<string, string[]> = {
  'steam': ['1'],
  'gog': ['7'],
  'epic-games-store': ['25'],
};

const triggerHaptic = (type: 'light' | 'medium' | 'success' | 'warning' = 'light') => {
  try {
    if (type === 'success') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (type === 'warning') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } else if (type === 'medium') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else {
      Haptics.selectionAsync();
    }
  } catch {
    // No-op on unsupported devices/web
  }
};

function CardListSkeleton({
  isDark,
  cardBgColor,
  adaptiveBorderColor,
  variant,
}: {
  isDark: boolean;
  cardBgColor: string;
  adaptiveBorderColor: string;
  variant: 'normal' | 'compact';
}) {
  const shimmerBg = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';
  const borderLine = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.04)';
  const buttons = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';
  const mockItems = [1, 2, 3, 4, 5];

  return (
    <View className="w-full">
      {mockItems.map((item) => (
        <View
          key={item}
          style={{
            borderWidth: 1,
            borderColor: adaptiveBorderColor,
            backgroundColor: cardBgColor,
          }}
          className="rounded-2xl overflow-hidden w-full mb-4 opacity-80"
        >
          {variant === 'normal' ? (
            <View>
              <View style={{ height: 150, backgroundColor: shimmerBg }} className="w-full relative justify-between p-3">
                <View className="flex-row justify-between items-center w-full">
                  <View className="w-16 h-5 rounded-md" style={{ backgroundColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)' }} />
                  <View className="w-20 h-6 rounded-xl items-center justify-center" style={{ backgroundColor: isDark ? 'rgba(168, 85, 247, 0.25)' : 'rgba(168, 85, 247, 0.2)' }} />
                </View>
              </View>

              <View className="p-4">
                <View className="w-3/4 h-4.5 rounded-md mb-2" style={{ backgroundColor: shimmerBg }} />
                <View className="w-full h-3 rounded mb-1.5" style={{ backgroundColor: shimmerBg }} />
                <View className="w-1/2 h-3 rounded mb-3" style={{ backgroundColor: shimmerBg }} />

                <View
                  style={{ borderTopWidth: 1, borderColor: borderLine }}
                  className="flex-row items-center justify-between pt-3 mt-1"
                >
                  <View className="flex-row gap-2">
                    <View className="w-24 h-6 rounded-md" style={{ backgroundColor: isDark ? 'rgba(168, 85, 247, 0.25)' : 'rgba(168, 85, 247, 0.2)' }} />
                    <View className="w-6 h-6 rounded-md" style={{ backgroundColor: isDark ? 'rgba(168, 85, 247, 0.25)' : 'rgba(168, 85, 247, 0.2)' }} />
                  </View>

                  <View className="flex-row gap-2">
                    <View className="w-6 h-6 rounded-md" style={{ backgroundColor: shimmerBg }} />
                    <View className="w-6 h-6 rounded-md" style={{ backgroundColor: shimmerBg }} />
                    <View className="w-6 h-6 rounded-md" style={{ backgroundColor: shimmerBg }} />
                  </View>
                </View>
              </View>
            </View>
          ) : (
            <View className="p-3 flex-row items-center">
              <View
                style={{ width: 84, height: 84, backgroundColor: shimmerBg }}
                className="rounded-xl shrink-0 mr-3 relative justify-between p-1.5"
              >
                <View className="w-5 h-5 rounded-lg" style={{ backgroundColor: isDark ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.7)' }} />
                <View className="w-14 h-3 rounded-sm" style={{ backgroundColor: isDark ? 'rgba(168, 85, 247, 0.25)' : 'rgba(168, 85, 247, 0.2)' }} />
              </View>

              <View className="flex-1 justify-between h-20 py-0.5">
                <View>
                  <View className="w-5/6 h-4 rounded mb-2" style={{ backgroundColor: shimmerBg }} />
                  <View className="w-2/5 h-3 rounded-md" style={{ backgroundColor: shimmerBg }} />
                </View>

                <View className="flex-row items-center justify-between mt-auto">
                  <View className="w-16 h-3 rounded" style={{ backgroundColor: shimmerBg }} />
                  <View className="flex-row items-center gap-2">
                    <View className="w-7 h-7 rounded-lg items-center justify-center" style={{ backgroundColor: buttons }} />
                    <View className="w-7 h-7 rounded-lg items-center justify-center" style={{ backgroundColor: buttons }} />
                    <View className="w-7 h-7 rounded-lg items-center justify-center" style={{ backgroundColor: buttons }} />
                  </View>
                </View>
              </View>
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

export default function SavedItemsScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { formatSecondary } = useCurrency();
  const scrollRef = useRef<ScrollView>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'saved' | 'claimed'>('saved');
  const [savedGiveaways, setSavedGiveaways] = useState<any[]>([]);
  const [claimedGames, setClaimedGames] = useState<ClaimedGame[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<string>('all');
  const [layoutVariant, setLayoutVariant] = useState<'normal' | 'compact'>('compact');

  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const backgroundColor = useThemeColor({}, 'background');
  const { themeMode, toggleTheme, amoledEnabled } = useCustomTheme();

  const isDark = themeMode === 'dark';
  const cardBgColor = isDark ? (amoledEnabled ? '#111114' : '#2c2c35') : '#f1f2f6';
  const modalOverlayColor = isDark ? 'rgba(0, 0, 0, 0.7)' : 'rgba(0, 0, 0, 0.5)';
  const adaptiveBorderColor = isDark ? '#3a3a45' : '#e4e4e7';

  // Load Layout Preference from AsyncStorage
  useEffect(() => {
    const loadStoredPreferences = async () => {
      try {
        const savedLayout = await AsyncStorage.getItem(LAYOUT_STORAGE_KEY);
        if (savedLayout === 'normal' || savedLayout === 'compact') {
          setLayoutVariant(savedLayout);
        }
      } catch (error) {
        console.error('Failed to load local storage configurations:', error);
      }
    };

    loadStoredPreferences();
  }, []);

  const parseEndDate = useCallback((giveaway: any): Date | null => {
    const rawDate = giveaway.end_date || giveaway.until || giveaway.endDate;
    if (!rawDate || rawDate === 'N/A' || rawDate === 'Limited Time Offer') return null;
    const normalized =
      typeof rawDate === 'string' && !rawDate.includes('T') && rawDate.includes(' ')
        ? `${rawDate.replace(' ', 'T')}Z`
        : rawDate;
    const parsed = new Date(normalized);
    return isNaN(parsed.getTime()) ? null : parsed;
  }, []);

  const isItemExpired = useCallback(
    (item: any): boolean => {
      const endDate = parseEndDate(item);
      if (!endDate) return false;
      return endDate.getTime() <= Date.now();
    },
    [parseEndDate]
  );

  const scheduleExpirationReminders = async (giveaways: any[]) => {
    try {
      await notifee.requestPermission();
      const channelId = await notifee.createChannel({
        id: 'giveaway_reminders',
        name: 'Giveaway Reminders',
        importance: AndroidImportance.HIGH,
      });

      const trackedRaw = await AsyncStorage.getItem('scheduled_reminder_ids');
      const trackedIds: Record<string | number, boolean> = trackedRaw ? JSON.parse(trackedRaw) : {};

      const now = Date.now();
      const ONE_DAY_MS = 24 * 60 * 60 * 1000;

      for (const item of giveaways) {
        const endDate = parseEndDate(item);
        if (!endDate) continue;

        const expiryTimeMs = endDate.getTime();
        const timeRemaining = expiryTimeMs - now;

        if (timeRemaining <= 0 || trackedIds[item.id]) continue;

        const gameTitle = item.title || item.name || 'Your saved game';
        const notificationId = `giveaway_${item.id}`;
        const reminderTriggerTime = expiryTimeMs - ONE_DAY_MS;

        if (timeRemaining > ONE_DAY_MS) {
          await notifee.createTriggerNotification(
            {
              id: notificationId,
              title: '⏰ 1 Day Left to Redeem!',
              body: `Don't miss out! "${gameTitle}" giveaway expires tomorrow.`,
              android: { channelId, pressAction: { id: 'default' } },
              data: { giveawayId: String(item.id) },
            },
            { type: TriggerType.TIMESTAMP, timestamp: reminderTriggerTime }
          );
          trackedIds[item.id] = true;
        } else if (timeRemaining <= ONE_DAY_MS && timeRemaining > 0) {
          await notifee.displayNotification({
            id: notificationId,
            title: 'Less than 24 Hours Left!',
            body: `Hurry! "${gameTitle}" expires soon. Redeem it before it's gone!`,
            android: { channelId, pressAction: { id: 'default' } },
            data: { giveawayId: String(item.id) },
          });
          trackedIds[item.id] = true;
        }
      }

      await AsyncStorage.setItem('scheduled_reminder_ids', JSON.stringify(trackedIds));
    } catch (error) {
      console.error('Failed to schedule Notifee reminders:', error);
    }
  };

  const loadLibrary = async () => {
    try {
      const [storedSaved, storedClaimed] = await Promise.all([
        AsyncStorage.getItem('saved_giveaways'),
        loadClaimedGames(),
      ]);

      if (storedSaved) {
        const parsed: any[] = JSON.parse(storedSaved);
        setSavedGiveaways(parsed);
        scheduleExpirationReminders(parsed);
      } else {
        setSavedGiveaways([]);
      }

      setClaimedGames(storedClaimed);
    } catch (error) {
      console.error('Failed to load local library:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadLibrary();
    }, [])
  );

  // Matches an item against the active platform/store chip
  const matchesFilter = useCallback(
    (item: any) => {
      if (selectedFilter === 'all') return true;

      const itemStoreID = String(item.storeID || '').trim();
      const itemPlatformStr = String(item.platform || item.platforms || '').toLowerCase();

      if (itemStoreID && itemStoreID === selectedFilter) return true;
      if (itemPlatformStr && itemPlatformStr.includes(selectedFilter.toLowerCase())) return true;

      const storeKeywords = STORE_ID_TO_PLATFORM_KEYWORDS[selectedFilter];
      if (storeKeywords && storeKeywords.some((kw) => itemPlatformStr.includes(kw))) return true;

      const mappedStoreIDs = PLATFORM_SLUG_TO_STORE_IDS[selectedFilter];
      if (mappedStoreIDs && mappedStoreIDs.includes(itemStoreID)) return true;

      return false;
    },
    [selectedFilter]
  );

  const expiredItems = useMemo(
    () => savedGiveaways.filter((item) => isItemExpired(item)),
    [savedGiveaways, isItemExpired]
  );

  const filteredGiveaways = useMemo(
    () => savedGiveaways.filter(matchesFilter),
    [savedGiveaways, matchesFilter]
  );

  const filteredClaimedGames = useMemo(
    () => claimedGames.filter(matchesFilter),
    [claimedGames, matchesFilter]
  );

  const lifetimeSavingsUsd = useMemo(
    () => getLifetimeSavingsUsd(claimedGames),
    [claimedGames]
  );

  const localLifetimeSavings = formatSecondary(lifetimeSavingsUsd);

  const handleCleanUpExpired = async () => {
    if (expiredItems.length === 0) return;

    triggerHaptic('success');
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

    const activeItems = savedGiveaways.filter((item) => !isItemExpired(item));
    setSavedGiveaways(activeItems);

    try {
      await AsyncStorage.setItem('saved_giveaways', JSON.stringify(activeItems));
      await Promise.all(
        expiredItems.map((item) => {
          const id = item.id || item.dealID;
          return notifee.cancelNotification(`giveaway_${id}`).catch(() => {});
        })
      );
    } catch (error) {
      console.error('Failed to prune expired giveaways:', error);
    }
  };

  const handleMarkAsClaimed = async (item: any) => {
    triggerHaptic('success');
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

    const itemId = item.id || item.dealID;
    try {
      const result = await markItemAsClaimed({ ...item, id: itemId });
      setSavedGiveaways(result.saved);
      setClaimedGames(result.claimed);
      await notifee.cancelNotification(`giveaway_${itemId}`).catch(() => {});
    } catch (error) {
      console.error('Failed to mark item as claimed:', error);
    }
  };

  const handleRestoreClaimed = async (itemId: string | number) => {
    triggerHaptic('light');
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

    try {
      const result = await restoreClaimedToSaved(itemId);
      setSavedGiveaways(result.saved);
      setClaimedGames(result.claimed);
    } catch (error) {
      console.error('Failed to restore claimed game:', error);
    }
  };

  const handleRemoveClaimed = async (itemId: string | number) => {
    triggerHaptic('medium');
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

    try {
      const next = await removeClaimedGame(itemId);
      setClaimedGames(next);
    } catch (error) {
      console.error('Failed to remove claimed game:', error);
    }
  };

  const handleLayoutVariantToggle = async () => {
    triggerHaptic('light');
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const nextVariant: 'compact' | 'normal' = layoutVariant === 'normal' ? 'compact' : 'normal';
    setLayoutVariant(nextVariant);

    try {
      await AsyncStorage.setItem(LAYOUT_STORAGE_KEY, nextVariant);
    } catch (error) {
      console.error('Failed to persist layout variant preference:', error);
    }
  };

  const handleToggleSave = async (giveawayId: string | number) => {
    triggerHaptic('medium');
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const updatedList = savedGiveaways.filter((item) => (item.id || item.dealID) !== giveawayId);
    setSavedGiveaways(updatedList);

    try {
      await AsyncStorage.setItem('saved_giveaways', JSON.stringify(updatedList));
      const notificationId = `giveaway_${giveawayId}`;
      await notifee.cancelNotification(notificationId);
    } catch (error) {
      console.error('Error updating saved list in AsyncStorage:', error);
    }
  };

  const handleConfirmClear = async () => {
    triggerHaptic('warning');
    setShowClearConfirm(false);
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

    try {
      if (activeTab === 'saved') {
        await AsyncStorage.removeItem('saved_giveaways');
        await AsyncStorage.removeItem('scheduled_reminder_ids');
        await notifee.cancelAllNotifications();
        await notifee.cancelTriggerNotifications();
        setSavedGiveaways([]);
      } else {
        await clearClaimedArchive();
        setClaimedGames([]);
      }
    } catch (error) {
      console.error('Error clearing library tab:', error);
    }
  };

  const handleTabSwitch = (nextTab: 'saved' | 'claimed') => {
    if (nextTab === activeTab) return;
    triggerHaptic('light');
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setActiveTab(nextTab);
  };

  const activeListLength = activeTab === 'saved' ? savedGiveaways.length : claimedGames.length;

  return (
    <View style={{ flex: 1, backgroundColor }}>
      <ScrollView
        ref={scrollRef}
        className="flex-1 px-4 pt-10"
        style={{ backgroundColor }}
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* --- HEADER ROW --- */}
        <View className="flex-row items-center justify-between w-full mb-4">
          <View className="flex-row items-center gap-2.5 flex-1 mr-2">
            <View
              style={{ backgroundColor: '#9333ea' }}
              className="w-9 h-9 rounded-xl items-center justify-center shadow-sm shrink-0"
            >
              <Heart size="18" color="#ffffff" variant="Bold" />
            </View>

            <ThemedText numberOfLines={1} className="text-xl font-montBlack tracking-tight flex-shrink">
              {t('preferences.savedGiveaways', { defaultValue: 'My Library.' })}
            </ThemedText>
          </View>

          <View className="flex-row items-center gap-2">
            {activeListLength > 0 && (
              <Pressable
                onPress={() => {
                  triggerHaptic('light');
                  setShowClearConfirm(true);
                }}
                style={{ backgroundColor: isDark ? '#27272a' : '#f4f4f5' }}
                className="w-9 h-9 rounded-full items-center justify-center active:opacity-70 shadow-sm shrink-0"
              >
                <Trash size="18" color="#ef4444" variant="Broken" />
              </Pressable>
            )}

            {activeTab === 'saved' && (
              <Pressable
                onPress={handleLayoutVariantToggle}
                style={{ backgroundColor: isDark ? '#27272a' : '#f4f4f5' }}
                className="w-9 h-9 rounded-full items-center justify-center active:opacity-70 shadow-sm shrink-0"
              >
                {layoutVariant === 'normal' ? (
                  <Element3 size="18" color="#9333ea" variant="Broken" />
                ) : (
                  <RowVertical size="18" color="#9333ea" variant="Broken" />
                )}
              </Pressable>
            )}

            <Pressable
              onPress={() => {
                triggerHaptic('light');
                toggleTheme();
              }}
              style={{ backgroundColor: isDark ? '#27272a' : '#f4f4f5' }}
              className="w-9 h-9 rounded-full items-center justify-center active:opacity-70 shadow-sm shrink-0"
            >
              {isDark ? (
                <Sun1 size="18" color="#f4f4f5" variant="Broken" />
              ) : (
                <Moon size="18" color="#3f3f46" variant="Broken" />
              )}
            </Pressable>
          </View>
        </View>

        {/* --- SAVED / CLAIMED SEGMENTED SWITCHER --- */}
        <View
          style={{
            backgroundColor: cardBgColor,
            borderColor: adaptiveBorderColor,
            borderWidth: 1,
          }}
          className="flex-row p-1 rounded-2xl mb-4"
        >
          <Pressable
            onPress={() => handleTabSwitch('saved')}
            style={{
              backgroundColor: activeTab === 'saved' ? '#9333ea' : 'transparent',
            }}
            className="flex-1 py-2.5 rounded-xl flex-row items-center justify-center gap-1.5 active:opacity-80"
          >
            <Heart
              size="14"
              color={activeTab === 'saved' ? '#ffffff' : isDark ? '#a1a1aa' : '#71717a'}
              variant={activeTab === 'saved' ? 'Bold' : 'Outline'}
            />
            <ThemedText
              style={{
                color: activeTab === 'saved' ? '#ffffff' : isDark ? '#a1a1aa' : '#71717a',
              }}
              className={`text-xs ${activeTab === 'saved' ? 'font-montBlack' : 'font-montBold'}`}
            >
              {t('library.tabSaved', 'Saved')} ({savedGiveaways.length})
            </ThemedText>
          </Pressable>

          <Pressable
            onPress={() => handleTabSwitch('claimed')}
            style={{
              backgroundColor: activeTab === 'claimed' ? '#10b981' : 'transparent',
            }}
            className="flex-1 py-2.5 rounded-xl flex-row items-center justify-center gap-1.5 active:opacity-80"
          >
            <TickCircle
              size="14"
              color={activeTab === 'claimed' ? '#ffffff' : isDark ? '#a1a1aa' : '#71717a'}
              variant={activeTab === 'claimed' ? 'Bold' : 'Outline'}
            />
            <ThemedText
              style={{
                color: activeTab === 'claimed' ? '#ffffff' : isDark ? '#a1a1aa' : '#71717a',
              }}
              className={`text-xs ${activeTab === 'claimed' ? 'font-montBlack' : 'font-montBold'}`}
            >
              {t('library.tabClaimed', 'Claimed')} ({claimedGames.length})
            </ThemedText>
          </Pressable>
        </View>

        {/* --- LIFETIME MONEY SAVED CARD (CLAIMED TAB) --- */}
        {!isLoading && activeTab === 'claimed' && (
          <View
            style={{
              backgroundColor: isDark ? 'rgba(16, 185, 129, 0.10)' : 'rgba(16, 185, 129, 0.08)',
              borderColor: 'rgba(16, 185, 129, 0.28)',
              borderWidth: 1,
            }}
            className="rounded-2xl p-4 mb-4 flex-row items-center justify-between"
          >
            <View className="flex-1 pr-3">
              <View className="flex-row items-center gap-1.5 mb-1">
                <Gift size="15" color="#10b981" variant="Bold" />
                <Text className="text-[10px] font-montBlack uppercase tracking-widest text-emerald-500">
                  {t('library.lifetimeSavedLabel', 'Lifetime Money Saved')}
                </Text>
              </View>

              <View className="flex-row items-baseline gap-2 flex-wrap">
                <ThemedText className="font-montBlack text-2xl text-emerald-500 tracking-tight">
                  ${lifetimeSavingsUsd.toFixed(2)}
                </ThemedText>
                {localLifetimeSavings && (
                  <Text className="text-xs font-montBold text-emerald-400/80">
                    ({localLifetimeSavings})
                  </Text>
                )}
              </View>

              <ThemedText className="text-[11px] font-mont text-zinc-400 mt-1">
                {claimedGames.length === 1
                  ? 'Across 1 claimed game in your archive'
                  : `Across ${claimedGames.length} claimed games in your archive`}
              </ThemedText>
            </View>

            <View className="w-12 h-12 rounded-2xl bg-emerald-500/15 items-center justify-center">
              <TickCircle size="26" color="#10b981" variant="Bold" />
            </View>
          </View>
        )}

        {/* --- LIBRARY FILTER CHIPS BAR --- */}
        {!isLoading && activeListLength > 0 && (
          <View className="w-full mb-3">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="-mx-4 py-1"
              style={{ height: 46 }}
              contentContainerStyle={{ alignItems: 'center', gap: 8, paddingHorizontal: 16 }}
            >
              {FILTER_OPTIONS.map((filter) => {
                const isSelected = selectedFilter === filter.id;
                const IconComponent = filter.icon || Shop;
                return (
                  <Pressable
                    key={filter.id}
                    onPress={() => {
                      triggerHaptic('light');
                      setSelectedFilter(filter.id);
                    }}
                    style={{
                      backgroundColor: isSelected ? '#9333ea' : (isDark ? '#27272a' : '#f4f4f5'),
                      borderWidth: 1,
                      borderColor: isSelected ? '#9333ea' : (isDark ? '#3c3c3a' : '#e4e4e7'),
                      height: 34,
                    }}
                    className="px-3 rounded-full flex-row items-center gap-1.5 shadow-sm"
                  >
                    {filter.iconUri ? (
                      <Image source={{ uri: filter.iconUri }} style={{ width: 14, height: 14 }} contentFit="contain" />
                    ) : (
                      <IconComponent size="13" color={isSelected ? '#ffffff' : (isDark ? '#a3a3b5' : '#71717a')} variant="Bold" />
                    )}
                    <ThemedText
                      style={{ color: isSelected ? '#ffffff' : (isDark ? '#a3a3b5' : '#71717a') }}
                      className={`text-[11px] ${isSelected ? 'font-montBlack' : 'font-montBold'}`}
                    >
                      {t(filter.key, filter.label)}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* --- ONE-TAP CLEAN UP EXPIRED BANNER (SAVED TAB ONLY) --- */}
        {!isLoading && activeTab === 'saved' && expiredItems.length > 0 && (
          <View
            style={{
              backgroundColor: isDark ? 'rgba(244, 63, 94, 0.10)' : 'rgba(244, 63, 94, 0.08)',
              borderColor: 'rgba(244, 63, 94, 0.28)',
              borderWidth: 1,
            }}
            className="flex-row items-center justify-between rounded-2xl px-3.5 py-2.5 mb-4"
          >
            <View className="flex-row items-center gap-2 flex-1 pr-2">
              <TimerStart size="16" color="#f43f5e" variant="Bold" />
              <ThemedText className="text-xs font-montBold text-rose-500 flex-shrink" numberOfLines={1}>
                {expiredItems.length === 1
                  ? t('library.expiredSingle', '1 expired giveaway')
                  : t('library.expiredPlural', '{{count}} expired giveaways', { count: expiredItems.length })}
              </ThemedText>
            </View>

            <Pressable
              onPress={handleCleanUpExpired}
              className="bg-rose-500 px-3 py-1.5 rounded-full flex-row items-center gap-1.5 active:opacity-80"
            >
              <Trash size="12" color="#ffffff" variant="Bold" />
              <Text className="text-[10px] font-montBlack text-white uppercase tracking-wider">
                {t('library.cleanUp', 'Remove')} ({expiredItems.length})
              </Text>
            </Pressable>
          </View>
        )}

        {/* --- MAIN CONTENT CONTAINER --- */}
        {isLoading ? (
          <CardListSkeleton
            variant={layoutVariant}
            cardBgColor={cardBgColor}
            adaptiveBorderColor={adaptiveBorderColor}
            isDark={isDark}
          />
        ) : activeTab === 'saved' ? (
          filteredGiveaways.length === 0 ? (
            <View
              style={[
                { backgroundColor: cardBgColor, borderWidth: 1, borderColor: adaptiveBorderColor },
                Platform.select({
                  ios: { shadowColor: '#000000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: isDark ? 0.30 : 0.08, shadowRadius: 12 },
                  android: { elevation: 4 },
                }),
              ]}
              className="rounded-3xl p-6 items-center justify-center my-6"
            >
              <View className="w-16 h-16 rounded-2xl bg-purple-600/10 dark:bg-purple-500/10 items-center justify-center mb-4">
                <Heart size="36" color="#9333ea" variant="Broken" />
              </View>
              <ThemedText className="font-montBlack text-lg text-center mb-2 tracking-tight">
                {t('giveaways.empty.title', { defaultValue: savedGiveaways.length === 0 ? 'Your Library is Empty' : 'No Items Found' })}
              </ThemedText>
              <ThemedText className="font-mont text-zinc-500 dark:text-zinc-400 text-sm text-center leading-relaxed mb-6 px-4">
                {t('giveaways.empty.description', { defaultValue: savedGiveaways.length === 0 ? 'Explore ongoing free drops and tap the heart icon to save them here for easy claiming later!' : 'No pinned items match this specific category filter.' })}
              </ThemedText>
              <Button
                type="primary"
                onPress={() => {
                  triggerHaptic('light');
                  if (savedGiveaways.length === 0) {
                    router.push('/(tabs)');
                  } else {
                    setSelectedFilter('all');
                  }
                }}
                className="w-full"
                text={t('giveaways1.empty.viewAllButton', { defaultValue: savedGiveaways.length === 0 ? 'Explore the App' : 'Reset Filter' })}
              />
            </View>
          ) : (
            <View className="w-full mb-20">
              {filteredGiveaways.map((item) => {
                const isDeal = Boolean(item.dealID || item.savings || (item.storeID && item.normalPrice && item.storeID !== '0'));
                const itemId = item.id || item.dealID;
                const expired = !isDeal && isItemExpired(item);
                const itemSavings = calculateItemSavingsUsd(item);

                const card = isDeal ? (
                  <DealItem
                    giveaway={item}
                    variant={layoutVariant}
                    ctaText={t('deals.get_deal', { defaultValue: 'Get Deal' })}
                    isSaved={true}
                    onToggleSave={() => handleToggleSave(itemId)}
                  />
                ) : (
                  <GiveawayItem
                    giveaway={item}
                    variant={layoutVariant}
                    ctaText={t('deals.claim', { defaultValue: 'Claim Now' })}
                    isSaved={true}
                    onToggleSave={() => handleToggleSave(itemId)}
                  />
                );

                return (
                  <View key={String(itemId)} className="mb-1">
                    <View className="relative">
                      {expired && (
                        <View className="absolute top-2 right-2 z-20 bg-rose-500/90 px-2 py-0.5 rounded-md">
                          <Text className="text-[8px] font-montBlack text-white uppercase tracking-wider">
                            {t('library.expiredBadge', 'EXPIRED')}
                          </Text>
                        </View>
                      )}
                      <View style={{ opacity: expired ? 0.65 : 1 }}>{card}</View>
                    </View>

                    {/* Slim Mark-as-Claimed Bar tucked neatly below card */}
                    <View className="-mt-2.5 mb-4 flex-row items-center justify-end px-1">
                      <Pressable
                        onPress={() => handleMarkAsClaimed(item)}
                        style={{
                          backgroundColor: isDark ? 'rgba(16, 185, 129, 0.14)' : 'rgba(16, 185, 129, 0.10)',
                          borderColor: 'rgba(16, 185, 129, 0.30)',
                          borderWidth: 1,
                        }}
                        className="px-3 py-1.5 rounded-full flex-row items-center gap-1.5 active:opacity-70"
                      >
                        <TickCircle size="13" color="#10b981" variant="Bold" />
                        <Text className="text-[10px] font-montBlack text-emerald-500 uppercase tracking-wider">
                          {itemSavings > 0
                            ? `Mark Claimed (+$${itemSavings.toFixed(2)})`
                            : 'Mark Claimed'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          )
        ) : filteredClaimedGames.length === 0 ? (
          <View
            style={[
              { backgroundColor: cardBgColor, borderWidth: 1, borderColor: adaptiveBorderColor },
              Platform.select({
                ios: { shadowColor: '#000000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: isDark ? 0.30 : 0.08, shadowRadius: 12 },
                android: { elevation: 4 },
              }),
            ]}
            className="rounded-3xl p-6 items-center justify-center my-4"
          >
            <View className="w-16 h-16 rounded-2xl bg-emerald-500/10 items-center justify-center mb-4">
              <TickCircle size="36" color="#10b981" variant="Broken" />
            </View>
            <ThemedText className="font-montBlack text-lg text-center mb-2 tracking-tight">
              {claimedGames.length === 0 ? 'No Claimed Games Yet' : 'No Claimed Matches'}
            </ThemedText>
            <ThemedText className="font-mont text-zinc-500 dark:text-zinc-400 text-sm text-center leading-relaxed mb-6 px-4">
              {claimedGames.length === 0
                ? 'Tap "Mark Claimed" on any saved giveaway or deal after redeeming it to archive it here and track your lifetime savings.'
                : 'No claimed games match the selected store filter.'}
            </ThemedText>
            <Button
              type="primary"
              onPress={() => {
                triggerHaptic('light');
                if (claimedGames.length === 0) {
                  setActiveTab('saved');
                } else {
                  setSelectedFilter('all');
                }
              }}
              className="w-full"
              text={claimedGames.length === 0 ? 'View Saved Games' : 'Reset Filter'}
            />
          </View>
        ) : (
          <View className="w-full mb-20 gap-3">
            {filteredClaimedGames.map((item) => {
              const claimedDate = new Date(item.claimedAt).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              });
              const localSaved = formatSecondary(item.savedValueUsd);
              const thumbUri = item.thumbnail || item.image;

              return (
                <View
                  key={String(item.id)}
                  style={{
                    backgroundColor: cardBgColor,
                    borderColor: adaptiveBorderColor,
                    borderWidth: 1,
                  }}
                  className="rounded-2xl p-3 flex-row items-center gap-3"
                >
                  <View className="w-20 h-20 rounded-xl overflow-hidden bg-zinc-800 shrink-0 relative">
                    {thumbUri ? (
                      <Image
                        source={{ uri: thumbUri }}
                        style={{ width: '100%', height: '100%' }}
                        contentFit="cover"
                      />
                    ) : (
                      <View className="w-full h-full items-center justify-center">
                        <Gift size="24" color="#10b981" variant="Broken" />
                      </View>
                    )}
                    <View className="absolute top-1 left-1 bg-emerald-500 px-1.5 py-0.5 rounded-md">
                      <Text className="text-[7px] font-montBlack text-white uppercase">
                        CLAIMED
                      </Text>
                    </View>
                  </View>

                  <View className="flex-1 justify-between py-0.5">
                    <View>
                      <ThemedText numberOfLines={1} className="font-montBlack text-sm tracking-tight">
                        {item.title}
                      </ThemedText>
                      <ThemedText className="text-[11px] font-mont text-zinc-400 mt-0.5">
                        Claimed {claimedDate}
                      </ThemedText>
                    </View>

                    <View className="flex-row items-center justify-between mt-2">
                      <View>
                        <Text className="text-xs font-montBlack text-emerald-500">
                          {item.savedValueUsd > 0
                            ? `Saved $${item.savedValueUsd.toFixed(2)}`
                            : 'Claimed Free'}
                        </Text>
                        {localSaved && (
                          <Text className="text-[9px] font-mont text-zinc-400">
                            {localSaved}
                          </Text>
                        )}
                      </View>

                      <View className="flex-row items-center gap-2">
                        <Pressable
                          onPress={() => handleRestoreClaimed(item.id)}
                          hitSlop={8}
                          style={{
                            backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
                            borderColor: adaptiveBorderColor,
                            borderWidth: 1,
                          }}
                          className="p-2 rounded-xl active:opacity-60"
                        >
                          <Refresh2 size="14" color="#a855f7" variant="Broken" />
                        </Pressable>

                        <Pressable
                          onPress={() => handleRemoveClaimed(item.id)}
                          hitSlop={8}
                          style={{
                            backgroundColor: 'rgba(239, 68, 68, 0.10)',
                            borderColor: 'rgba(239, 68, 68, 0.25)',
                            borderWidth: 1,
                          }}
                          className="p-2 rounded-xl active:opacity-60"
                        >
                          <Trash size="14" color="#ef4444" variant="Broken" />
                        </Pressable>
                      </View>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* --- THEMED DELETE CONFIRMATION MODAL --- */}
      <Modal
        visible={showClearConfirm}
        transparent={true}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowClearConfirm(false)}
      >
        <View
          style={{ backgroundColor: modalOverlayColor }}
          className="flex-1 justify-center items-center px-6"
        >
          <View
            style={[
              { backgroundColor: isDark ? '#1e1e24' : '#ffffff', borderWidth: 1, borderColor: adaptiveBorderColor },
              Platform.select({
                ios: { shadowColor: '#000000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.25, shadowRadius: 15 },
                android: { elevation: 10 },
              }),
            ]}
            className="w-full rounded-3xl p-6 max-w-sm overflow-hidden"
          >
            <View className="items-center justify-center mb-4">
              <View className="w-14 h-14 rounded-2xl bg-red-500/10 items-center justify-center">
                <Trash size="28" color="#ef4444" variant="Broken" />
              </View>
            </View>

            <ThemedText className="font-montBlack text-lg text-center mb-2 tracking-tight">
              {activeTab === 'saved'
                ? t('giveaways1.delete.title', { defaultValue: 'Clear Saved Library?' })
                : 'Clear Claimed Archive?'}
            </ThemedText>

            <ThemedText className="font-mont text-zinc-500 dark:text-zinc-400 text-[13px] text-center leading-relaxed mb-6 px-2">
              {activeTab === 'saved'
                ? t('giveaways1.delete.description', { defaultValue: "This action will permanently remove all pinned giveaways from your saved list. You'll need to explore and re-add them manually." })
                : 'This will remove all archived games and reset your lifetime money saved counter to $0.00.'}
            </ThemedText>

            <View className="flex-row gap-3">
              <Pressable
                onPress={() => setShowClearConfirm(false)}
                style={{ backgroundColor: isDark ? '#2c2c35' : '#f1f2f6' }}
                className="flex-1 h-11 rounded-full items-center justify-center active:opacity-75"
              >
                <ThemedText className="font-montBold text-xs uppercase tracking-wider">
                  {t('updateModal.later', { defaultValue: 'Cancel' })}
                </ThemedText>
              </Pressable>

              <Pressable
                onPress={handleConfirmClear}
                style={{ backgroundColor: '#ef4444' }}
                className="flex-1 h-11 rounded-full items-center justify-center active:opacity-90 shadow-md shadow-red-500/20"
              >
                <ThemedText className="text-white font-montBlack text-xs uppercase tracking-wider">
                  {t('giveaways1.delete.confirmButton', { defaultValue: 'Wipe All' })}
                </ThemedText>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}