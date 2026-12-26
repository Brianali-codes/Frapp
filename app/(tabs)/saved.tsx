import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { getNotifee } from '@/lib/notifications';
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
import * as Haptics from 'expo-haptics';
import Moon from 'iconsax-react-nativejs/dist/cjs/Moon';
import Sun1 from 'iconsax-react-nativejs/dist/cjs/Sun1';
import Heart from 'iconsax-react-nativejs/dist/cjs/Heart';
import Trash from 'iconsax-react-nativejs/dist/cjs/Trash';
import Shop from 'iconsax-react-nativejs/dist/cjs/Shop';
import ArchiveBook from 'iconsax-react-nativejs/dist/cjs/ArchiveBook';
import TimerStart from 'iconsax-react-nativejs/dist/cjs/TimerStart';
import TickCircle from 'iconsax-react-nativejs/dist/cjs/TickCircle';
import Refresh2 from 'iconsax-react-nativejs/dist/cjs/Refresh2';
import Gift from 'iconsax-react-nativejs/dist/cjs/Gift';
import ArrowRight2 from 'iconsax-react-nativejs/dist/cjs/ArrowRight2';

import DealItem, { DealCardVariant } from '@/components/custom/DealItem';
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

type LibraryCardVariant = DealCardVariant;

const LAYOUT_STORAGE_KEY = '@saved_items_layout_variant';
const LAYOUT_ORDER: LibraryCardVariant[] = ['poster', 'normal', 'compact', 'minimal'];
const LAYOUT_LABELS: Record<LibraryCardVariant, string> = {
  poster: 'Poster',
  normal: 'Normal',
  compact: 'Compact',
  minimal: 'Minimal',
};

// Lazy-load Notifee so Web previews never crash on native-only module imports
function getNotifeeModule(): any | null {
  if (Platform.OS === 'web' || !NativeModules?.NotifeeApiModule) return null;
  try {
    return getNotifee();
  } catch {
    return null;
  }
}

const FILTER_OPTIONS = [
  { id: 'all', key: 'giveaways.platforms.all', label: 'All', icon: ArchiveBook, iconUri: null },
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

  // Additional CheapShark Store ID Filters (Steam/GOG/Epic deduplicated via slug mapping below)
  { id: '2', key: 'deals.stores.gamersgate', label: 'GamersGate', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/1.png' },
  { id: '3', key: 'deals.stores.gmg', label: 'GreenManGaming', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/2.png' },
  { id: '8', key: 'deals.stores.humble', label: 'Humble Store', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/7.png' },
  { id: '11', key: 'deals.stores.macgamestore', label: 'MacGamestore', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/10.png' },
  { id: '13', key: 'deals.stores.ubisoft', label: 'Ubisoft Store', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/12.png' },
  { id: '15', key: 'deals.stores.fanatical', label: 'Fanatical', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/14.png' },
  { id: '21', key: 'deals.stores.wingamestore', label: 'WinGameStore', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/20.png' },
  { id: '23', key: 'deals.stores.gamebillet', label: 'GameBillet', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/22.png' },
  { id: '24', key: 'deals.stores.voidu', label: 'Voidu', icon: Shop, iconUri: 'https://www.cheapshark.com/img/stores/icons/23.png' },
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
  steam: ['1'],
  gog: ['7'],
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

function LayoutGlyph({ variant, color }: { variant: LibraryCardVariant; color: string }) {
  if (variant === 'poster') {
    return (
      <View
        style={{
          width: 15,
          height: 15,
          borderRadius: 4,
          borderWidth: 1.6,
          borderColor: color,
          justifyContent: 'flex-end',
          padding: 2,
        }}
      >
        <View style={{ height: 2, width: '78%', borderRadius: 1, backgroundColor: color, marginBottom: 1.5 }} />
        <View style={{ height: 2, width: '48%', borderRadius: 1, backgroundColor: color }} />
      </View>
    );
  }

  if (variant === 'normal') {
    return (
      <View style={{ width: 15, height: 15, justifyContent: 'space-between' }}>
        <View style={{ height: 8.5, borderRadius: 2.5, borderWidth: 1.5, borderColor: color }} />
        <View style={{ height: 2, width: '92%', borderRadius: 1, backgroundColor: color }} />
        <View style={{ height: 2, width: '60%', borderRadius: 1, backgroundColor: color }} />
      </View>
    );
  }

  if (variant === 'compact') {
    return (
      <View style={{ width: 15, height: 15, justifyContent: 'space-between' }}>
        {[0, 1].map((row) => (
          <View key={row} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
            <View style={{ width: 6, height: 6, borderRadius: 1.5, borderWidth: 1.4, borderColor: color }} />
            <View style={{ flex: 1, gap: 1.5 }}>
              <View style={{ height: 1.6, borderRadius: 1, backgroundColor: color }} />
              <View style={{ height: 1.6, width: '65%', borderRadius: 1, backgroundColor: color }} />
            </View>
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={{ width: 15, height: 15, justifyContent: 'space-between', paddingVertical: 1 }}>
      {[0, 1, 2].map((row) => (
        <View
          key={row}
          style={{
            height: 2.2,
            borderRadius: 1.5,
            backgroundColor: color,
            width: row === 2 ? '68%' : '100%',
          }}
        />
      ))}
    </View>
  );
}

function LibrarySummarySkeleton({
  isDark,
  cardBgColor,
  adaptiveBorderColor,
  accentTint,
}: {
  isDark: boolean;
  cardBgColor: string;
  adaptiveBorderColor: string;
  accentTint: string;
}) {
  const shimmerBg = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';
  const greenShimmer = isDark ? 'rgba(34, 197, 94, 0.25)' : 'rgba(34, 197, 94, 0.2)';
  const dividerBg = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)';

  return (
    <View
      style={{
        backgroundColor: cardBgColor,
        borderWidth: 1,
        borderColor: adaptiveBorderColor,
      }}
      className="rounded-2xl px-3.5 py-3 mb-4 opacity-80"
    >
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center flex-1">
          <View className="pr-3">
            <View className="w-10 h-4 rounded mb-1.5" style={{ backgroundColor: shimmerBg }} />
            <View className="w-14 h-2 rounded" style={{ backgroundColor: shimmerBg }} />
          </View>

          <View style={{ width: 1, height: 26, backgroundColor: dividerBg }} />

          <View className="pl-3">
            <View className="w-16 h-4 rounded mb-1.5" style={{ backgroundColor: greenShimmer }} />
            <View className="w-16 h-2 rounded" style={{ backgroundColor: shimmerBg }} />
          </View>
        </View>

        <View className="w-24 h-7 rounded-full" style={{ backgroundColor: accentTint }} />
      </View>
    </View>
  );
}

function CardListSkeleton({
  isDark,
  cardBgColor,
  adaptiveBorderColor,
  accentTint,
  variant,
}: {
  isDark: boolean;
  cardBgColor: string;
  adaptiveBorderColor: string;
  accentTint: string;
  variant: LibraryCardVariant;
}) {
  const shimmerBg = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';
  const borderLine = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.04)';
  const buttons = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';
  const mockItems = [1, 2, 3, 4];

  return (
    <View className="w-full">
      {mockItems.map((item) => {
        if (variant === 'poster') {
          return (
            <View
              key={item}
              style={{
                height: 238,
                borderRadius: 24,
                borderWidth: 1,
                borderColor: adaptiveBorderColor,
                backgroundColor: cardBgColor,
              }}
              className="w-full mb-4 p-3.5 justify-between overflow-hidden opacity-80"
            >
              <View className="flex-row items-center justify-between">
                <View className="w-24 h-6 rounded-full" style={{ backgroundColor: shimmerBg }} />
                <View className="w-16 h-6 rounded-full" style={{ backgroundColor: accentTint }} />
              </View>

              <View>
                <View className="w-20 h-2.5 rounded mb-2" style={{ backgroundColor: shimmerBg }} />
                <View className="w-4/5 h-5 rounded-md mb-3" style={{ backgroundColor: shimmerBg }} />
                <View
                  style={{ borderTopWidth: 1, borderColor: borderLine }}
                  className="flex-row items-center justify-between pt-2.5"
                >
                  <View
                    className="w-20 h-5 rounded-md"
                    style={{ backgroundColor: 'rgba(34, 197, 94, 0.2)' }}
                  />
                  <View className="flex-row items-center gap-1.5">
                    <View className="w-9 h-9 rounded-full" style={{ backgroundColor: buttons }} />
                    <View className="w-9 h-9 rounded-full" style={{ backgroundColor: buttons }} />
                    <View className="w-20 h-9 rounded-full" style={{ backgroundColor: accentTint }} />
                  </View>
                </View>
              </View>
            </View>
          );
        }

        if (variant === 'minimal') {
          return (
            <View
              key={item}
              style={{
                borderWidth: 1,
                borderColor: adaptiveBorderColor,
                backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
              }}
              className="rounded-2xl overflow-hidden w-full mb-4 p-2.5 flex-row gap-3 opacity-80"
            >
              <View className="w-24 h-24 rounded-xl shrink-0" style={{ backgroundColor: shimmerBg }} />
              <View className="flex-1 justify-between py-0.5">
                <View>
                  <View className="w-4/5 h-3.5 rounded mb-2" style={{ backgroundColor: shimmerBg }} />
                  <View className="w-full h-2.5 rounded mb-1" style={{ backgroundColor: shimmerBg }} />
                  <View className="w-3/5 h-2.5 rounded" style={{ backgroundColor: shimmerBg }} />
                </View>
                <View className="flex-row items-center justify-between mt-1">
                  <View className="w-16 h-3 rounded" style={{ backgroundColor: shimmerBg }} />
                  <View className="flex-row gap-1.5">
                    <View className="w-6 h-6 rounded-lg" style={{ backgroundColor: buttons }} />
                    <View className="w-6 h-6 rounded-lg" style={{ backgroundColor: buttons }} />
                  </View>
                </View>
              </View>
            </View>
          );
        }

        return (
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
                <View
                  style={{ height: 150, backgroundColor: shimmerBg }}
                  className="w-full relative justify-between p-3"
                >
                  <View className="flex-row justify-between items-center w-full">
                    <View
                      className="w-16 h-5 rounded-md"
                      style={{
                        backgroundColor: isDark
                          ? 'rgba(255, 255, 255, 0.12)'
                          : 'rgba(0, 0, 0, 0.08)',
                      }}
                    />
                    <View
                      className="w-20 h-6 rounded-xl items-center justify-center"
                      style={{ backgroundColor: accentTint }}
                    />
                  </View>
                </View>

                <View className="p-4">
                  <View className="w-3/4 h-4 rounded-md mb-2" style={{ backgroundColor: shimmerBg }} />
                  <View className="w-full h-3 rounded mb-1.5" style={{ backgroundColor: shimmerBg }} />
                  <View className="w-1/2 h-3 rounded mb-3" style={{ backgroundColor: shimmerBg }} />

                  <View
                    style={{ borderTopWidth: 1, borderColor: borderLine }}
                    className="flex-row items-center justify-between pt-3 mt-1"
                  >
                    <View className="flex-row gap-2">
                      <View className="w-24 h-6 rounded-md" style={{ backgroundColor: accentTint }} />
                      <View className="w-6 h-6 rounded-md" style={{ backgroundColor: accentTint }} />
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
                  <View
                    className="w-5 h-5 rounded-lg"
                    style={{
                      backgroundColor: isDark ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.7)',
                    }}
                  />
                  <View className="w-14 h-3 rounded-sm" style={{ backgroundColor: accentTint }} />
                </View>

                <View className="flex-1 justify-between h-20 py-0.5">
                  <View>
                    <View className="w-5/6 h-4 rounded mb-2" style={{ backgroundColor: shimmerBg }} />
                    <View className="w-2/5 h-3 rounded-md" style={{ backgroundColor: shimmerBg }} />
                  </View>

                  <View className="flex-row items-center justify-between mt-auto">
                    <View className="w-16 h-3 rounded" style={{ backgroundColor: shimmerBg }} />
                    <View className="flex-row items-center gap-2">
                      <View className="w-7 h-7 rounded-lg" style={{ backgroundColor: buttons }} />
                      <View className="w-7 h-7 rounded-lg" style={{ backgroundColor: buttons }} />
                      <View className="w-7 h-7 rounded-lg" style={{ backgroundColor: buttons }} />
                    </View>
                  </View>
                </View>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

export default function SavedItemsScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { formatSecondary } = useCurrency();
  const scrollRef = useRef<ScrollView>(null);
  const layoutToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'saved' | 'claimed'>('saved');
  const [savedGiveaways, setSavedGiveaways] = useState<any[]>([]);
  const [claimedGames, setClaimedGames] = useState<ClaimedGame[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<string>('all');
  const [layoutVariant, setLayoutVariant] = useState<LibraryCardVariant>('poster');
  const [layoutToast, setLayoutToast] = useState<string | null>(null);

  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const backgroundColor = useThemeColor({}, 'background');
  const { themeMode, toggleTheme, amoledEnabled, accent } = useCustomTheme();

  const isDark = themeMode === 'dark';
  const cardBgColor = isDark ? (amoledEnabled ? '#111114' : '#2c2c35') : '#f1f2f6';
  const modalBgColor = isDark ? (amoledEnabled ? '#0e0e11' : '#1e1e24') : '#ffffff';
  const modalOverlayColor = isDark ? 'rgba(0, 0, 0, 0.72)' : 'rgba(0, 0, 0, 0.54)';
  const adaptiveBorderColor = isDark ? 'rgba(255, 255, 255, 0.08)' : '#e4e4e7';
  const urgencyColor = isDark ? '#fb7185' : '#e11d48';

  // Load Layout Preference from AsyncStorage
  useEffect(() => {
    const loadStoredPreferences = async () => {
      try {
        const savedLayout = await AsyncStorage.getItem(LAYOUT_STORAGE_KEY);
        if (savedLayout && LAYOUT_ORDER.includes(savedLayout as LibraryCardVariant)) {
          setLayoutVariant(savedLayout as LibraryCardVariant);
        }
      } catch (error) {
        console.error('Failed to load local storage configurations:', error);
      }
    };

    loadStoredPreferences();

    return () => {
      if (layoutToastTimerRef.current) clearTimeout(layoutToastTimerRef.current);
    };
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

  const scheduleExpirationReminders = useCallback(
    async (giveaways: any[]) => {
      const notifeeMod = getNotifeeModule();
      if (!notifeeMod) return;
      const notifee = notifeeMod.default;
      const { TriggerType, AndroidImportance } = notifeeMod;

      try {
        await notifee.requestPermission();
        const channelId = await notifee.createChannel({
          id: 'giveaway_reminders',
          name: 'Giveaway Reminders',
          importance: AndroidImportance.HIGH,
        });

        const trackedRaw = await AsyncStorage.getItem('scheduled_reminder_ids');
        const trackedIds: Record<string | number, boolean> = trackedRaw
          ? JSON.parse(trackedRaw)
          : {};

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
    },
    [parseEndDate]
  );

  const loadLibrary = useCallback(async () => {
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
  }, [scheduleExpirationReminders]);

  useFocusEffect(
    useCallback(() => {
      loadLibrary();
    }, [loadLibrary])
  );

  const itemMatchesFilterId = useCallback((item: any, filterId: string) => {
    if (filterId === 'all') return true;

    const itemStoreID = String(item.storeID || '').trim();
    const itemPlatformStr = String(item.platform || item.platforms || '').toLowerCase();

    if (itemStoreID && itemStoreID === filterId) return true;
    if (itemPlatformStr && itemPlatformStr.includes(filterId.toLowerCase())) return true;

    const storeKeywords = STORE_ID_TO_PLATFORM_KEYWORDS[filterId];
    if (storeKeywords && storeKeywords.some((kw) => itemPlatformStr.includes(kw))) return true;

    const mappedStoreIDs = PLATFORM_SLUG_TO_STORE_IDS[filterId];
    if (mappedStoreIDs && mappedStoreIDs.includes(itemStoreID)) return true;

    return false;
  }, []);

  const matchesFilter = useCallback(
    (item: any) => itemMatchesFilterId(item, selectedFilter),
    [itemMatchesFilterId, selectedFilter]
  );

  const activeItems = activeTab === 'saved' ? savedGiveaways : claimedGames;

  // Smart filter bar: only display 'All' + platforms/stores present in the user's current list
  const availableFilters = useMemo(() => {
    return FILTER_OPTIONS.filter((opt) => {
      if (opt.id === 'all' || opt.id === selectedFilter) return true;
      return activeItems.some((item) => itemMatchesFilterId(item, opt.id));
    });
  }, [activeItems, selectedFilter, itemMatchesFilterId]);

  const expiredItems = useMemo(
    () => savedGiveaways.filter((item) => isItemExpired(item)),
    [savedGiveaways, isItemExpired]
  );

  const savedSummary = useMemo(() => {
    let pendingValueUsd = 0;
    let expiringSoon = 0;
    const nowMs = Date.now();
    const fortyEightHoursMs = 48 * 60 * 60 * 1000;

    savedGiveaways.forEach((item) => {
      pendingValueUsd += calculateItemSavingsUsd(item);

      const endDate = parseEndDate(item);
      if (endDate) {
        const diff = endDate.getTime() - nowMs;
        if (diff > 0 && diff <= fortyEightHoursMs) {
          expiringSoon += 1;
        }
      }
    });

    return {
      pinnedCount: savedGiveaways.length,
      pendingValueUsd,
      expiringSoon,
    };
  }, [savedGiveaways, parseEndDate]);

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

  const localPendingValue = formatSecondary(savedSummary.pendingValueUsd);
  const localLifetimeSavings = formatSecondary(lifetimeSavingsUsd);

  const handleCleanUpExpired = async () => {
    if (expiredItems.length === 0) return;

    triggerHaptic('success');
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

    const remainingActive = savedGiveaways.filter((item) => !isItemExpired(item));
    setSavedGiveaways(remainingActive);

    try {
      await AsyncStorage.setItem('saved_giveaways', JSON.stringify(remainingActive));
      const notifee = getNotifeeModule()?.default;
      if (notifee) {
        await Promise.all(
          expiredItems.map((item) => {
            const id = item.id || item.dealID;
            return notifee.cancelNotification(`giveaway_${id}`).catch(() => {});
          })
        );
      }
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
      const notifee = getNotifeeModule()?.default;
      if (notifee) {
        await notifee.cancelNotification(`giveaway_${itemId}`).catch(() => {});
      }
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
    const currentIndex = LAYOUT_ORDER.indexOf(layoutVariant);
    const nextVariant = LAYOUT_ORDER[(currentIndex + 1) % LAYOUT_ORDER.length];
    setLayoutVariant(nextVariant);

    setLayoutToast(LAYOUT_LABELS[nextVariant]);
    if (layoutToastTimerRef.current) clearTimeout(layoutToastTimerRef.current);
    layoutToastTimerRef.current = setTimeout(() => setLayoutToast(null), 1400);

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
      const notifee = getNotifeeModule()?.default;
      if (notifee) {
        await notifee.cancelNotification(`giveaway_${giveawayId}`).catch(() => {});
      }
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
        const notifee = getNotifeeModule()?.default;
        if (notifee) {
          await notifee.cancelAllNotifications().catch(() => {});
          await notifee.cancelTriggerNotifications().catch(() => {});
        }
        setSavedGiveaways([]);
      } else {
        await clearClaimedArchive();
        setClaimedGames([]);
      }
      setSelectedFilter('all');
    } catch (error) {
      console.error('Error clearing library tab:', error);
    }
  };

  const handleTabSwitch = (nextTab: 'saved' | 'claimed') => {
    if (nextTab === activeTab) return;
    triggerHaptic('light');
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setActiveTab(nextTab);
    setSelectedFilter('all');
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
              style={{ backgroundColor: accent.primary }}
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
                <LayoutGlyph variant={layoutVariant} color={accent.primary} />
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

        {/* --- BRIEF LAYOUT SWITCH TOAST --- */}
        {layoutToast && activeTab === 'saved' && (
          <View className="items-end mb-2 -mt-2">
            <View
              style={{ backgroundColor: accent.tintBg, borderColor: accent.primary, borderWidth: 1 }}
              className="px-2.5 py-1 rounded-full"
            >
              <ThemedText
                style={{ color: isDark ? accent.iconDark : accent.iconLight }}
                className="text-[10px] font-montBlack uppercase tracking-wider"
              >
                View: {layoutToast}
              </ThemedText>
            </View>
          </View>
        )}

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
              backgroundColor: activeTab === 'saved' ? accent.primary : 'transparent',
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

        {/* --- REFINED METRIC STRIP (SAVED TAB) --- */}
        {isLoading ? (
          <LibrarySummarySkeleton
            isDark={isDark}
            cardBgColor={cardBgColor}
            adaptiveBorderColor={adaptiveBorderColor}
            accentTint={accent.tintBg}
          />
        ) : activeTab === 'saved' && savedGiveaways.length > 0 ? (
          <View
            style={[
              {
                backgroundColor: cardBgColor,
                borderWidth: 1,
                borderColor: adaptiveBorderColor,
              },
              Platform.select({
                ios: {
                  shadowColor: '#000000',
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: isDark ? 0.22 : 0.06,
                  shadowRadius: 8,
                },
                android: { elevation: 2 },
              }),
            ]}
            className="rounded-2xl px-3.5 py-3 mb-4"
          >
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-row items-center flex-1">
                {/* Pinned Count */}
                <View className="pr-3">
                  <View className="flex-row items-center gap-1.5">
                    <View
                      style={{ backgroundColor: accent.tintBg }}
                      className="w-3.5 h-3.5 rounded-full items-center justify-center"
                    >
                      <View
                        style={{ backgroundColor: accent.primary }}
                        className="w-1.5 h-1.5 rounded-full"
                      />
                    </View>
                    <ThemedText className="text-base font-montBlack leading-none tracking-tight">
                      {savedSummary.pinnedCount}
                    </ThemedText>
                  </View>
                  <ThemedText className="text-[9px] font-montBold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mt-1">
                    Pinned
                  </ThemedText>
                </View>

                <View
                  style={{
                    width: 1,
                    height: 26,
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.09)'
                      : 'rgba(0, 0, 0, 0.08)',
                  }}
                />

                {/* Pending Savings Value */}
                <View className="pl-3 flex-shrink">
                  <ThemedText
                    style={{ color: '#22c55e' }}
                    numberOfLines={1}
                    className="text-base font-montBlack leading-none tracking-tight"
                  >
                    ${savedSummary.pendingValueUsd.toFixed(2)}
                  </ThemedText>
                  <ThemedText
                    numberOfLines={1}
                    className="text-[9px] font-montBold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mt-1"
                  >
                    {localPendingValue ? localPendingValue : 'Pending Value'}
                  </ThemedText>
                </View>
              </View>

              {/* Quick Switch to Claimed Archive */}
              <Pressable
                onPress={() => handleTabSwitch('claimed')}
                style={{
                  backgroundColor:
                    claimedGames.length > 0
                      ? 'rgba(16, 185, 129, 0.14)'
                      : accent.tintBg,
                  borderColor:
                    claimedGames.length > 0
                      ? 'rgba(16, 185, 129, 0.28)'
                      : isDark
                        ? 'rgba(255, 255, 255, 0.08)'
                        : 'rgba(0, 0, 0, 0.06)',
                  borderWidth: 1,
                }}
                className="px-2.5 py-1.5 rounded-full flex-row items-center gap-1 shrink-0 active:opacity-70"
              >
                <TickCircle
                  size="11"
                  color={
                    claimedGames.length > 0
                      ? '#10b981'
                      : isDark
                        ? accent.iconDark
                        : accent.iconLight
                  }
                  variant="Bold"
                />
                <ThemedText
                  style={{
                    color:
                      claimedGames.length > 0
                        ? '#10b981'
                        : isDark
                          ? accent.iconDark
                          : accent.iconLight,
                  }}
                  className="text-[10px] font-montBlack tracking-tight"
                >
                  {claimedGames.length > 0
                    ? `$${Math.round(lifetimeSavingsUsd)} Claimed`
                    : 'Archive'}
                </ThemedText>
                <ArrowRight2
                  size="10"
                  color={
                    claimedGames.length > 0
                      ? '#10b981'
                      : isDark
                        ? accent.iconDark
                        : accent.iconLight
                  }
                  variant="Linear"
                />
              </Pressable>
            </View>

            {/* Conditional Slim Urgency Sub-Row */}
            {savedSummary.expiringSoon > 0 && (
              <View
                style={{
                  borderTopWidth: 1,
                  borderColor: isDark
                    ? 'rgba(255, 255, 255, 0.06)'
                    : 'rgba(0, 0, 0, 0.05)',
                }}
                className="flex-row items-center justify-between pt-2 mt-2.5"
              >
                <View className="flex-row items-center gap-1.5 flex-1">
                  <TimerStart size="12" color={urgencyColor} variant="Bold" />
                  <ThemedText
                    style={{ color: urgencyColor }}
                    numberOfLines={1}
                    className="text-[10px] font-montBold"
                  >
                    {savedSummary.expiringSoon}{' '}
                    {savedSummary.expiringSoon === 1 ? 'saved drop' : 'saved drops'} expiring within 48h
                  </ThemedText>
                </View>
              </View>
            )}
          </View>
        ) : null}

        {/* --- LIFETIME MONEY SAVED CARD (CLAIMED TAB) --- */}
        {!isLoading && activeTab === 'claimed' && (
          <View
            style={{
              backgroundColor: isDark
                ? 'rgba(16, 185, 129, 0.10)'
                : 'rgba(16, 185, 129, 0.08)',
              borderColor: 'rgba(16, 185, 129, 0.28)',
              borderWidth: 1,
            }}
            className="rounded-3xl p-4 mb-4 flex-row items-center justify-between"
          >
            <View className="flex-1 pr-3">
              <View className="flex-row items-center gap-1.5 mb-1">
                <Gift size="14" color="#10b981" variant="Bold" />
                <Text className="text-[10px] font-montBlack uppercase tracking-widest text-emerald-500">
                  {t('library.lifetimeSavedLabel', 'Lifetime Money Saved')}
                </Text>
              </View>

              <View className="flex-row items-baseline gap-2 flex-wrap">
                <ThemedText className="font-montBlack text-2xl text-emerald-500 tracking-tight">
                  ${lifetimeSavingsUsd.toFixed(2)}
                </ThemedText>
                {localLifetimeSavings && (
                  <Text className="text-xs font-montBold text-emerald-500/80">
                    ({localLifetimeSavings})
                  </Text>
                )}
              </View>

              <ThemedText className="text-[11px] font-mont text-zinc-500 dark:text-zinc-400 mt-1">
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

        {/* --- SMART LIBRARY FILTER CHIPS BAR (ONLY RELEVANT PLATFORMS) --- */}
        {!isLoading && activeListLength > 0 && availableFilters.length > 1 && (
          <View className="w-full mb-3">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="-mx-4 py-1"
              style={{ height: 46 }}
              contentContainerStyle={{ alignItems: 'center', gap: 8, paddingHorizontal: 16 }}
            >
              {availableFilters.map((filter) => {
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
                      backgroundColor: isSelected
                        ? activeTab === 'claimed'
                          ? '#10b981'
                          : accent.primary
                        : isDark
                          ? '#27272a'
                          : '#f4f4f5',
                      borderWidth: 1,
                      borderColor: isSelected
                        ? activeTab === 'claimed'
                          ? '#10b981'
                          : accent.primary
                        : isDark
                          ? '#3c3c3a'
                          : '#e4e4e7',
                      height: 34,
                    }}
                    className="px-3 rounded-full flex-row items-center gap-1.5 shadow-sm"
                  >
                    {filter.iconUri ? (
                      <Image
                        source={{ uri: filter.iconUri }}
                        style={{ width: 14, height: 14, borderRadius: 3 }}
                        contentFit="contain"
                      />
                    ) : (
                      <IconComponent
                        size="13"
                        color={isSelected ? '#ffffff' : isDark ? '#a3a3b5' : '#71717a'}
                        variant="Bold"
                      />
                    )}
                    <ThemedText
                      style={{
                        color: isSelected ? '#ffffff' : isDark ? '#a3a3b5' : '#71717a',
                      }}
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
              backgroundColor: isDark
                ? 'rgba(244, 63, 94, 0.10)'
                : 'rgba(244, 63, 94, 0.08)',
              borderColor: 'rgba(244, 63, 94, 0.28)',
              borderWidth: 1,
            }}
            className="flex-row items-center justify-between rounded-2xl px-3.5 py-2.5 mb-4"
          >
            <View className="flex-row items-center gap-2 flex-1 pr-2">
              <TimerStart size="16" color={urgencyColor} variant="Bold" />
              <ThemedText
                style={{ color: urgencyColor }}
                className="text-xs font-montBold flex-shrink"
                numberOfLines={1}
              >
                {expiredItems.length === 1
                  ? t('library.expiredSingle', '1 expired giveaway')
                  : t('library.expiredPlural', '{{count}} expired giveaways', {
                      count: expiredItems.length,
                    })}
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
            accentTint={accent.tintBg}
            isDark={isDark}
          />
        ) : activeTab === 'saved' ? (
          filteredGiveaways.length === 0 ? (
            <View
              style={[
                { backgroundColor: cardBgColor, borderWidth: 1, borderColor: adaptiveBorderColor },
                Platform.select({
                  ios: {
                    shadowColor: '#000000',
                    shadowOffset: { width: 0, height: 6 },
                    shadowOpacity: isDark ? 0.3 : 0.08,
                    shadowRadius: 12,
                  },
                  android: { elevation: 4 },
                }),
              ]}
              className="rounded-3xl p-6 items-center justify-center my-6"
            >
              <View
                style={{ backgroundColor: accent.tintBg }}
                className="w-16 h-16 rounded-2xl items-center justify-center mb-4"
              >
                <Heart size="36" color={accent.primary} variant="Broken" />
              </View>
              <ThemedText className="font-montBlack text-lg text-center mb-2 tracking-tight">
                {t('giveaways.empty.title', {
                  defaultValue:
                    savedGiveaways.length === 0 ? 'Your Library is Empty' : 'No Items Found',
                })}
              </ThemedText>
              <ThemedText className="font-mont text-zinc-500 dark:text-zinc-400 text-sm text-center leading-relaxed mb-6 px-4">
                {t('giveaways.empty.description', {
                  defaultValue:
                    savedGiveaways.length === 0
                      ? 'Explore ongoing free drops and tap the heart icon to save them here for easy claiming later!'
                      : 'No pinned items match this specific category filter.',
                })}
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
                text={t('giveaways1.empty.viewAllButton', {
                  defaultValue:
                    savedGiveaways.length === 0 ? 'Explore the App' : 'Reset Filter',
                })}
              />
            </View>
          ) : (
            <View className="w-full mb-20">
              {filteredGiveaways.map((item) => {
                const isDeal = Boolean(
                  item.dealID ||
                    item.savings ||
                    (item.storeID && item.normalPrice && item.storeID !== '0')
                );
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
                        <View className="absolute top-3 right-3 z-20 bg-rose-500/95 px-2 py-0.5 rounded-full border border-white/20">
                          <Text className="text-[8px] font-montBlack text-white uppercase tracking-wider">
                            {t('library.expiredBadge', 'EXPIRED')}
                          </Text>
                        </View>
                      )}
                      <View style={{ opacity: expired ? 0.65 : 1 }}>{card}</View>
                    </View>

                    {/* Slim Mark-as-Claimed Action Pill tucked below card */}
                    <View
                      className={`${
                        layoutVariant === 'normal' ? '-mt-3' : '-mt-2.5'
                      } mb-4 flex-row items-center justify-end px-1`}
                    >
                      <Pressable
                        onPress={() => handleMarkAsClaimed(item)}
                        style={{
                          backgroundColor: isDark
                            ? 'rgba(16, 185, 129, 0.14)'
                            : 'rgba(16, 185, 129, 0.10)',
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
                ios: {
                  shadowColor: '#000000',
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: isDark ? 0.3 : 0.08,
                  shadowRadius: 12,
                },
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
                  style={[
                    {
                      backgroundColor: cardBgColor,
                      borderColor: adaptiveBorderColor,
                      borderWidth: 1,
                    },
                    Platform.select({
                      ios: {
                        shadowColor: '#000000',
                        shadowOffset: { width: 0, height: 2 },
                        shadowOpacity: isDark ? 0.2 : 0.05,
                        shadowRadius: 8,
                      },
                      android: { elevation: 2 },
                    }),
                  ]}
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
                      <ThemedText className="text-[11px] font-mont text-zinc-500 dark:text-zinc-400 mt-0.5">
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
                            backgroundColor: accent.tintBg,
                            borderColor: isDark
                              ? 'rgba(255,255,255,0.08)'
                              : 'rgba(0,0,0,0.06)',
                            borderWidth: 1,
                          }}
                          className="p-2 rounded-xl active:opacity-60"
                        >
                          <Refresh2
                            size="14"
                            color={isDark ? accent.iconDark : accent.iconLight}
                            variant="Broken"
                          />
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
              {
                backgroundColor: modalBgColor,
                borderWidth: 1,
                borderColor: adaptiveBorderColor,
              },
              Platform.select({
                ios: {
                  shadowColor: '#000000',
                  shadowOffset: { width: 0, height: 10 },
                  shadowOpacity: 0.25,
                  shadowRadius: 15,
                },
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
                ? t('giveaways1.delete.description', {
                    defaultValue:
                      "This action will permanently remove all pinned giveaways from your saved list. You'll need to explore and re-add them manually.",
                  })
                : 'This will remove all archived games and reset your lifetime money saved counter to $0.00.'}
            </ThemedText>

            <View className="flex-row gap-3">
              <Pressable
                onPress={() => setShowClearConfirm(false)}
                style={{ backgroundColor: cardBgColor }}
                className="flex-1 h-11 rounded-full items-center justify-center active:opacity-75"
              >
                <ThemedText className="font-montBold text-xs uppercase tracking-wider">
                  {t('updateModal.later', { defaultValue: 'Cancel' })}
                </ThemedText>
              </Pressable>

              <Pressable
                onPress={handleConfirmClear}
                style={{ backgroundColor: '#ef4444' }}
                className="flex-1 h-11 rounded-full items-center justify-center active:opacity-90 shadow-md"
              >
                <Text className="text-white font-montBlack text-xs uppercase tracking-wider">
                  {t('giveaways1.delete.confirmButton', { defaultValue: 'Wipe All' })}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}