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
import { useCurrency } from '@/hooks/useCurrency';
import { Image } from 'expo-image';
import Moon from 'iconsax-react-nativejs/dist/cjs/Moon';
import Sun1 from 'iconsax-react-nativejs/dist/cjs/Sun1';
import WifiSquare from 'iconsax-react-nativejs/dist/cjs/WifiSquare';
import Element3 from 'iconsax-react-nativejs/dist/cjs/Element3';
import Filter from 'iconsax-react-nativejs/dist/cjs/Filter';
import CloseCircle from 'iconsax-react-nativejs/dist/cjs/CloseCircle';
import SearchNormal from 'iconsax-react-nativejs/dist/cjs/SearchNormal';
import Shop from 'iconsax-react-nativejs/dist/cjs/Shop';
import Flash from 'iconsax-react-nativejs/dist/cjs/Flash';
import ArrowRight2 from 'iconsax-react-nativejs/dist/cjs/ArrowRight2';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTranslation } from 'react-i18next';
import i18nInstanceSource from '@/components/i18n';

import DealItem, { DealCardVariant } from '@/components/custom/DealItem';
import BestDealsCarousel from '@/components/custom/BestDealsCarousel';
import Button from '@/components/custom/Button';
import OfflineCacheBanner from '@/components/custom/OfflineCacheBanner';
import RecentSearchChips from '@/components/custom/RecentSearchChips';
import { ThemedText } from '@/components/ThemedText';

import { useThemeColor } from '@/hooks/useThemeColor';
import { useCustomTheme } from '@/context/ThemeContext';
import { useFeedPrefs } from '@/hooks/useFeedPrefs';
import { loadFeedCache, saveFeedCache } from '@/lib/feedCache';
import {
  loadRecentSearches,
  addRecentSearch,
  removeRecentSearch,
  clearRecentSearches,
} from '@/lib/recentSearches';
import { FreeGiveaway } from '@/types';

const LAYOUT_STORAGE_KEY = '@deals_layout_variant';
const DEALS_CACHE_KEY = '@frapp_cache_deals';
const STEAM_ICON_URI = 'https://www.cheapshark.com/img/stores/icons/0.png';
const DEALS_SUMMARY_COLLAPSED_KEY = '@frapp_deals_summary_collapsed';

const LAYOUT_ORDER: DealCardVariant[] = ['poster', 'normal', 'compact', 'minimal'];
const LAYOUT_LABELS: Record<DealCardVariant, string> = {
  poster: 'Poster',
  normal: 'Normal',
  compact: 'Compact',
  minimal: 'Minimal',
};

const PLATFORMS = [
  { id: 'all', key: 'deals.stores.all', label: 'All Stores', iconUri: null },
  { id: '1', key: 'deals.stores.steam', label: 'Steam', iconUri: 'https://www.cheapshark.com/img/stores/icons/0.png' },
  { id: '2', key: 'deals.stores.gamersgate', label: 'GamersGate', iconUri: 'https://www.cheapshark.com/img/stores/icons/1.png' },
  { id: '3', key: 'deals.stores.gmg', label: 'GreenManGaming', iconUri: 'https://www.cheapshark.com/img/stores/icons/2.png' },
  { id: '7', key: 'deals.stores.gog', label: 'GOG', iconUri: 'https://www.cheapshark.com/img/stores/icons/6.png' },
  { id: '8', key: 'deals.stores.humble', label: 'Humble Store', iconUri: 'https://www.cheapshark.com/img/stores/icons/7.png' },
  { id: '11', key: 'deals.stores.macgamestore', label: 'MacGamestore', iconUri: 'https://www.cheapshark.com/img/stores/icons/10.png' },
  { id: '13', key: 'deals.stores.ubisoft', label: 'Ubisoft Store', iconUri: 'https://www.cheapshark.com/img/stores/icons/12.png' },
  { id: '15', key: 'deals.stores.fanatical', label: 'Fanatical', iconUri: 'https://www.cheapshark.com/img/stores/icons/14.png' },
  { id: '21', key: 'deals.stores.wingamestore', label: 'WinGameStore', iconUri: 'https://www.cheapshark.com/img/stores/icons/20.png' },
  { id: '23', key: 'deals.stores.gamebillet', label: 'GameBillet', iconUri: 'https://www.cheapshark.com/img/stores/icons/22.png' },
  { id: '24', key: 'deals.stores.voidu', label: 'Voidu', iconUri: 'https://www.cheapshark.com/img/stores/icons/23.png' },
  { id: '25', key: 'deals.stores.epic', label: 'Epic Games Store', iconUri: 'https://www.cheapshark.com/img/stores/icons/24.png' },
  { id: '27', key: 'deals.stores.gamesplanet', label: 'Gamesplanet', iconUri: 'https://www.cheapshark.com/img/stores/icons/26.png' },
  { id: '28', key: 'deals.stores.gamesload', label: 'Gamesload', iconUri: 'https://www.cheapshark.com/img/stores/icons/27.png' },
  { id: '29', key: 'deals.stores.2game', label: '2Game', iconUri: 'https://www.cheapshark.com/img/stores/icons/28.png' },
  { id: '30', key: 'deals.stores.indiegala', label: 'IndieGala', iconUri: 'https://www.cheapshark.com/img/stores/icons/29.png' },
  { id: '31', key: 'deals.stores.blizzard', label: 'Blizzard Shop', iconUri: 'https://www.cheapshark.com/img/stores/icons/30.png' },
  { id: '32', key: 'deals.stores.allyouplay', label: 'AllYouPlay', iconUri: 'https://www.cheapshark.com/img/stores/icons/31.png' },
  { id: '33', key: 'deals.stores.dlgamer', label: 'DLGamer', iconUri: 'https://www.cheapshark.com/img/stores/icons/32.png' },
  { id: '34', key: 'deals.stores.noctre', label: 'Noctre', iconUri: 'https://www.cheapshark.com/img/stores/icons/33.png' },
  { id: '35', key: 'deals.stores.dreamgame', label: 'DreamGame', iconUri: 'https://www.cheapshark.com/img/stores/icons/34.png' },
];

function LayoutGlyph({ variant, color }: { variant: DealCardVariant; color: string }) {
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
      <ThemedText
        style={{ color: dynamicTextColor }}
        className="font-montBold text-sm uppercase tracking-wider"
      >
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
  const cardWidth = Math.max(220, windowWidth - 32 - 18);

  const shimmerBg = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';

  return (
    <View className="mb-6 -mx-4 opacity-80 overflow-hidden">
      <View className="flex-row pl-4">
        <View
          style={{
            width: cardWidth,
            height: 208,
            marginRight: 12,
            borderWidth: 1,
            borderColor: adaptiveBorderColor,
            backgroundColor: cardBgColor,
          }}
          className="rounded-3xl overflow-hidden shrink-0 justify-between p-3.5"
        >
          <View className="flex-row justify-between items-center w-full">
            <View className="w-24 h-6 rounded-full" style={{ backgroundColor: accentTint }} />
            <View className="w-20 h-6 rounded-full" style={{ backgroundColor: shimmerBg }} />
          </View>

          <View>
            <View className="w-3/4 h-4 rounded-md mb-2" style={{ backgroundColor: shimmerBg }} />
            <View className="flex-row items-center justify-between">
              <View className="w-20 h-4 rounded" style={{ backgroundColor: 'rgba(34, 197, 94, 0.2)' }} />
              <View className="w-20 h-8 rounded-full" style={{ backgroundColor: accentTint }} />
            </View>
          </View>
        </View>

        <View
          style={{
            width: 40,
            height: 208,
            borderWidth: 1,
            borderColor: adaptiveBorderColor,
            backgroundColor: cardBgColor,
          }}
          className="rounded-3xl overflow-hidden shrink-0 opacity-60"
        />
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
  variant: DealCardVariant;
}) {
  const shimmerBg = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';
  const borderLine = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.04)';
  const buttonBg = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';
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
                <View className="w-16 h-6 rounded-full" style={{ backgroundColor: accentTint }} />
              </View>

              <View>
                <View className="w-24 h-3 rounded mb-2" style={{ backgroundColor: shimmerBg }} />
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
                    <View className="w-9 h-9 rounded-full" style={{ backgroundColor: buttonBg }} />
                    <View className="w-9 h-9 rounded-full" style={{ backgroundColor: buttonBg }} />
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
                    <View className="w-6 h-6 rounded-lg" style={{ backgroundColor: buttonBg }} />
                    <View className="w-6 h-6 rounded-lg" style={{ backgroundColor: buttonBg }} />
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
                  <View className="flex-col justify-between items-start h-full">
                    <View className="w-24 h-5 rounded-md" style={{ backgroundColor: accentTint }} />
                    <View className="w-20 h-6 rounded-lg" style={{ backgroundColor: buttonBg }} />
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
                    <View className="w-24 h-4 rounded-md" style={{ backgroundColor: shimmerBg }} />

                    <View className="flex-row items-center gap-2">
                      <View className="w-7 h-7 rounded-lg" style={{ backgroundColor: buttonBg }} />
                      <View className="w-7 h-7 rounded-lg" style={{ backgroundColor: buttonBg }} />
                      <View className="w-7 h-7 rounded-lg" style={{ backgroundColor: buttonBg }} />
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

                <View className="flex-1 justify-between h-[84px] py-0.5">
                  <View>
                    <View className="w-5/6 h-4 rounded mb-2" style={{ backgroundColor: shimmerBg }} />
                    <View className="w-2/5 h-3 rounded-md" style={{ backgroundColor: shimmerBg }} />
                  </View>

                  <View className="flex-row items-center justify-between mt-auto">
                    <View className="w-16 h-3 rounded" style={{ backgroundColor: shimmerBg }} />

                    <View className="flex-row items-center gap-2">
                      <View className="w-7 h-7 rounded-lg" style={{ backgroundColor: buttonBg }} />
                      <View className="w-7 h-7 rounded-lg" style={{ backgroundColor: buttonBg }} />
                      <View className="w-7 h-7 rounded-lg" style={{ backgroundColor: buttonBg }} />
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

export default function FreeScreen() {
  const scrollRef = useRef<ScrollView>(null);
  const searchInputRef = useRef<TextInput>(null);
  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const saveSearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const layoutToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAppliedDefaultStoreRef = useRef<string | null>(null);

  const { t } = useTranslation(undefined, { i18n: i18nInstanceSource });
  const { prefs: feedPrefs, loaded: prefsLoaded } = useFeedPrefs();
  const { formatSecondary } = useCurrency();
  const [summaryCollapsed, setSummaryCollapsed] = useState(true);

  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [isOfflineCache, setIsOfflineCache] = useState(false);
  const [cacheUpdatedAt, setCacheUpdatedAt] = useState<number | null>(null);
  const [giveaways, setGiveaways] = useState<FreeGiveaway[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [layoutVariant, setLayoutVariant] = useState<DealCardVariant>('poster');
  const [layoutToast, setLayoutToast] = useState<string | null>(null);

  const [showFilterBar, setShowFilterBar] = useState(false);
  const [selectedPlatform, setSelectedPlatform] = useState<string>('all');
  const [defaultsApplied, setDefaultsApplied] = useState(false);
  const [isAAA, setIsAAA] = useState(false);
  const [steamworksOnly, setSteamworksOnly] = useState(false);

  const [showSearchBar, setShowSearchBar] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  const itemsPerPage = 10;

  const backgroundColor = useThemeColor({}, 'background');
  const { themeMode, toggleTheme, amoledEnabled, accent } = useCustomTheme();

  const isDark = themeMode === 'dark';
  const cardBgColor = isDark ? (amoledEnabled ? '#111114' : '#2c2c35') : '#f1f2f6';
  const adaptiveBorderColor = isDark ? 'rgba(255, 255, 255, 0.08)' : '#e4e4e7';

  // Sync startup default Deals store (also reacts live if edited in Settings)
  useEffect(() => {
    if (!prefsLoaded) return;

    const defaultStore = feedPrefs.defaultDealsStore || 'all';
    if (lastAppliedDefaultStoreRef.current !== defaultStore) {
      lastAppliedDefaultStoreRef.current = defaultStore;
      setSelectedPlatform(defaultStore);
    }

    setDefaultsApplied(true);
  }, [prefsLoaded, feedPrefs.defaultDealsStore]);

  // Load saved layout, summary state & recent searches on mount
  useEffect(() => {
    const loadSavedPrefs = async () => {
      try {
        const [savedLayout, recent, savedCollapsed] = await Promise.all([
          AsyncStorage.getItem(LAYOUT_STORAGE_KEY),
          loadRecentSearches('deals'),
          AsyncStorage.getItem(DEALS_SUMMARY_COLLAPSED_KEY),
        ]);
        if (savedLayout && LAYOUT_ORDER.includes(savedLayout as DealCardVariant)) {
          setLayoutVariant(savedLayout as DealCardVariant);
        }
        if (savedCollapsed !== null) {
          setSummaryCollapsed(savedCollapsed === 'true');
        }
        setRecentSearches(recent);
      } catch (error) {
        console.error('Failed to load deals preferences:', error);
      }
    };

    loadSavedPrefs();

    return () => {
      if (saveSearchTimerRef.current) clearTimeout(saveSearchTimerRef.current);
      if (layoutToastTimerRef.current) clearTimeout(layoutToastTimerRef.current);
      requestIdRef.current += 1;
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleToggleSummary = useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSummaryCollapsed((prev) => {
      const next = !prev;
      AsyncStorage.setItem(DEALS_SUMMARY_COLLAPSED_KEY, String(next)).catch(() => {});
      return next;
    });
  }, []);

  const summaryStats = useMemo(() => {
    let maxDiscount = 0;
    let totalDiscount = 0;
    let discountCount = 0;
    let megaDeals = 0; // 75%+
    let solidDeals = 0; // 50-74%
    let standardDeals = 0; // <50%
    let totalSavedUsd = 0;

    let bestDeal: { title: string; discount: number; salePrice: string } | null = null;
    const storeCounts: Record<string, number> = {};

    giveaways.forEach((deal) => {
      const pct = Math.round(parseFloat(deal.savings || '0'));
      const normal = parseFloat(deal.normalPrice || '0');
      const sale = parseFloat(deal.salePrice || '0');

      if (Number.isFinite(normal) && Number.isFinite(sale) && normal > sale) {
        totalSavedUsd += normal - sale;
      }

      if (Number.isFinite(pct) && pct > 0) {
        if (pct > maxDiscount) maxDiscount = pct;
        totalDiscount += pct;
        discountCount += 1;

        if (pct >= 75) megaDeals += 1;
        else if (pct >= 50) solidDeals += 1;
        else standardDeals += 1;

        if (!bestDeal || pct > bestDeal.discount) {
          bestDeal = {
            title: deal.title,
            discount: pct,
            salePrice: sale === 0 ? 'FREE' : `$${sale.toFixed(2)}`,
          };
        }
      } else {
        standardDeals += 1;
      }

      const sid = String(deal.storeID || deal.platform || '');
      if (sid) {
        storeCounts[sid] = (storeCounts[sid] || 0) + 1;
      }
    });

    const topStores = PLATFORMS.filter((p) => p.id !== 'all')
      .map((p) => ({
        id: p.id,
        label: p.label.replace(' Games Store', '').replace(' Store', ''),
        iconUri: p.iconUri,
        count: storeCounts[p.id] || 0,
      }))
      .filter((s) => s.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const avgDiscount = discountCount > 0 ? Math.round(totalDiscount / discountCount) : 0;

    return {
      totalDeals: giveaways.length,
      maxDiscount,
      avgDiscount,
      megaDeals,
      solidDeals,
      standardDeals,
      totalSavedUsd,
      topStores,
      bestDeal,
    };
  }, [giveaways]);

  const localTotalSaved = formatSecondary(summaryStats.totalSavedUsd);

  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentPagedGiveaways = useMemo(() => {
    return giveaways.slice(startIndex, endIndex);
  }, [giveaways, startIndex, endIndex]);

  const fetchData = useCallback(
    async (
      storeId: string = 'all',
      query: string = '',
      aaaOnly: boolean = false,
      steamOnly: boolean = false
    ) => {
      requestIdRef.current += 1;
      const requestId = requestIdRef.current;

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsLoading(true);
      setHasError(false);

      try {
        let url = `https://www.cheapshark.com/api/1.0/deals?upperPrice=100&pageSize=50`;
        if (storeId !== 'all') {
          url += `&storeID=${storeId}`;
        }
        if (query.trim()) {
          url += `&title=${encodeURIComponent(query.trim())}`;
        }
        if (aaaOnly) {
          url += `&AAA=1`;
        }
        if (steamOnly) {
          url += `&steamworks=1`;
        }

        const response = await fetch(url, {
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
            'User-Agent': 'FrappApp/1.1 (React Native)',
          },
        });
        if (!response.ok) throw new Error('Server payload error');

        const rawDeals = await response.json();
        if (requestId !== requestIdRef.current) return;

        const normalizedData: FreeGiveaway[] = (Array.isArray(rawDeals) ? rawDeals : []).map(
          (deal: any, index: number) => {
            const percentSavings = deal.savings ? Math.round(parseFloat(deal.savings)) : 0;
            const currentSalePrice = parseFloat(deal.salePrice || '0');
            const guaranteedUniqueId = deal.dealID ? deal.dealID : `deal-${index}-${deal.gameID}`;

            return {
              id: guaranteedUniqueId as any,
              title: deal.title || 'Unknown Title',
              thumbnail: deal.thumb || '',
              image: deal.thumb || '',
              description:
                percentSavings > 0
                  ? t('deals.save_description', {
                      defaultValue: 'Save {{savings}}% off! Now ${{sale}} down from ${{normal}}.',
                      savings: percentSavings,
                      sale: deal.salePrice,
                      normal: deal.normalPrice,
                    })
                  : t('deals.available_description', {
                      defaultValue: 'Available now for ${{sale}}.',
                      sale: deal.salePrice,
                    }),
              short_description: t('deals.short_description', {
                defaultValue: 'Score this offer on Store #{{store}}. Deal Rating: {{rating}}/10',
                store: deal.storeID,
                rating: deal.dealRating || 'N/A',
              }),
              open_giveaway_url: `https://www.cheapshark.com/redirect?dealID=${deal.dealID}`,
              open_giveaway: `https://www.cheapshark.com/redirect?dealID=${deal.dealID}`,
              game_url: `https://www.cheapshark.com/redirect?dealID=${deal.dealID}`,
              worth:
                currentSalePrice === 0
                  ? t('deals.free_uppercase', 'FREE')
                  : `$${deal.salePrice}`,
              end_date: t('deals.limited_time', 'Limited Time Offer'),
              platform: deal.storeID || storeId,
              genre: t('deals.genre', 'Video Game Deal'),
              publisher: t('deals.publisher', 'Retail Distribution'),
              release_date:
                deal.releaseDate && deal.releaseDate > 0
                  ? new Date(deal.releaseDate * 1000).toISOString()
                  : '',
              margin: '0',
              dealID: deal.dealID,
              storeID: deal.storeID,
              salePrice: deal.salePrice,
              normalPrice: deal.normalPrice,
              savings: percentSavings.toString(),
              steamRatingPercent:
                deal.steamRatingPercent && deal.steamRatingPercent !== '0'
                  ? String(deal.steamRatingPercent)
                  : undefined,
              metacriticScore:
                deal.metacriticScore && deal.metacriticScore !== '0'
                  ? String(deal.metacriticScore)
                  : undefined,
            } as FreeGiveaway;
          }
        );

        setGiveaways(normalizedData);
        setIsOfflineCache(false);
        setCacheUpdatedAt(Date.now());

        if (storeId === 'all' && !query.trim() && !aaaOnly && !steamOnly) {
          saveFeedCache(DEALS_CACHE_KEY, normalizedData);
        }
      } catch (error: any) {
        if (error?.name === 'AbortError') return;
        if (requestId !== requestIdRef.current) return;

        console.error('CheapShark network error:', error);

        const cached = await loadFeedCache<FreeGiveaway>(DEALS_CACHE_KEY);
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
    [t]
  );

  // Debounced search / platform / AAA / Steamworks update trigger
  useEffect(() => {
    if (!defaultsApplied) return;

    const handler = setTimeout(() => {
      setCurrentPage(1);
      fetchData(selectedPlatform, searchQuery, isAAA, steamworksOnly);
    }, 400);

    if (saveSearchTimerRef.current) clearTimeout(saveSearchTimerRef.current);
    const trimmed = searchQuery.trim();
    if (trimmed.length >= 2) {
      saveSearchTimerRef.current = setTimeout(() => {
        addRecentSearch('deals', trimmed).then(setRecentSearches);
      }, 1500);
    }

    return () => {
      clearTimeout(handler);
      if (saveSearchTimerRef.current) clearTimeout(saveSearchTimerRef.current);
    };
  }, [defaultsApplied, selectedPlatform, searchQuery, isAAA, steamworksOnly, fetchData]);

  const safeScrollToTop = () => {
    setTimeout(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }, 40);
  };

  const handlePlatformChange = (platformId: string) => {
    setCurrentPage(1);
    setSelectedPlatform(platformId);
  };

  const handleSearchSubmit = () => {
    if (saveSearchTimerRef.current) clearTimeout(saveSearchTimerRef.current);
    const trimmed = searchQuery.trim();
    if (trimmed.length >= 2) {
      addRecentSearch('deals', trimmed).then(setRecentSearches);
    }
  };

  const handleNextPage = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setCurrentPage((prev) => prev + 1);
    safeScrollToTop();
  };

  const handleHoldPrevPage = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setCurrentPage((prev) => Math.max(prev - 1, 1));
    safeScrollToTop();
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
      console.error('Failed to save deals layout variant:', error);
    }
  };

  const handleFilterBarToggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setShowFilterBar((prev) => !prev);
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

  const handleClearSearch = () => {
    setSearchQuery('');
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

  const hasNextPage = endIndex < giveaways.length;
  const isDefaultView = selectedPlatform === 'all' && !searchQuery && !isAAA && !steamworksOnly;
  const hasActiveFilter = showFilterBar || isAAA || steamworksOnly || selectedPlatform !== 'all';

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
              {t('deals.title', 'Game Deals.')}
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
                placeholder={t('deals.search.placeholder', 'Find out if your favorite game is on sale...')}
                placeholderTextColor={isDark ? '#71717a' : '#a1a1aa'}
                style={{ color: isDark ? '#ffffff' : '#1c1c1e' }}
                className="flex-1 ml-2.5 mr-1 font-mont text-sm h-full"
                returnKeyType="search"
                autoCapitalize="none"
                autoCorrect={false}
              />
              {searchQuery.length > 0 && (
                <Pressable onPress={handleClearSearch} className="p-1 active:opacity-60">
                  <CloseCircle size="18" color={isDark ? '#a3a3b5' : '#71717a'} variant="Bold" />
                </Pressable>
              )}
            </View>

            <RecentSearchChips
              items={recentSearches}
              isDark={isDark}
              onSelect={(term) => {
                setSearchQuery(term);
                addRecentSearch('deals', term).then(setRecentSearches);
              }}
              onRemove={(term) => removeRecentSearch('deals', term).then(setRecentSearches)}
              onClearAll={() => {
                clearRecentSearches('deals');
                setRecentSearches([]);
              }}
            />
          </View>
        )}

        {/* --- ENHANCED FILTER BAR WITH LOGOS, AAA & STEAM KEY TOGGLES --- */}
        {showFilterBar && (
          <View className="w-full mb-5">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="-mx-4 py-1"
              style={{ height: 50 }}
              contentContainerStyle={{ alignItems: 'center', gap: 8, paddingHorizontal: 16 }}
            >
              {/* AAA Blockbusters Filter Toggle */}
              <Pressable
                onPress={() => {
                  setCurrentPage(1);
                  setIsAAA((prev) => !prev);
                }}
                style={{
                  backgroundColor: isAAA ? '#f59e0b' : isDark ? '#27272a' : '#f4f4f5',
                  borderWidth: 1,
                  borderColor: isAAA ? '#f59e0b' : isDark ? '#3c3c3a' : '#e4e4e7',
                  height: 36,
                }}
                className="px-3.5 rounded-full flex-row items-center gap-1.5 shadow-sm"
              >
                <Flash
                  size="14"
                  color={isAAA ? '#ffffff' : '#f59e0b'}
                  variant={isAAA ? 'Bold' : 'Outline'}
                />
                <ThemedText
                  style={{ color: isAAA ? '#ffffff' : isDark ? '#f59e0b' : '#d97706' }}
                  className={`text-xs ${isAAA ? 'font-montBlack' : 'font-montBold'}`}
                >
                  {t('deals.filters.aaa', 'AAA Deals')}
                </ThemedText>
              </Pressable>

              {/* Activates on Steam (steamworks=1) Toggle */}
              <Pressable
                onPress={() => {
                  setCurrentPage(1);
                  setSteamworksOnly((prev) => !prev);
                }}
                style={{
                  backgroundColor: steamworksOnly ? '#0ea5e9' : isDark ? '#27272a' : '#f4f4f5',
                  borderWidth: 1,
                  borderColor: steamworksOnly ? '#0ea5e9' : isDark ? '#3c3c3a' : '#e4e4e7',
                  height: 36,
                }}
                className="px-3.5 rounded-full flex-row items-center gap-1.5 shadow-sm"
              >
                <Image
                  source={{ uri: STEAM_ICON_URI }}
                  style={{ width: 14, height: 14, borderRadius: 3 }}
                  contentFit="contain"
                />
                <ThemedText
                  style={{ color: steamworksOnly ? '#ffffff' : isDark ? '#38bdf8' : '#0284c7' }}
                  className={`text-xs ${steamworksOnly ? 'font-montBlack' : 'font-montBold'}`}
                >
                  {t('deals.filters.steamKey', 'Steam Key')}
                </ThemedText>
              </Pressable>

              <View className="h-5 w-[1px] bg-zinc-300 dark:bg-zinc-700 mx-0.5" />

              {/* Store Category Chips */}
              {PLATFORMS.map((platform) => {
                const isSelected = selectedPlatform === platform.id;
                return (
                  <Pressable
                    key={platform.id}
                    onPress={() => handlePlatformChange(platform.id)}
                    style={{
                      backgroundColor: isSelected ? accent.primary : isDark ? '#27272a' : '#f4f4f5',
                      borderWidth: 1,
                      borderColor: isSelected ? accent.primary : isDark ? '#3c3c3a' : '#e4e4e7',
                      height: 36,
                    }}
                    className="px-3.5 rounded-full flex-row items-center gap-1.5 shadow-sm"
                  >
                    {platform.iconUri ? (
                      <Image
                        source={{ uri: platform.iconUri }}
                        style={{ width: 15, height: 15, borderRadius: 3 }}
                        contentFit="contain"
                      />
                    ) : (
                      <Shop
                        size="14"
                        color={isSelected ? '#ffffff' : isDark ? '#a3a3b5' : '#71717a'}
                        variant="Bold"
                      />
                    )}
                    <ThemedText
                      style={{ color: isSelected ? '#ffffff' : isDark ? '#a3a3b5' : '#71717a' }}
                      className={`text-xs ${isSelected ? 'font-montBlack' : 'font-montBold'}`}
                    >
                      {t(platform.key, platform.label)}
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
            onRetry={() => fetchData(selectedPlatform, searchQuery, isAAA, steamworksOnly)}
            isDark={isDark}
          />
        )}

        {/* --- COLLAPSIBLE SUMMARY + SWIPEABLE CAROUSEL (OR SKELETONS) --- */}
        {isLoading ? (
          isDefaultView && (
            <View className="w-full">
              <WorthSummarySkeleton
                isDark={isDark}
                cardBgColor={cardBgColor}
                adaptiveBorderColor={adaptiveBorderColor}
                accentTint={accent.tintBg}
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
          giveaways.length > 0 &&
          isDefaultView && (
            <>
              {(() => {
                const totalLoaded = Math.max(1, summaryStats.totalDeals);
                const megaPct = Math.round((summaryStats.megaDeals / totalLoaded) * 100);
                const solidPct = Math.round((summaryStats.solidDeals / totalLoaded) * 100);
                const standardPct = Math.max(0, 100 - megaPct - solidPct);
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
                    {/* ROW 1: Date (Left) + Total Savings & Deal Count + Chevron (Right) */}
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
                            style={{ color: '#22c55e' }}
                            numberOfLines={1}
                            className="text-base font-montBlack tracking-tight"
                          >
                            ${Math.round(summaryStats.totalSavedUsd).toLocaleString()} off
                          </ThemedText>
                          <ThemedText className="text-[11px] font-montBold opacity-40">
                            ·
                          </ThemedText>
                          <ThemedText
                            numberOfLines={1}
                            className="text-xs font-montBold opacity-80"
                          >
                            {summaryStats.totalDeals} deals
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
                                style={{ width: 13, height: 13, borderRadius: 3 }}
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

                    {/* EXPANDED DRAWER */}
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
                              {localTotalSaved ? 'Local Savings' : 'Top Discount'}
                            </ThemedText>
                            <ThemedText
                              numberOfLines={1}
                              adjustsFontSizeToFit
                              minimumFontScale={0.8}
                              className="text-sm font-montBlack mt-0.5"
                            >
                              {localTotalSaved || `Up to ${summaryStats.maxDiscount}%`}
                            </ThemedText>
                            <ThemedText
                              numberOfLines={1}
                              className="text-[10px] font-mont text-zinc-500 dark:text-zinc-400 mt-0.5"
                            >
                              Avg {summaryStats.avgDiscount}% off retail
                            </ThemedText>
                          </View>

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
                              Deep Cuts
                            </ThemedText>
                            <ThemedText
                              numberOfLines={1}
                              style={{ color: '#22c55e' }}
                              className="text-sm font-montBlack mt-0.5"
                            >
                              {summaryStats.megaDeals} at 75%+ off
                            </ThemedText>
                            <ThemedText
                              numberOfLines={1}
                              className="text-[10px] font-mont text-zinc-500 dark:text-zinc-400 mt-0.5"
                            >
                              Up to {summaryStats.maxDiscount}% max
                            </ThemedText>
                          </View>
                        </View>

                        {/* Discount Mix Bar + Quick Filter Actions */}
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
                            {megaPct > 0 && (
                              <View
                                style={{ width: `${megaPct}%`, backgroundColor: '#22c55e' }}
                                className="h-full"
                              />
                            )}
                            {solidPct > 0 && (
                              <View
                                style={{ width: `${solidPct}%`, backgroundColor: accent.primary }}
                                className="h-full"
                              />
                            )}
                            {standardPct > 0 && (
                              <View
                                style={{ width: `${standardPct}%`, backgroundColor: '#f59e0b' }}
                                className="h-full"
                              />
                            )}
                          </View>

                          <View className="flex-row items-center justify-between flex-wrap gap-2 mt-2">
                            <View className="flex-row items-center gap-3">
                              <View className="flex-row items-center gap-1.5">
                                <View style={{ backgroundColor: '#22c55e' }} className="w-2 h-2 rounded-full" />
                                <ThemedText className="text-[10px] font-montBold">
                                  {summaryStats.megaDeals} (75%+)
                                </ThemedText>
                              </View>
                              <View className="flex-row items-center gap-1.5">
                                <View style={{ backgroundColor: accent.primary }} className="w-2 h-2 rounded-full" />
                                <ThemedText className="text-[10px] font-montBold opacity-80">
                                  {summaryStats.solidDeals} (50%+)
                                </ThemedText>
                              </View>
                            </View>

                            <Pressable
                              onPress={() => {
                                LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                                setCurrentPage(1);
                                setIsAAA(true);
                                setShowFilterBar(true);
                              }}
                              hitSlop={6}
                              className="flex-row items-center gap-1 active:opacity-65"
                            >
                              <Flash size="10" color="#f59e0b" variant="Bold" />
                              <ThemedText className="text-[10px] font-montBlack text-amber-500">
                                AAA Only
                              </ThemedText>
                            </Pressable>
                          </View>
                        </View>

                        {/* Biggest Discount Spotlight Card */}
                        {summaryStats.bestDeal && (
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
                                Biggest Discount
                              </ThemedText>
                              <ThemedText
                                numberOfLines={1}
                                className="text-xs font-montBlack tracking-tight mt-0.5"
                              >
                                {summaryStats.bestDeal.title}
                              </ThemedText>
                            </View>

                            <View className="bg-emerald-500/15 px-2.5 py-1 rounded-full shrink-0">
                              <ThemedText className="text-[11px] font-montBlack text-emerald-500">
                                -{summaryStats.bestDeal.discount}% · {summaryStats.bestDeal.salePrice}
                              </ThemedText>
                            </View>
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                );
              })()}

              <BestDealsCarousel />
            </>
          )
        )}

        {/* --- MAIN DATA CONTENT BLOCKS --- */}
        {hasError ? (
          <View
            style={[
              { backgroundColor: cardBgColor, borderWidth: 1, borderColor: adaptiveBorderColor },
              Platform.select({
                ios: { shadowColor: '#000000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: isDark ? 0.3 : 0.08, shadowRadius: 12 },
                android: { elevation: 4 },
              }),
            ]}
            className="rounded-3xl p-6 items-center justify-center my-6"
          >
            <View
              style={{ backgroundColor: accent.tintBg }}
              className="w-16 h-16 rounded-2xl items-center justify-center mb-4"
            >
              <WifiSquare size="36" color={accent.primary} variant="Broken" />
            </View>
            <ThemedText className="font-montBlack text-lg text-center mb-2 tracking-tight">
              {t('deals.error.title', 'Connection Interrupted')}
            </ThemedText>
            <ThemedText className="font-mont text-zinc-500 dark:text-zinc-400 text-sm text-center leading-relaxed mb-6 px-4">
              {t(
                'deals.error.description',
                "We can't sync up with the servers right now. Make sure your device is online and let's try that again."
              )}
            </ThemedText>
            <Button
              type="primary"
              loading={isLoading}
              onPress={() => fetchData(selectedPlatform, searchQuery, isAAA, steamworksOnly)}
              className="w-full"
              text={t('deals.error.retryButton', 'Retry Connection')}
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
        ) : giveaways.length === 0 ? (
          <View
            style={[
              { backgroundColor: cardBgColor, borderWidth: 1, borderColor: adaptiveBorderColor },
              Platform.select({
                ios: { shadowColor: '#000000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: isDark ? 0.3 : 0.08, shadowRadius: 12 },
                android: { elevation: 4 },
              }),
            ]}
            className="rounded-3xl p-6 items-center justify-center my-6"
          >
            <View
              style={{ backgroundColor: accent.tintBg }}
              className="w-16 h-16 rounded-2xl items-center justify-center mb-4"
            >
              <Element3 size="36" color={accent.primary} variant="Broken" />
            </View>
            <ThemedText className="font-montBlack text-lg text-center mb-2 tracking-tight">
              {t('deals.empty.title', 'No Matches Found')}
            </ThemedText>
            <ThemedText className="font-mont text-zinc-500 dark:text-zinc-400 text-sm text-center leading-relaxed mb-6 px-4">
              {t(
                'deals.empty.description',
                searchQuery
                  ? `No games matching "${searchQuery}" were found.`
                  : 'No live deals found under this storefront category.'
              )}
            </ThemedText>
            <Button
              type="primary"
              onPress={() => {
                setSearchQuery('');
                setIsAAA(false);
                setSteamworksOnly(false);
                handlePlatformChange('all');
              }}
              className="w-full"
              text={t('deals.empty.resetButton', 'Reset Filters')}
            />
          </View>
        ) : (
          <View className="w-full">
            {currentPagedGiveaways.map((giveaway) => (
              <DealItem key={String(giveaway.id)} giveaway={giveaway} variant={layoutVariant} />
            ))}
          </View>
        )}

        {/* --- DYNAMIC PACKED PAGINATION TOOLBAR --- */}
        {!isLoading && !hasError && giveaways.length > itemsPerPage && (
          <View className="mt-4 mb-24 w-full">
            {currentPage === 1 ? (
              hasNextPage && (
                <PaginationButton
                  text={t('deals.pagination.next', 'Next Games')}
                  onPress={handleNextPage}
                  isDark={isDark}
                />
              )
            ) : (
              <View className="flex-row items-center gap-3 w-full">
                <View className="flex-1">
                  <PaginationButton
                    text={t('deals.pagination.prev', 'Previous')}
                    onPress={handleHoldPrevPage}
                    isDark={isDark}
                  />
                </View>
                {hasNextPage && (
                  <View className="flex-1">
                    <PaginationButton
                      text={t('deals.pagination.next', 'Next Games')}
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