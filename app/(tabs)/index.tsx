import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import {
  ScrollView,
  View,
  Pressable,
  Platform,
  LayoutAnimation,
  TextInput,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import Moon from 'iconsax-react-nativejs/dist/cjs/Moon';
import Sun1 from 'iconsax-react-nativejs/dist/cjs/Sun1';
import WifiSquare from 'iconsax-react-nativejs/dist/cjs/WifiSquare';
import Filter from 'iconsax-react-nativejs/dist/cjs/Filter';
import Element3 from 'iconsax-react-nativejs/dist/cjs/Element3';
import SearchNormal from 'iconsax-react-nativejs/dist/cjs/SearchNormal';
import CloseCircle from 'iconsax-react-nativejs/dist/cjs/CloseCircle';
import Shop from 'iconsax-react-nativejs/dist/cjs/Shop';
import Game from 'iconsax-react-nativejs/dist/cjs/Game';
import Gift from 'iconsax-react-nativejs/dist/cjs/Gift';
import Flash from 'iconsax-react-nativejs/dist/cjs/Flash';
import ArchiveAdd from 'iconsax-react-nativejs/dist/cjs/ArchiveAdd';
import TimerStart from 'iconsax-react-nativejs/dist/cjs/TimerStart';
import ArrowRight2 from 'iconsax-react-nativejs/dist/cjs/ArrowRight2';
import AsyncStorage from '@react-native-async-storage/async-storage';

import GiveawayItem, { GiveawayCardVariant } from '@/components/custom/GiveawayItem';
import HighestWorthCarousel from '@/components/custom/HighestWorthCarousel';
import Button from '@/components/custom/Button';
import OfflineCacheBanner from '@/components/custom/OfflineCacheBanner';
import RecentSearchChips from '@/components/custom/RecentSearchChips';
import { ThemedText } from '@/components/ThemedText';

import { useTranslation } from 'react-i18next';
import i18nInstanceSource from '@/components/i18n';

import { API_ENDPOINTS } from '@/constants/api';
import { useThemeColor } from '@/hooks/useThemeColor';
import { useCustomTheme } from '@/context/ThemeContext';
import { useFeedPrefs } from '@/hooks/useFeedPrefs';
import { useCurrency } from '@/hooks/useCurrency';
import { loadFeedCache, saveFeedCache } from '@/lib/feedCache';
import {
  buildGiveawaysUrl,
  formatGiveawayDefaultLabel,
  isDlcOrLootItem,
} from '@/lib/feedPrefs';
import {
  loadRecentSearches,
  addRecentSearch,
  removeRecentSearch,
  clearRecentSearches,
} from '@/lib/recentSearches';
import { Giveaway } from '@/types';

const GIVEAWAYS_CACHE_KEY = '@frapp_cache_giveaways';
const LAYOUT_STORAGE_KEY = '@giveaways_layout_variant';
const SUMMARY_COLLAPSED_KEY = '@frapp_summary_collapsed';

const LAYOUT_ORDER: GiveawayCardVariant[] = ['poster', 'normal', 'compact', 'minimal'];
const LAYOUT_LABELS: Record<GiveawayCardVariant, string> = {
  poster: 'Poster',
  normal: 'Normal',
  compact: 'Compact',
  minimal: 'Minimal',
};

const PLATFORMS = [
  { id: 'all', labelKey: 'giveaways.platforms.all', labelDefault: 'All', iconUri: null },
  { id: 'pc', labelKey: 'giveaways.platforms.pc', labelDefault: 'PC', iconUri: 'https://www.svgrepo.com/show/382713/windows-applications.svg' },
  { id: 'steam', labelKey: 'giveaways.platforms.steam', labelDefault: 'Steam', iconUri: 'https://www.svgrepo.com/show/452107/steam.svg' },
  { id: 'epic-games-store', labelKey: 'giveaways.platforms.epic', labelDefault: 'Epic', iconUri: 'https://www.cheapshark.com/img/stores/icons/24.png' },
  { id: 'gog', labelKey: 'giveaways.platforms.gog', labelDefault: 'GOG', iconUri: 'https://www.cheapshark.com/img/stores/icons/6.png' },
  { id: 'ps4', labelKey: 'giveaways.platforms.ps4', labelDefault: 'PS4', iconUri: 'https://www.svgrepo.com/show/452087/playstation.svg' },
  { id: 'ps5', labelKey: 'giveaways.platforms.ps5', labelDefault: 'PS5', iconUri: 'https://www.svgrepo.com/show/452087/playstation.svg' },
  { id: 'xbox-series-xs', labelKey: 'giveaways.platforms.xboxSeries', labelDefault: 'Xbox Series', iconUri: 'https://www.svgrepo.com/show/303368/xbox-9-logo.svg' },
  { id: 'xbox-one', labelKey: 'giveaways.platforms.xboxOne', labelDefault: 'Xbox One', iconUri: 'https://www.svgrepo.com/show/452137/xbox.svg' },
  { id: 'switch', labelKey: 'giveaways.platforms.switch', labelDefault: 'Switch', iconUri: 'https://www.svgrepo.com/show/388137/nintendo-switch.svg' },
  { id: 'android', labelKey: 'giveaways.platforms.android', labelDefault: 'Android', iconUri: 'https://www.svgrepo.com/show/475427/android.svg' },
  { id: 'ios', labelKey: 'giveaways.platforms.ios', labelDefault: 'iOS', iconUri: 'https://www.svgrepo.com/show/494331/apple-round.svg' },
  { id: 'drm-free', labelKey: 'giveaways.platforms.drmFree', labelDefault: 'DRM-Free', iconUri: 'https://www.svgrepo.com/show/477064/unlock.svg' },
  { id: 'itchio', labelKey: 'giveaways.platforms.itchio', labelDefault: 'itch.io', iconUri: 'https://www.svgrepo.com/show/452232/itch-io.svg' },
];

const GIVEAWAY_TYPES = [
  { id: 'all', labelKey: 'giveaways.types.all', labelDefault: 'All Types', icon: ArchiveAdd },
  { id: 'game', labelKey: 'giveaways.types.game', labelDefault: 'Full Games', icon: Game },
  { id: 'loot', labelKey: 'giveaways.types.loot', labelDefault: 'DLC & Loot', icon: Gift },
  { id: 'beta', labelKey: 'giveaways.types.beta', labelDefault: 'Beta Access', icon: Flash },
];

function LayoutGlyph({ variant, color }: { variant: GiveawayCardVariant; color: string }) {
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

interface PaginationButtonProps {
  text: string;
  onPress: () => void;
  isDark: boolean;
}

function PaginationButton({ text, onPress, isDark }: PaginationButtonProps) {
  const dynamicBorderColor = isDark ? 'rgba(255, 255, 255, 1)' : 'rgba(28, 28, 30, 1)';
  const dynamicTextColor = isDark ? '#ffffff' : '#1c1c1e';

  return (
    <Pressable
      onPress={onPress}
      className="w-full h-12 rounded-full border items-center justify-center active:opacity-60 bg-transparent"
      style={{ borderColor: dynamicBorderColor }}
    >
      <ThemedText style={{ color: dynamicTextColor }} className="font-montBold text-sm uppercase tracking-wider">
        {text}
      </ThemedText>
    </Pressable>
  );
}
function WorthSummarySkeleton({
  isDark,
  cardBgColor,
  adaptiveBorderColor,
}: {
  isDark: boolean;
  cardBgColor: string;
  adaptiveBorderColor: string;
  accentTint: string;
  collapsed: boolean;
}) {
  const shimmerBg = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';
  const greenShimmer = isDark ? 'rgba(34, 197, 94, 0.25)' : 'rgba(34, 197, 94, 0.2)';

  return (
    <View
      style={{
        backgroundColor: cardBgColor,
        borderWidth: 1,
        borderColor: adaptiveBorderColor,
      }}
      className="rounded-3xl p-3.5 mb-4 opacity-80"
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <View className="w-2 h-2 rounded-full" style={{ backgroundColor: greenShimmer }} />
          <View className="w-14 h-3.5 rounded" style={{ backgroundColor: shimmerBg }} />
        </View>
        <View className="flex-row items-center gap-2">
          <View className="w-24 h-4 rounded" style={{ backgroundColor: greenShimmer }} />
          <View className="w-6 h-6 rounded-full" style={{ backgroundColor: shimmerBg }} />
        </View>
      </View>

      <View className="flex-row gap-2 mt-3">
        {[1, 2, 3, 4].map((n) => (
          <View key={n} className="w-20 h-7 rounded-full" style={{ backgroundColor: shimmerBg }} />
        ))}
      </View>
    </View>
  );
}

function CarouselSkeleton({
  isDark,
  cardBgColor,
  adaptiveBorderColor,
  accentPrimary,
  accentTint,
}: {
  isDark: boolean;
  cardBgColor: string;
  adaptiveBorderColor: string;
  accentPrimary: string;
  accentTint: string;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = Math.max(220, windowWidth - 32 - 26);

  const shimmerBg = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';
  const borderLine = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.04)';

  return (
    <View className="mb-6 -mx-4 opacity-80 overflow-hidden">
      <View className="flex-row pl-4">
        <View
          style={{
            width: cardWidth,
            marginRight: 12,
            borderWidth: 1,
            borderColor: adaptiveBorderColor,
            backgroundColor: cardBgColor,
          }}
          className="rounded-3xl overflow-hidden shrink-0"
        >
          <View
            style={{ height: 168, backgroundColor: shimmerBg }}
            className="w-full justify-between p-3"
          >
            <View className="flex-row justify-between items-center w-full">
              <View className="w-24 h-5 rounded-full" style={{ backgroundColor: shimmerBg }} />
              <View
                className="w-20 h-5 rounded-full"
                style={{
                  backgroundColor: isDark ? 'rgba(0, 0, 0, 0.4)' : 'rgba(0, 0, 0, 0.14)',
                }}
              />
            </View>
          </View>

          <View className="p-4">
            <View className="w-3/4 h-4 rounded-md mb-2" style={{ backgroundColor: shimmerBg }} />
            <View className="w-full h-3 rounded mb-1.5" style={{ backgroundColor: shimmerBg }} />
            <View className="w-4/5 h-3 rounded mb-2" style={{ backgroundColor: shimmerBg }} />

            <View
              style={{ borderTopWidth: 1, borderColor: borderLine }}
              className="flex-row items-center justify-between pt-3 mt-1"
            >
              <View className="w-24 h-4 rounded" style={{ backgroundColor: accentTint }} />
              <View className="w-16 h-5 rounded-full" style={{ backgroundColor: shimmerBg }} />
            </View>
          </View>
        </View>

        <View
          style={{
            width: 40,
            borderWidth: 1,
            borderColor: adaptiveBorderColor,
            backgroundColor: cardBgColor,
          }}
          className="rounded-3xl overflow-hidden shrink-0 opacity-60"
        >
          <View style={{ height: 168, backgroundColor: shimmerBg }} />
        </View>
      </View>

      <View className="flex-row items-center justify-center mt-2.5">
        {[0, 1, 2, 3, 4].map((_, dotIndex) => (
          <View
            key={dotIndex}
            style={{
              width: dotIndex === 0 ? 20 : 6,
              height: 6,
              backgroundColor:
                dotIndex === 0
                  ? accentPrimary
                  : isDark
                    ? 'rgba(255, 255, 255, 0.2)'
                    : 'rgba(0, 0, 0, 0.15)',
              borderRadius: 999,
              marginHorizontal: 3,
            }}
          />
        ))}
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
  variant: GiveawayCardVariant;
}) {
  const shimmerBg = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';
  const borderLine = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.04)';
  const buttons = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';

  const mockItems = [1, 2, 3, 4, 5];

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
                <View className="w-20 h-6 rounded-full" style={{ backgroundColor: shimmerBg }} />
              </View>

              <View>
                <View className="w-20 h-2.5 rounded mb-2" style={{ backgroundColor: shimmerBg }} />
                <View className="w-4/5 h-5 rounded-md mb-3" style={{ backgroundColor: shimmerBg }} />
                <View
                  style={{ borderTopWidth: 1, borderColor: borderLine }}
                  className="flex-row items-center justify-between pt-2.5"
                >
                  <View className="w-20 h-5 rounded-md" style={{ backgroundColor: 'rgba(34, 197, 94, 0.2)' }} />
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

export default function GiveawayScreen() {
  const scrollRef = useRef<ScrollView>(null);
  const searchInputRef = useRef<TextInput>(null);
  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const saveSearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const layoutToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAppliedDefaultKeyRef = useRef<string | null>(null);

  const { t } = useTranslation(undefined, { i18n: i18nInstanceSource });
  const { prefs: feedPrefs, loaded: prefsLoaded } = useFeedPrefs();
  const { formatSecondary } = useCurrency();

  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [isOfflineCache, setIsOfflineCache] = useState(false);
  const [cacheUpdatedAt, setCacheUpdatedAt] = useState<number | null>(null);
  const [giveaways, setGiveaways] = useState<Giveaway[]>([]);
  const [currentPage, setCurrentPage] = useState(1);

  const itemsPerPage = 10;

  const [prices, setPrices] = useState(0);
  const [worth, setWorth] = useState(0);

  const [selectedPlatform, setSelectedPlatform] = useState<string>('all');
  const [activeMultiPlatforms, setActiveMultiPlatforms] = useState<string[]>([]);
  const [defaultsApplied, setDefaultsApplied] = useState(false);

  const [selectedType, setSelectedType] = useState<string>('all');
  const [sortBy] = useState<string>('date');

  const [showFilterBar, setShowFilterBar] = useState(false);
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  const [layoutVariant, setLayoutVariant] = useState<GiveawayCardVariant>('poster');
  const [layoutToast, setLayoutToast] = useState<string | null>(null);
  const [summaryCollapsed, setSummaryCollapsed] = useState(false);

  const backgroundColor = useThemeColor({}, 'background');
  const { themeMode, toggleTheme, amoledEnabled, accent } = useCustomTheme();

  const isDark = themeMode === 'dark';
  const cardBgColor = isDark ? (amoledEnabled ? '#111114' : '#2c2c35') : '#f1f2f6';
  const adaptiveBorderColor = isDark ? 'rgba(255, 255, 255, 0.08)' : '#e4e4e7';
  const urgencyColor = isDark ? '#fb7185' : '#e11d48';

  useEffect(() => {
    if (!prefsLoaded) return;

    const defaults = feedPrefs.defaultGiveawayPlatforms;
    const defaultKey = defaults.join('+');

    if (lastAppliedDefaultKeyRef.current !== defaultKey) {
      lastAppliedDefaultKeyRef.current = defaultKey;
      if (defaults.length === 0) {
        setSelectedPlatform('all');
        setActiveMultiPlatforms([]);
      } else if (defaults.length === 1) {
        setSelectedPlatform(defaults[0]);
        setActiveMultiPlatforms([]);
      } else {
        setSelectedPlatform('all');
        setActiveMultiPlatforms(defaults);
      }
    }

    setDefaultsApplied(true);
  }, [prefsLoaded, feedPrefs.defaultGiveawayPlatforms]);

  useEffect(() => {
    loadRecentSearches('giveaways').then(setRecentSearches);
    AsyncStorage.getItem(SUMMARY_COLLAPSED_KEY)
      .then((val) => {
        if (val === 'true') setSummaryCollapsed(true);
      })
      .catch(() => {});

    return () => {
      if (saveSearchTimerRef.current) clearTimeout(saveSearchTimerRef.current);
      if (layoutToastTimerRef.current) clearTimeout(layoutToastTimerRef.current);
    };
  }, []);

  const handleToggleSummary = useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSummaryCollapsed((prev) => {
      const next = !prev;
      AsyncStorage.setItem(SUMMARY_COLLAPSED_KEY, String(next)).catch(() => {});
      return next;
    });
  }, []);

  const activePlatforms = useMemo(() => {
    if (activeMultiPlatforms.length > 1) return activeMultiPlatforms;
    return selectedPlatform !== 'all' ? [selectedPlatform] : [];
  }, [activeMultiPlatforms, selectedPlatform]);

  const normalizedSearchQuery = useMemo(() => searchQuery.trim().toLowerCase(), [searchQuery]);

  const filteredGiveaways = useMemo(() => {
    let list = giveaways;

    if (feedPrefs.hideDlcs && selectedType !== 'loot') {
      list = list.filter((item) => !isDlcOrLootItem(item));
    }

    if (!normalizedSearchQuery) return list;

    return list.filter((item) => item.title.toLowerCase().includes(normalizedSearchQuery));
  }, [giveaways, feedPrefs.hideDlcs, selectedType, normalizedSearchQuery]);

 const summaryStats = useMemo(() => {
    let fullGames = 0;
    let dlcLoot = 0;
    let betaAccess = 0;
    let endingSoon = 0;
    let newLast24h = 0;
    let computedWorth = 0;
    let pricedCount = 0;

    let topDrop: { title: string; worthNum: number; worthLabel: string } | null = null;
    let soonestExpiring: { title: string; hoursLeft: number } | null = null;

    const storeCounts: Record<string, number> = {};
    const storeMatchers: { id: string; label: string; iconUri: string | null; terms: string[] }[] = [
      { id: 'steam', label: 'Steam', iconUri: PLATFORMS.find((p) => p.id === 'steam')?.iconUri ?? null, terms: ['steam'] },
      { id: 'epic-games-store', label: 'Epic', iconUri: PLATFORMS.find((p) => p.id === 'epic-games-store')?.iconUri ?? null, terms: ['epic'] },
      { id: 'gog', label: 'GOG', iconUri: PLATFORMS.find((p) => p.id === 'gog')?.iconUri ?? null, terms: ['gog'] },
      { id: 'itchio', label: 'itch.io', iconUri: PLATFORMS.find((p) => p.id === 'itchio')?.iconUri ?? null, terms: ['itch.io', 'itchio'] },
      { id: 'ps5', label: 'PS5', iconUri: PLATFORMS.find((p) => p.id === 'ps5')?.iconUri ?? null, terms: ['ps5', 'playstation 5'] },
      { id: 'ps4', label: 'PS4', iconUri: PLATFORMS.find((p) => p.id === 'ps4')?.iconUri ?? null, terms: ['ps4', 'playstation 4'] },
      { id: 'xbox-series-xs', label: 'Xbox', iconUri: PLATFORMS.find((p) => p.id === 'xbox-series-xs')?.iconUri ?? null, terms: ['xbox'] },
      { id: 'switch', label: 'Switch', iconUri: PLATFORMS.find((p) => p.id === 'switch')?.iconUri ?? null, terms: ['switch'] },
      { id: 'android', label: 'Android', iconUri: PLATFORMS.find((p) => p.id === 'android')?.iconUri ?? null, terms: ['android'] },
      { id: 'ios', label: 'iOS', iconUri: PLATFORMS.find((p) => p.id === 'ios')?.iconUri ?? null, terms: ['ios'] },
      { id: 'drm-free', label: 'DRM-Free', iconUri: PLATFORMS.find((p) => p.id === 'drm-free')?.iconUri ?? null, terms: ['drm-free'] },
    ];

    const nowMs = Date.now();
    const twentyFourHoursMs = 24 * 60 * 60 * 1000;
    const fortyEightHoursMs = 48 * 60 * 60 * 1000;

    filteredGiveaways.forEach((item) => {
      const normalizedType = (item.type || '').trim().toLowerCase();
      if (normalizedType.includes('beta') || normalizedType.includes('early access')) {
        betaAccess += 1;
      } else if (isDlcOrLootItem(item)) {
        dlcLoot += 1;
      } else {
        fullGames += 1;
      }

      // New within 24h
      const publishedRaw = (item as any).published_date;
      if (publishedRaw && publishedRaw !== 'N/A') {
        const parsedPub = Date.parse(String(publishedRaw).replace(' ', 'T'));
        if (!Number.isNaN(parsedPub) && nowMs - parsedPub >= 0 && nowMs - parsedPub <= twentyFourHoursMs) {
          newLast24h += 1;
        }
      }

      // Expiring soon + soonest expiring item
      if (item.end_date && item.end_date !== 'N/A') {
        const parsedEnd = Date.parse(String(item.end_date).replace(' ', 'T'));
        if (!Number.isNaN(parsedEnd) && parsedEnd > nowMs) {
          const diffMs = parsedEnd - nowMs;
          if (diffMs <= fortyEightHoursMs) {
            endingSoon += 1;
          }
          const hoursLeft = Math.max(1, Math.round(diffMs / (1000 * 60 * 60)));
          if (!soonestExpiring || hoursLeft < soonestExpiring.hoursLeft) {
            soonestExpiring = { title: item.title, hoursLeft };
          }
        }
      }

      // Worth + highest value drop
      const numeric = parseFloat(String(item.worth || '').replace(/[^0-9.]/g, ''));
      if (Number.isFinite(numeric) && numeric > 0) {
        computedWorth += numeric;
        pricedCount += 1;
        if (!topDrop || numeric > topDrop.worthNum) {
          topDrop = {
            title: item.title,
            worthNum: numeric,
            worthLabel: String(item.worth),
          };
        }
      }

      // Tally storefronts
      const rawPlatforms = String((item as any).platforms || (item as any).platform || '').toLowerCase();
      if (rawPlatforms) {
        storeMatchers.forEach((store) => {
          if (store.terms.some((term) => rawPlatforms.includes(term))) {
            storeCounts[store.id] = (storeCounts[store.id] || 0) + 1;
          }
        });
      }
    });

    const topStores = storeMatchers
      .map((s) => ({ ...s, count: storeCounts[s.id] || 0 }))
      .filter((s) => s.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const displayCount = feedPrefs.hideDlcs
      ? filteredGiveaways.length
      : prices > 0
        ? prices
        : filteredGiveaways.length;
    const displayWorth = feedPrefs.hideDlcs
      ? computedWorth
      : worth > 0
        ? worth
        : computedWorth;
    const avgWorth = pricedCount > 0 ? Math.round(computedWorth / pricedCount) : 0;

    return {
      displayCount,
      displayWorth,
      avgWorth,
      fullGames,
      dlcLoot,
      betaAccess,
      endingSoon,
      newLast24h,
      topStores,
      topDrop,
      soonestExpiring,
    };
  }, [filteredGiveaways, feedPrefs.hideDlcs, prices, worth]);
  const localTotalWorth = formatSecondary(summaryStats.displayWorth);

  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentPagedGiveaways = filteredGiveaways.slice(startIndex, endIndex);

  useEffect(() => {
    if (saveSearchTimerRef.current) clearTimeout(saveSearchTimerRef.current);
    const trimmed = searchQuery.trim();
    if (trimmed.length >= 2) {
      saveSearchTimerRef.current = setTimeout(() => {
        addRecentSearch('giveaways', trimmed).then(setRecentSearches);
      }, 1500);
    }

    return () => {
      if (saveSearchTimerRef.current) clearTimeout(saveSearchTimerRef.current);
    };
  }, [searchQuery]);

  useEffect(() => {
    let isMounted = true;

    const loadSavedLayout = async () => {
      try {
        const savedLayout = await AsyncStorage.getItem(LAYOUT_STORAGE_KEY);
        if (isMounted && savedLayout && LAYOUT_ORDER.includes(savedLayout as GiveawayCardVariant)) {
          setLayoutVariant(savedLayout as GiveawayCardVariant);
        }
      } catch (error) {
        console.error('Failed to load layout variant:', error);
      }
    };

    loadSavedLayout();
    return () => {
      isMounted = false;
    };
  }, []);

  const checkWorth = useCallback(async (signal?: AbortSignal) => {
    try {
      const worthResponse = await fetch(API_ENDPOINTS.Worth, { signal });
      if (!worthResponse.ok) throw new Error('Worth endpoint returned an invalid status');

      const worthRes = await worthResponse.json();
      setPrices(Number(worthRes?.active_giveaways_number ?? 0));
      setWorth(Number(worthRes?.worth_estimation_usd ?? 0));
    } catch (error: any) {
      if (error?.name !== 'AbortError') {
        console.error("Couldn't fetch worth estimation:", error);
      }
    }
  }, []);

  const fetchData = useCallback(
    async (platforms: string[] = [], type: string = 'all', sort: string = 'date') => {
      requestIdRef.current += 1;
      const requestId = requestIdRef.current;

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsLoading(true);
      setHasError(false);

      try {
        const url = buildGiveawaysUrl(platforms, type, sort);
        const response = await fetch(url, { signal: controller.signal });

        if (response.status === 201) {
          if (requestId !== requestIdRef.current) return;
          setGiveaways([]);
          setIsOfflineCache(false);
          return;
        }

        if (!response.ok) throw new Error('Server returned invalid status payload');

        const finalData = await response.json();
        if (requestId !== requestIdRef.current) return;

        const list = Array.isArray(finalData) ? finalData : [];
        setGiveaways(list);
        setIsOfflineCache(false);
        setCacheUpdatedAt(Date.now());

        if (platforms.length === 0 && type === 'all') {
          saveFeedCache(GIVEAWAYS_CACHE_KEY, list);
          await checkWorth(controller.signal);
        }
      } catch (error: any) {
        if (error?.name === 'AbortError') return;
        if (requestId !== requestIdRef.current) return;

        console.error('Error fetching giveaways:', error);

        const cached = await loadFeedCache<Giveaway>(GIVEAWAYS_CACHE_KEY);
        if (cached && cached.data.length > 0) {
          setGiveaways(cached.data);
          setCacheUpdatedAt(cached.updatedAt);
          setIsOfflineCache(true);
          setHasError(false);
        } else {
          setHasError(true);
        }
      } finally {
        if (requestId === requestIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [checkWorth]
  );

  useEffect(() => {
    if (!defaultsApplied) return;

    const handler = setTimeout(() => {
      setCurrentPage(1);
      fetchData(activePlatforms, selectedType, sortBy);
    }, 300);

    return () => clearTimeout(handler);
  }, [defaultsApplied, activePlatforms, selectedType, sortBy, fetchData]);

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const totalPages = Math.max(1, Math.ceil(filteredGiveaways.length / itemsPerPage));
    setCurrentPage((previousPage) => Math.min(previousPage, totalPages));
  }, [filteredGiveaways.length]);

  useEffect(() => {
    setCurrentPage(1);
  }, [normalizedSearchQuery]);

  const handlePlatformChange = (platformId: string) => {
    setCurrentPage(1);
    setActiveMultiPlatforms([]);
    setSelectedPlatform(platformId);
  };

  const handleTypeChange = (typeId: string) => {
    setCurrentPage(1);
    setSelectedType(typeId);
  };

  const handleSearchSubmit = () => {
    if (saveSearchTimerRef.current) clearTimeout(saveSearchTimerRef.current);
    const trimmed = searchQuery.trim();
    if (trimmed.length >= 2) {
      addRecentSearch('giveaways', trimmed).then(setRecentSearches);
    }
  };

  const handleNextPage = () => {
    if (endIndex >= filteredGiveaways.length) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setCurrentPage((previousPage) => previousPage + 1);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const handlePrevPage = () => {
    if (currentPage <= 1) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setCurrentPage((previousPage) => Math.max(previousPage - 1, 1));
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const handleLayoutVariantToggle = async () => {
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
      console.error('Failed to save layout variant:', error);
    }
  };

  const handleFilterBarToggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setShowFilterBar((previous) => !previous);
  };

  const handleSearchBarToggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const nextState = !showSearchBar;
    setShowSearchBar(nextState);

    if (!nextState) {
      setSearchQuery('');
    } else {
      setTimeout(() => searchInputRef.current?.focus(), 100);
    }
  };

  const now = new Date();
  const day = now.getDate();
  const monthKeys = [
    'january', 'february', 'march', 'april', 'may', 'june',
    'july', 'august', 'september', 'october', 'november', 'december',
  ];
  const monthDefaults = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const currentMonthIndex = now.getMonth();
  const shortMonth = t(
    `months.${monthKeys[currentMonthIndex]}`,
    monthDefaults[currentMonthIndex]
  ).slice(0, 3);
  const fullMonthDefaults = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const fullMonth = t(
    `months.${monthKeys[currentMonthIndex]}`,
    fullMonthDefaults[currentMonthIndex]
  );

  const isDefaultView = activePlatforms.length === 0 && selectedType === 'all' && !searchQuery;
  const hasActiveFilter = showFilterBar || selectedType !== 'all' || activePlatforms.length > 0;

  return (
    <View style={{ flex: 1, backgroundColor }}>
      <ScrollView
        ref={scrollRef}
        className="flex-1 px-4 pt-10"
        style={{ backgroundColor }}
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* --- BRAND HEADER ROW --- */}
        <View className="flex-row items-center justify-between w-full mb-4">
          <Pressable className="flex-row items-center gap-2 flex-1 pr-2 active:opacity-90">
            <View
              style={{ backgroundColor: accent.primary }}
              className="w-9 h-9 rounded-xl overflow-hidden items-center justify-center shadow-sm shrink-0"
            >
              <Image
                source={require('../../assets/images/FRAPP_ICON1.png')}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
              />
            </View>
            <ThemedText numberOfLines={1} className="text-lg font-montBlack tracking-tight flex-shrink">
              {t('giveaways.title', 'Giveaways.')}
            </ThemedText>
          </Pressable>

          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={handleSearchBarToggle}
              style={{
                backgroundColor: showSearchBar ? accent.primary : isDark ? '#27272a' : '#f4f4f5',
              }}
              className="w-9 h-9 rounded-full items-center justify-center active:opacity-70 shadow-sm shrink-0"
            >
              <SearchNormal
                size="18"
                color={showSearchBar ? '#ffffff' : isDark ? '#f4f4f5' : '#3f3f46'}
                variant="Broken"
              />
            </Pressable>

            <Pressable
              onPress={handleLayoutVariantToggle}
              style={{ backgroundColor: isDark ? '#27272a' : '#f4f4f5' }}
              className="w-9 h-9 rounded-full items-center justify-center active:opacity-70 shadow-sm shrink-0"
            >
              <LayoutGlyph variant={layoutVariant} color={accent.primary} />
            </Pressable>

            <Pressable
              onPress={handleFilterBarToggle}
              style={{
                backgroundColor: hasActiveFilter ? accent.primary : isDark ? '#27272a' : '#f4f4f5',
              }}
              className="w-9 h-9 rounded-full items-center justify-center active:opacity-70 shadow-sm shrink-0"
            >
              <Filter
                size="18"
                color={hasActiveFilter ? '#ffffff' : isDark ? '#f4f4f5' : '#3f3f46'}
                variant="Broken"
              />
            </Pressable>

            <Pressable
              onPress={toggleTheme}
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
        {layoutToast && (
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

        {/* --- SEARCH INPUT BAR + RECENT SEARCH CHIPS --- */}
        {showSearchBar && (
          <View className="w-full mb-4">
            <View
              style={{
                backgroundColor: cardBgColor,
                borderWidth: 1,
                borderColor: adaptiveBorderColor,
              }}
              className="flex-row items-center px-3.5 h-12 rounded-2xl shadow-sm"
            >
              <SearchNormal size="18" color={isDark ? '#a3a3b5' : '#71717a'} variant="Broken" />
              <TextInput
                ref={searchInputRef}
                value={searchQuery}
                onChangeText={setSearchQuery}
                onSubmitEditing={handleSearchSubmit}
                placeholder={t('giveaways.search.placeholder', 'Search active giveaways...')}
                placeholderTextColor={isDark ? '#71717a' : '#a1a1aa'}
                style={{ color: isDark ? '#ffffff' : '#1c1c1e' }}
                className="flex-1 ml-2.5 mr-1 font-mont text-sm h-full"
                returnKeyType="search"
                autoCapitalize="none"
                autoCorrect={false}
              />
              {searchQuery.length > 0 && (
                <Pressable onPress={() => setSearchQuery('')} className="p-1 active:opacity-60">
                  <CloseCircle size="18" color={isDark ? '#a3a3b5' : '#71717a'} variant="Bold" />
                </Pressable>
              )}
            </View>

            <RecentSearchChips
              items={recentSearches}
              isDark={isDark}
              onSelect={(term) => {
                setSearchQuery(term);
                addRecentSearch('giveaways', term).then(setRecentSearches);
              }}
              onRemove={(term) => removeRecentSearch('giveaways', term).then(setRecentSearches)}
              onClearAll={() => {
                clearRecentSearches('giveaways');
                setRecentSearches([]);
              }}
            />
          </View>
        )}

        {/* --- ACTIVE MULTI-PLATFORM STARTUP FILTER BADGE --- */}
        {activeMultiPlatforms.length > 1 && (
          <View
            style={{ backgroundColor: accent.tintBg, borderColor: accent.primary, borderWidth: 1 }}
            className="flex-row items-center justify-between mb-3 px-3 py-2 rounded-xl"
          >
            <ThemedText
              style={{ color: isDark ? accent.iconDark : accent.iconLight }}
              className="text-[11px] font-montBold flex-1 pr-2"
            >
              Startup Filter: {formatGiveawayDefaultLabel(activeMultiPlatforms)}
            </ThemedText>
            <Pressable onPress={() => handlePlatformChange('all')} hitSlop={8} className="active:opacity-60">
              <CloseCircle size="16" color={accent.soft} variant="Bold" />
            </Pressable>
          </View>
        )}

        {/* --- DYNAMIC FILTER BAR --- */}
        {showFilterBar && (
          <View className="w-full mb-5 space-y-2">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="-mx-4 py-1"
              style={{ height: 44 }}
              contentContainerStyle={{ alignItems: 'center', gap: 8, paddingHorizontal: 16 }}
            >
              {GIVEAWAY_TYPES.map((type) => {
                const isSelected = selectedType === type.id;
                const IconComponent = type.icon;

                return (
                  <Pressable
                    key={type.id}
                    onPress={() => handleTypeChange(type.id)}
                    style={{
                      backgroundColor: isSelected ? '#22c55e' : isDark ? '#27272a' : '#f4f4f5',
                      borderWidth: 1,
                      borderColor: isSelected ? '#22c55e' : isDark ? '#3c3c3a' : '#e4e4e7',
                      height: 34,
                    }}
                    className="px-3 rounded-full flex-row items-center gap-1.5 shadow-sm"
                  >
                    <IconComponent
                      size="13"
                      color={isSelected ? '#ffffff' : isDark ? '#a3a3b5' : '#71717a'}
                      variant="Bold"
                    />
                    <ThemedText
                      style={{ color: isSelected ? '#ffffff' : isDark ? '#a3a3b5' : '#71717a' }}
                      className={`text-xs ${isSelected ? 'font-montBlack' : 'font-montBold'}`}
                    >
                      {t(type.labelKey, type.labelDefault)}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="-mx-4 py-1"
              style={{ height: 44 }}
              contentContainerStyle={{ alignItems: 'center', gap: 8, paddingHorizontal: 16 }}
            >
              {PLATFORMS.map((platform) => {
                const isSelected =
                  activeMultiPlatforms.length > 1
                    ? activeMultiPlatforms.includes(platform.id)
                    : selectedPlatform === platform.id;

                return (
                  <Pressable
                    key={platform.id}
                    onPress={() => handlePlatformChange(platform.id)}
                    style={{
                      backgroundColor: isSelected ? accent.primary : isDark ? '#27272a' : '#f4f4f5',
                      borderWidth: 1,
                      borderColor: isSelected ? accent.primary : isDark ? '#3c3c3a' : '#e4e4e7',
                      height: 34,
                    }}
                    className="px-3.5 rounded-full flex-row items-center gap-1.5 shadow-sm"
                  >
                    {platform.iconUri ? (
                      <Image source={{ uri: platform.iconUri }} style={{ width: 14, height: 14 }} contentFit="contain" />
                    ) : (
                      <Shop
                        size="13"
                        color={isSelected ? '#ffffff' : isDark ? '#a3a3b5' : '#71717a'}
                        variant="Bold"
                      />
                    )}
                    <ThemedText
                      style={{ color: isSelected ? '#ffffff' : isDark ? '#a3a3b5' : '#71717a' }}
                      className={`text-xs ${isSelected ? 'font-montBlack' : 'font-montBold'}`}
                    >
                      {t(platform.labelKey, platform.labelDefault)}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        {isOfflineCache && !isLoading && !hasError && (
          <OfflineCacheBanner
            updatedAt={cacheUpdatedAt}
            onRetry={() => fetchData(activePlatforms, selectedType, sortBy)}
            isDark={isDark}
          />
        )}

        {/* --- COLLAPSIBLE RADAR SUMMARY + CAROUSEL (OR SKELETONS) --- */}
        {isLoading ? (
          isDefaultView && (
            <View className="w-full">
              <WorthSummarySkeleton
                isDark={isDark}
                cardBgColor={cardBgColor}
                adaptiveBorderColor={adaptiveBorderColor}
                accentTint={accent.tintBg}
                collapsed={summaryCollapsed}
              />

              <CarouselSkeleton
                isDark={isDark}
                cardBgColor={cardBgColor}
                adaptiveBorderColor={adaptiveBorderColor}
                accentPrimary={accent.primary}
                accentTint={accent.tintBg}
              />
            </View>
          )
        ) : (
          !hasError &&
          filteredGiveaways.length > 0 &&
          isDefaultView && (
            <>
            {(() => {
                const totalLoaded = Math.max(1, filteredGiveaways.length);
                const fullGamesPct = Math.round((summaryStats.fullGames / totalLoaded) * 100);
                const dlcPct = Math.round((summaryStats.dlcLoot / totalLoaded) * 100);
                const betaPct = Math.max(0, 100 - fullGamesPct - dlcPct);
                const subCardBg = isDark
                  ? amoledEnabled
                    ? '#18181d'
                    : '#22222a'
                  : '#ffffff';
                const hairlineColor = isDark
                  ? 'rgba(255, 255, 255, 0.08)'
                  : 'rgba(0, 0, 0, 0.07)';

                return (
                  <View
                    style={{
                      backgroundColor: cardBgColor,
                      borderWidth: 1,
                      borderColor: adaptiveBorderColor,
                    }}
                    className="rounded-3xl p-3.5 mb-4"
                  >
                    {/* ROW 1: Date (Left) + Savings & Giveaway Count + Expand Chevron (Right) */}
                    <Pressable
                      onPress={handleToggleSummary}
                      hitSlop={6}
                      className="flex-row items-center justify-between gap-2 active:opacity-75"
                    >
                      <View className="flex-row items-center gap-2 shrink-0">
                        <View className="w-2 h-2 rounded-full bg-emerald-500" />
                        <ThemedText className="text-xs font-montBlack tracking-tight">
                          {shortMonth} {day}
                        </ThemedText>
                      </View>

                      <View className="flex-row items-center gap-2 shrink" style={{ minWidth: 0 }}>
                        <View className="flex-row items-baseline gap-1.5 shrink" style={{ minWidth: 0 }}>
                          <ThemedText
                            style={{ color: '#e3e6e4' }}
                            numberOfLines={1}
                            className="text-base font-montBlack tracking-tight"
                          >
                            Save : 
                          </ThemedText>
                          <ThemedText
                            style={{ color: '#22c55e' }}
                            numberOfLines={1}
                            className="text-base font-montBlack tracking-tight"
                          >
                            ${Math.round(summaryStats.displayWorth).toLocaleString()}
                          </ThemedText>
                          <ThemedText className="text-[11px] font-montBold opacity-40">
                            ·
                          </ThemedText>
                          <ThemedText
                            numberOfLines={1}
                            className="text-xs font-montBold opacity-80"
                          >
                            {summaryStats.displayCount}{' '}
                            {summaryStats.displayCount === 1 ? 'drop' : 'drops'}
                          </ThemedText>
                        </View>

                        <View
                          style={{
                            backgroundColor: isDark
                              ? 'rgba(255,255,255,0.08)'
                              : 'rgba(0,0,0,0.06)',
                          }}
                          className="w-6 h-6 rounded-full items-center justify-center shrink-0"
                        >
                          <View
                            style={{
                              transform: [{ rotate: summaryCollapsed ? '90deg' : '-90deg' }],
                            }}
                          >
                            <ArrowRight2
                              size="12"
                              color={isDark ? '#e4e4e7' : '#3f3f46'}
                              variant="Linear"
                            />
                          </View>
                        </View>
                      </View>
                    </Pressable>

                    {/* ROW 2: Horizontal Store Badges with Counts */}
                    {summaryStats.topStores.length > 0 && (
                      <ScrollView
                        horizontal
                        nestedScrollEnabled
                        showsHorizontalScrollIndicator={false}
                        className="mt-3"
                        contentContainerStyle={{ gap: 7, paddingRight: 4 }}
                      >
                        {summaryStats.topStores.map((store) => (
                          <Pressable
                            key={store.id}
                            onPress={() => handlePlatformChange(store.id)}
                            style={{
                              backgroundColor: subCardBg,
                              borderColor: adaptiveBorderColor,
                              borderWidth: 1,
                            }}
                            className="px-2.5 py-1.5 rounded-full flex-row items-center gap-1.5 active:opacity-70"
                          >
                            {store.iconUri ? (
                              <Image
                                source={{ uri: store.iconUri }}
                                style={{ width: 13, height: 13 }}
                                contentFit="contain"
                              />
                            ) : (
                              <Shop size="12" color={accent.primary} variant="Bold" />
                            )}
                            <ThemedText className="text-[11px] font-montBold">
                              {store.label}
                            </ThemedText>
                            <View
                              style={{ backgroundColor: accent.tintBg }}
                              className="px-1.5 py-0.5 rounded-full"
                            >
                              <ThemedText
                                style={{ color: isDark ? accent.iconDark : accent.iconLight }}
                                className="text-[10px] font-montBlack"
                              >
                                {store.count}
                              </ThemedText>
                            </View>
                          </Pressable>
                        ))}
                      </ScrollView>
                    )}

                    {/* EXPANDED DRAWER: Currency, Activity, Breakdown & Highest Value */}
                    {!summaryCollapsed && (
                      <View
                        style={{ borderTopWidth: 1, borderColor: hairlineColor }}
                        className="mt-3 pt-3 gap-2.5"
                      >
                        {/* 2-Column Info Grid */}
                        <View className="flex-row gap-2">
                          <View
                            style={{
                              backgroundColor: subCardBg,
                              borderColor: adaptiveBorderColor,
                              borderWidth: 1,
                              minWidth: 0,
                            }}
                            className="flex-1 rounded-2xl px-3 py-2.5"
                          >
                            <ThemedText
                              numberOfLines={1}
                              className="text-[9px] font-montBold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
                            >
                              {localTotalWorth ? 'Local Value' : 'Avg. Per Drop'}
                            </ThemedText>
                            <ThemedText
                              numberOfLines={1}
                              adjustsFontSizeToFit
                              minimumFontScale={0.8}
                              className="text-sm font-montBlack mt-0.5"
                            >
                              {localTotalWorth ||
                                (summaryStats.avgWorth > 0 ? `~$${summaryStats.avgWorth}` : 'Free')}
                            </ThemedText>
                            <ThemedText
                              numberOfLines={1}
                              className="text-[10px] font-mont text-zinc-500 dark:text-zinc-400 mt-0.5"
                            >
                              {localTotalWorth && summaryStats.avgWorth > 0
                                ? `~$${summaryStats.avgWorth} avg / drop`
                                : `${summaryStats.fullGames} full games`}
                            </ThemedText>
                          </View>

                          <View
                            style={{
                              backgroundColor: subCardBg,
                              borderColor:
                                summaryStats.endingSoon > 0
                                  ? 'rgba(244, 63, 94, 0.28)'
                                  : adaptiveBorderColor,
                              borderWidth: 1,
                              minWidth: 0,
                            }}
                            className="flex-1 rounded-2xl px-3 py-2.5"
                          >
                            <ThemedText
                              numberOfLines={1}
                              className="text-[9px] font-montBold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
                            >
                              Activity
                            </ThemedText>
                            <ThemedText
                              numberOfLines={1}
                              style={{
                                color: summaryStats.endingSoon > 0 ? urgencyColor : undefined,
                              }}
                              className="text-sm font-montBlack mt-0.5"
                            >
                              {summaryStats.endingSoon > 0
                                ? `${summaryStats.endingSoon} ending <48h`
                                : `${summaryStats.fullGames} full games`}
                            </ThemedText>
                            <ThemedText
                              numberOfLines={1}
                              className="text-[10px] font-mont text-zinc-500 dark:text-zinc-400 mt-0.5"
                            >
                              {summaryStats.newLast24h > 0
                                ? `+${summaryStats.newLast24h} added today`
                                : `${shortMonth} ${day}, ${now.getFullYear()}`}
                            </ThemedText>
                          </View>
                        </View>

                        {/* Content Mix Bar + Tappable Type Filters */}
                        <View
                          style={{
                            backgroundColor: subCardBg,
                            borderColor: adaptiveBorderColor,
                            borderWidth: 1,
                          }}
                          className="rounded-2xl px-3 py-2.5"
                        >
                          <View
                            style={{
                              backgroundColor: isDark
                                ? 'rgba(255,255,255,0.08)'
                                : 'rgba(0,0,0,0.08)',
                            }}
                            className="w-full h-1.5 rounded-full overflow-hidden flex-row"
                          >
                            {fullGamesPct > 0 && (
                              <View
                                style={{ width: `${fullGamesPct}%`, backgroundColor: accent.primary }}
                                className="h-full"
                              />
                            )}
                            {!feedPrefs.hideDlcs && dlcPct > 0 && (
                              <View
                                style={{ width: `${dlcPct}%`, backgroundColor: '#22c55e' }}
                                className="h-full"
                              />
                            )}
                            {betaPct > 0 && (
                              <View
                                style={{ width: `${betaPct}%`, backgroundColor: '#f59e0b' }}
                                className="h-full"
                              />
                            )}
                          </View>

                          <View className="flex-row items-center flex-wrap gap-x-3.5 gap-y-1 mt-2">
                            <Pressable
                              onPress={() => handleTypeChange('game')}
                              hitSlop={6}
                              className="flex-row items-center gap-1.5 active:opacity-65"
                            >
                              <View style={{ backgroundColor: accent.primary }} className="w-2 h-2 rounded-full" />
                              <ThemedText className="text-[10px] font-montBold">
                                {summaryStats.fullGames} Games
                              </ThemedText>
                            </Pressable>

                            {!feedPrefs.hideDlcs && summaryStats.dlcLoot > 0 && (
                              <Pressable
                                onPress={() => handleTypeChange('loot')}
                                hitSlop={6}
                                className="flex-row items-center gap-1.5 active:opacity-65"
                              >
                                <View style={{ backgroundColor: '#22c55e' }} className="w-2 h-2 rounded-full" />
                                <ThemedText className="text-[10px] font-montBold opacity-80">
                                  {summaryStats.dlcLoot} DLC &amp; Loot
                                </ThemedText>
                              </Pressable>
                            )}

                            {summaryStats.betaAccess > 0 && (
                              <Pressable
                                onPress={() => handleTypeChange('beta')}
                                hitSlop={6}
                                className="flex-row items-center gap-1.5 active:opacity-65"
                              >
                                <View style={{ backgroundColor: '#f59e0b' }} className="w-2 h-2 rounded-full" />
                                <ThemedText className="text-[10px] font-montBold opacity-80">
                                  {summaryStats.betaAccess} Beta
                                </ThemedText>
                              </Pressable>
                            )}
                          </View>
                        </View>

                        {/* Highest Value Spotlight Card */}
                        {summaryStats.topDrop && (
                          <View
                            style={{
                              backgroundColor: subCardBg,
                              borderColor: adaptiveBorderColor,
                              borderWidth: 1,
                            }}
                            className="rounded-2xl px-3 py-2.5 flex-row items-center justify-between gap-3"
                          >
                            <View className="flex-1" style={{ minWidth: 0 }}>
                              <ThemedText className="text-[9px] font-montBold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                                Highest Value
                              </ThemedText>
                              <ThemedText
                                numberOfLines={1}
                                className="text-xs font-montBlack tracking-tight mt-0.5"
                              >
                                {summaryStats.topDrop.title}
                              </ThemedText>
                            </View>

                            <View className="bg-emerald-500/15 px-2.5 py-1 rounded-full shrink-0">
                              <ThemedText className="text-[11px] font-montBlack text-emerald-500">
                                {summaryStats.topDrop.worthLabel}
                              </ThemedText>
                            </View>
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                );
              })()}

              <HighestWorthCarousel />
            </>
          )
        )}

        {/* --- PRIMARY CONTENT AREA --- */}
        {hasError ? (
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
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: isDark ? 0.3 : 0.08,
                  shadowRadius: 12,
                },
                android: { elevation: 4 },
              }),
            ]}
            className="rounded-3xl p-6 items-center justify-center my-6"
          >
            <View style={{ backgroundColor: accent.tintBg }} className="w-16 h-16 rounded-2xl items-center justify-center mb-4">
              <WifiSquare size="36" color={accent.primary} variant="Broken" />
            </View>
            <ThemedText className="font-montBlack text-lg text-center mb-2 tracking-tight">
              {t('giveaways.error.title', 'Connection Disrupted')}
            </ThemedText>
            <ThemedText className="font-mont text-zinc-500 dark:text-zinc-400 text-sm text-center leading-relaxed mb-6 px-4">
              {t(
                'giveaways.error.description',
                'We are unable to sync up with upstream lookup pipelines right now. Check your internet access and try again.'
              )}
            </ThemedText>
            <Button
              type="primary"
              loading={isLoading}
              onPress={() => fetchData(activePlatforms, selectedType, sortBy)}
              className="w-full"
              text={t('giveaways.error.retryButton', 'Retry Connection')}
            />
          </View>
        ) : isLoading ? (
          <CardListSkeleton
            variant={layoutVariant}
            cardBgColor={cardBgColor}
            adaptiveBorderColor={adaptiveBorderColor}
            accentTint={accent.tintBg}
            isDark={isDark}
          />
        ) : filteredGiveaways.length === 0 ? (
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
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: isDark ? 0.3 : 0.08,
                  shadowRadius: 12,
                },
                android: { elevation: 4 },
              }),
            ]}
            className="rounded-3xl p-6 items-center justify-center my-6"
          >
            <View style={{ backgroundColor: accent.tintBg }} className="w-16 h-16 rounded-2xl items-center justify-center mb-4">
              <Element3 size="36" color={accent.primary} variant="Broken" />
            </View>
            <ThemedText className="font-montBlack text-lg text-center mb-2 tracking-tight">
              {t('giveaways.empty.title', 'No Giveaways Found')}
            </ThemedText>
            <ThemedText className="font-mont text-zinc-500 dark:text-zinc-400 text-sm text-center leading-relaxed mb-6 px-4">
              {t(
                'giveaways.empty.description',
                searchQuery
                  ? `No giveaways matching "${searchQuery}" were found.`
                  : 'There are no active giveaways available under this filter combination right now.'
              )}
            </ThemedText>
            <Button
              type="primary"
              onPress={() => {
                setSearchQuery('');
                setSelectedType('all');
                handlePlatformChange('all');
              }}
              className="w-full"
              text={t('giveaways.empty.viewAllButton', 'Reset Filters')}
            />
          </View>
        ) : (
          <View className="w-full">
            {currentPagedGiveaways.map((giveaway) => (
              <GiveawayItem key={giveaway.id} giveaway={giveaway} variant={layoutVariant} />
            ))}
          </View>
        )}

        {/* --- PAGINATION FOOTER --- */}
        {!isLoading && !hasError && filteredGiveaways.length > itemsPerPage && (
          <View className="mt-4 w-full mb-24">
            {currentPage === 1 ? (
              endIndex < filteredGiveaways.length && (
                <PaginationButton
                  text={t('giveaways.pagination.next', 'Next Page')}
                  onPress={handleNextPage}
                  isDark={isDark}
                />
              )
            ) : (
              <View className="flex-row items-center gap-3 w-full">
                <View className="flex-1">
                  <PaginationButton
                    text={t('giveaways.pagination.previous', 'Previous')}
                    onPress={handlePrevPage}
                    isDark={isDark}
                  />
                </View>
                {endIndex < filteredGiveaways.length && (
                  <View className="flex-1">
                    <PaginationButton
                      text={t('giveaways.pagination.next', 'Next Page')}
                      onPress={handleNextPage}
                      isDark={isDark}
                    />
                  </View>
                )}
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}