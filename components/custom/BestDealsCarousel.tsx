import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View,
  Pressable,
  Platform,
  Animated,
  Text,
  Modal,
  ScrollView,
  PanResponder,
  Share,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { openDealLink } from '@/lib/openDealLink';
import { useCurrency } from '@/hooks/useCurrency';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTranslation } from 'react-i18next';
import { ThemedText } from '@/components/ThemedText';
import { FreeGiveaway } from '@/types';
import { useCustomTheme } from '@/context/ThemeContext';
import ShareIcon from 'iconsax-react-nativejs/dist/cjs/Share';
import Star1 from 'iconsax-react-nativejs/dist/cjs/Star1';
import CalendarTick from 'iconsax-react-nativejs/dist/cjs/CalendarTick';
import Game from 'iconsax-react-nativejs/dist/cjs/Game';
import Gift from 'iconsax-react-nativejs/dist/cjs/Gift';
import Heart from 'iconsax-react-nativejs/dist/cjs/Heart';
import Shop from 'iconsax-react-nativejs/dist/cjs/Shop';
import TrendDown from 'iconsax-react-nativejs/dist/cjs/TrendDown';
import Flash from 'iconsax-react-nativejs/dist/cjs/Flash';

const POSTER_CARD_HEIGHT = 208;
const AUTOSCROLL_INTERVAL = 5000;
const HORIZONTAL_PADDING = 16; // Matches parent ScrollView px-4
const CARD_GAP = 12;
const PEEK_WIDTH = 18; // Subtle peek without squeezing the card width

// Animated Favorite Button Component with Sparkle Burst
const SPARKLE_COUNT = 6;
const SPARKLE_PARTICLES = Array.from({ length: SPARKLE_COUNT }).map((_, i) => {
  const angle = (i * 2 * Math.PI) / SPARKLE_COUNT;
  return {
    x: Math.cos(angle) * 26,
    y: Math.sin(angle) * 26,
  };
});

interface FavoriteButtonProps {
  isSaved: boolean;
  onToggle: () => void;
  cardBgColor: string;
  inactiveColor: string;
}

function FavoriteButton({
  isSaved,
  onToggle,
  cardBgColor,
  inactiveColor,
}: FavoriteButtonProps) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const sparkleAnim = useRef(new Animated.Value(0)).current;

  const handlePress = () => {
    if (!isSaved) {
      sparkleAnim.setValue(0);
      scaleAnim.setValue(0.75);

      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 3,
          tension: 200,
          useNativeDriver: true,
        }),
        Animated.timing(sparkleAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.sequence([
        Animated.timing(scaleAnim, { toValue: 0.8, duration: 90, useNativeDriver: true }),
        Animated.spring(scaleAnim, { toValue: 1, friction: 4, useNativeDriver: true }),
      ]).start();
    }

    onToggle();
  };

  return (
    <View className="relative items-center justify-center">
      {SPARKLE_PARTICLES.map((sparkle, idx) => {
        const sparkleScale = sparkleAnim.interpolate({
          inputRange: [0, 0.4, 1],
          outputRange: [0, 1.2, 0],
        });
        const sparkleOpacity = sparkleAnim.interpolate({
          inputRange: [0, 0.7, 1],
          outputRange: [1, 1, 0],
        });
        const translateX = sparkleAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, sparkle.x],
        });
        const translateY = sparkleAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, sparkle.y],
        });

        return (
          <Animated.View
            key={idx}
            pointerEvents="none"
            style={{
              position: 'absolute',
              transform: [{ translateX }, { translateY }, { scale: sparkleScale }],
              opacity: sparkleOpacity,
              zIndex: 10,
            }}
          >
            <Star1 size="10" color="#22c55e" variant="Bold" />
          </Animated.View>
        );
      })}

      <Pressable
        onPress={handlePress}
        style={{ backgroundColor: cardBgColor }}
        className="w-11 h-11 rounded-2xl flex-row items-center justify-center active:opacity-75"
      >
        <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
          <Heart
            size="18"
            color={isSaved ? '#22c55e' : inactiveColor}
            variant={isSaved ? 'Bold' : 'Outline'}
          />
        </Animated.View>
      </Pressable>
    </View>
  );
}

interface CheapSharkStore {
  storeID: string;
  storeName: string;
  isActive: number;
  images: {
    banner: string;
    logo: string;
    icon: string;
  };
}

interface StoreMeta {
  name: string;
  icon: string;
}

interface StoreDealComparison {
  storeID: string;
  price: string;
  retailPrice: string;
  savings: string;
  dealID: string;
}

interface CheapestPriceEver {
  price: string;
  date?: number;
}

interface ExtendedDealData {
  metacriticScore?: string;
  steamRatingPercent?: string;
  steamRatingText?: string;
  steamRatingCount?: string;
  otherStores?: StoreDealComparison[];
  cheapestPriceEver?: CheapestPriceEver;
}

interface BestDealsCarouselProps {
  onDealPress?: (item: FreeGiveaway) => void;
}

let storeMetadataCache: Record<string, StoreMeta> | null = null;
let isStoreFetchPending = false;

const compileStoreDictionary = (rawStores: CheapSharkStore[]): Record<string, StoreMeta> => {
  const compiledMap: Record<string, StoreMeta> = {};

  rawStores.forEach((s) => {
    const iconPath = s.images?.icon || '';
    const fullIcon = iconPath.startsWith('http')
      ? iconPath
      : `https://www.cheapshark.com${iconPath}`;

    const meta: StoreMeta = {
      name: s.storeName,
      icon: fullIcon,
    };

    compiledMap[s.storeID] = meta;
    compiledMap[s.storeName.toLowerCase()] = meta;
  });

  const aliases: Record<string, string> = {
    steam: 'steam',
    epic: 'epic games store',
    'epic games': 'epic games store',
    'epic games store': 'epic games store',
    gog: 'gog',
    'gog.com': 'gog',
    ubisoft: 'ubisoft connect',
    uplay: 'ubisoft connect',
    origin: 'ea play',
    ea: 'ea play',
    'ea app': 'ea play',
    'itch.io': 'itch.io',
    itch: 'itch.io',
  };

  Object.entries(aliases).forEach(([alias, targetKey]) => {
    if (compiledMap[targetKey]) {
      compiledMap[alias] = compiledMap[targetKey];
    }
  });

  return compiledMap;
};

export default function BestDealsCarousel({ onDealPress }: BestDealsCarouselProps) {
  const { t } = useTranslation();
  const { formatSecondary } = useCurrency();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const [items, setItems] = useState<FreeGiveaway[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState<FreeGiveaway | null>(null);
  const [localIsSaved, setLocalIsSaved] = useState(false);

  const [storeMap, setStoreMap] = useState<Record<string, StoreMeta>>(storeMetadataCache || {});
  const [extendedData, setExtendedData] = useState<ExtendedDealData | null>(null);
  const [loadingExtended, setLoadingExtended] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [timerResetTick, setTimerResetTick] = useState(0);

  const carouselRef = useRef<any>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const activeIndexRef = useRef(0);
  const isDraggingRef = useRef(false);
  const autoScrollTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const translateY = useRef(new Animated.Value(0)).current;

  const { themeMode, amoledEnabled, accent } = useCustomTheme();
  const isDark = themeMode === 'dark';

  const cardBgColor = isDark ? (amoledEnabled ? '#111114' : '#2c2c35') : '#f1f2f6';
  const modalBgColor = isDark ? (amoledEnabled ? '#0e0e11' : '#1e1e24') : '#ffffff';
  const adaptiveBorderColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.14)';
  const placeholderBg = isDark ? '#27272a' : '#e4e4e7';
  const iconColor = isDark ? accent.iconDark : accent.iconLight;
  const iconBtnBg = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.03)';
  const iconBtnBorder = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';

  const resolvedViewportWidth = viewportWidth > 0 ? viewportWidth : windowWidth;
  const effectivePeek = items.length > 1 ? PEEK_WIDTH : 0;
  const cardWidth = Math.max(
    220,
    resolvedViewportWidth - HORIZONTAL_PADDING * 2 - effectivePeek
  );
  const snapInterval = cardWidth + CARD_GAP;
  const maxOffset = Math.max(0, (items.length - 1) * snapInterval - effectivePeek);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  const scrollToOffset = useCallback((x: number, animated = true) => {
    const node = carouselRef.current;
    if (!node) return;
    if (typeof node.scrollTo === 'function') {
      node.scrollTo({ x, animated });
    } else if (typeof node.getNode === 'function') {
      node.getNode()?.scrollTo?.({ x, animated });
    }
  }, []);

  const goToSlide = useCallback(
    (index: number, shouldResetTimer = true) => {
      if (items.length === 0) return;
      const clamped = Math.max(0, Math.min(items.length - 1, index));
      const targetX = Math.min(clamped * snapInterval, maxOffset);
      activeIndexRef.current = clamped;
      setActiveIndex(clamped);
      scrollToOffset(targetX, true);
      if (shouldResetTimer) {
        setTimerResetTick((n) => n + 1);
      }
    },
    [items.length, snapInterval, maxOffset, scrollToOffset]
  );

  // Sync scroll offset if viewport resizes
  useEffect(() => {
    if (items.length > 0 && activeIndexRef.current > 0) {
      const targetX = Math.min(activeIndexRef.current * snapInterval, maxOffset);
      scrollToOffset(targetX, false);
    }
  }, [snapInterval, maxOffset, items.length, scrollToOffset]);

  useEffect(() => {
    if (modalVisible) {
      translateY.setValue(0);
    }
  }, [modalVisible, translateY]);

  useEffect(() => {
    let isMounted = true;

    const loadStoreMetadata = async () => {
      if (storeMetadataCache) {
        if (isMounted) setStoreMap(storeMetadataCache);
        return;
      }

      try {
        const storedMap = await AsyncStorage.getItem('cheapshark_stores_map_v5');
        if (storedMap) {
          const parsed = JSON.parse(storedMap);
          storeMetadataCache = parsed;
          if (isMounted) setStoreMap(parsed);
          return;
        }

        if (!isStoreFetchPending) {
          isStoreFetchPending = true;
          const res = await fetch('https://www.cheapshark.com/api/1.0/stores', {
            headers: {
              Accept: 'application/json',
              'User-Agent': 'GameDealsApp/1.0',
            },
          });
          if (res.ok) {
            const rawStores: CheapSharkStore[] = await res.json();
            const compiled = compileStoreDictionary(rawStores);

            storeMetadataCache = compiled;
            await AsyncStorage.setItem('cheapshark_stores_map_v5', JSON.stringify(compiled));
            if (isMounted) setStoreMap(compiled);
          }
        }
      } catch (error) {
        console.error('Failed to synchronize CheapShark store dictionary:', error);
      } finally {
        isStoreFetchPending = false;
      }
    };

    loadStoreMetadata();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedItem) return;

    const checkSavedStatus = async () => {
      try {
        const stored = await AsyncStorage.getItem('saved_giveaways');
        if (stored) {
          const parsed: FreeGiveaway[] = JSON.parse(stored);
          const exists = parsed.some((item) => item.id === selectedItem.id);
          setLocalIsSaved(exists);
        } else {
          setLocalIsSaved(false);
        }
      } catch (error) {
        console.error('Failed to read saved list in best deals modal:', error);
        setLocalIsSaved(false);
      }
    };

    checkSavedStatus();
  }, [selectedItem]);

  useEffect(() => {
    if (!modalVisible || !selectedItem) return;

    let isMounted = true;
    const fetchCheapSharkExtendedMetrics = async () => {
      setLoadingExtended(true);
      try {
        const headers = {
          Accept: 'application/json',
          'User-Agent': 'GameDealsApp/1.0',
        };
        const rawTitle = selectedItem.title || '';

        const baseTitle = rawTitle.split(/[-–:(\[]/)[0];
        const cleanTitle = baseTitle.replace(/[™®©!]/g, '').trim();

        let searchRes = await fetch(
          `https://www.cheapshark.com/api/1.0/games?title=${encodeURIComponent(cleanTitle)}&limit=5`,
          { headers }
        );

        let searchData = searchRes.ok ? await searchRes.json() : [];

        if ((!Array.isArray(searchData) || searchData.length === 0) && cleanTitle !== rawTitle) {
          const fallbackClean = rawTitle.replace(/[™®©!]/g, '').trim();
          searchRes = await fetch(
            `https://www.cheapshark.com/api/1.0/games?title=${encodeURIComponent(fallbackClean)}&limit=5`,
            { headers }
          );
          if (searchRes.ok) searchData = await searchRes.json();
        }

        if (!Array.isArray(searchData) || searchData.length === 0) {
          if (isMounted) setLoadingExtended(false);
          return;
        }

        const gameID = searchData[0].gameID;
        let comparisons: StoreDealComparison[] = [];
        let cheapestEver: CheapestPriceEver | undefined = undefined;
        let metacritic: string | undefined = undefined;
        let steamPercent: string | undefined = undefined;
        let steamText: string | undefined = undefined;

        if (gameID) {
          const gameRes = await fetch(`https://www.cheapshark.com/api/1.0/games?id=${gameID}`, {
            headers,
          });
          if (gameRes.ok) {
            const gameData = await gameRes.json();
            if (Array.isArray(gameData.deals)) {
              comparisons = gameData.deals;
            }
            cheapestEver = gameData.cheapestPriceEver;
            metacritic =
              gameData.info?.metacriticScore !== '0' ? gameData.info?.metacriticScore : undefined;
            steamPercent =
              gameData.info?.steamRatingPercent !== '0'
                ? gameData.info?.steamRatingPercent
                : undefined;
            steamText = gameData.info?.steamRatingText || undefined;
          }
        }

        if (isMounted) {
          setExtendedData({
            metacriticScore: metacritic,
            steamRatingPercent: steamPercent,
            steamRatingText: steamText,
            otherStores: comparisons,
            cheapestPriceEver: cheapestEver,
          });
        }
      } catch (error) {
        console.warn('Extended metrics fetch failed in carousel:', error);
      } finally {
        if (isMounted) setLoadingExtended(false);
      }
    };

    fetchCheapSharkExtendedMetrics();
    return () => {
      isMounted = false;
    };
  }, [modalVisible, selectedItem]);

  const handleToggleSave = async (item: FreeGiveaway) => {
    const nextSavedState = !localIsSaved;
    setLocalIsSaved(nextSavedState);

    try {
      const stored = await AsyncStorage.getItem('saved_giveaways');
      let parsed: FreeGiveaway[] = stored ? JSON.parse(stored) : [];

      if (!nextSavedState) {
        parsed = parsed.filter((entry) => entry.id !== item.id);
      } else {
        parsed.push(item);
      }

      await AsyncStorage.setItem('saved_giveaways', JSON.stringify(parsed));
    } catch (error) {
      console.error('Error modifying saved list in AsyncStorage:', error);
    }
  };

  useEffect(() => {
    const fetchBestValueDeals = async () => {
      try {
        const url = `https://www.cheapshark.com/api/1.0/deals?sortBy=DealRating&onSale=1&pageSize=5`;
        const response = await fetch(url, {
          headers: {
            Accept: 'application/json',
            'User-Agent': 'GameDealsApp/1.0',
          },
        });
        if (!response.ok) throw new Error('API request breakdown');
        const rawDeals = await response.json();

        if (Array.isArray(rawDeals)) {
          const normalized = rawDeals.map((deal: any, index: number) => {
            const pctSavings = deal.savings ? Math.round(parseFloat(deal.savings)) : 0;
            const originalPrice = parseFloat(deal.normalPrice || '0');
            const markdownPrice = parseFloat(deal.salePrice || '0');
            const totalSaved = (originalPrice - markdownPrice).toFixed(2);

            return {
              id: deal.dealID || `best-deal-${index}`,
              title: deal.title || 'Unknown Title',
              thumbnail: deal.thumb || '',
              image: deal.thumb || '',
              description:
                deal.salePrice === '0.00'
                  ? t('deals.no_description', {
                      defaultValue: 'No additional description provided.',
                    })
                  : t('deals.carousel_description', {
                      defaultValue:
                        'Score a flawless {{rating}}/10 deal index rating! Instantly pocket ${{saved}} in savings.',
                      rating: deal.dealRating,
                      saved: totalSaved,
                    }),
              open_giveaway_url: `https://www.cheapshark.com/redirect?dealID=${deal.dealID}`,
              worth:
                markdownPrice === 0
                  ? t('deals.free_uppercase', { defaultValue: 'FREE' })
                  : `$${deal.salePrice}`,
              platform: deal.storeID,
              storeID: deal.storeID,
              normalPrice: deal.normalPrice,
              salePrice: deal.salePrice,
              savings: pctSavings.toString(),
              steamRatingPercent:
                deal.steamRatingPercent && deal.steamRatingPercent !== '0'
                  ? deal.steamRatingPercent
                  : undefined,
            };
          });
          setItems(normalized);
        }
      } catch (error) {
        console.error("Couldn't compile top deals carousel context payload:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchBestValueDeals();
  }, [t]);

  // Smart auto-scroll that pauses while dragging or while the detail modal is open
  useEffect(() => {
    if (items.length <= 1 || modalVisible) {
      if (autoScrollTimer.current) {
        clearInterval(autoScrollTimer.current);
        autoScrollTimer.current = null;
      }
      return;
    }

    autoScrollTimer.current = setInterval(() => {
      if (isDraggingRef.current) return;
      const next = activeIndexRef.current >= items.length - 1 ? 0 : activeIndexRef.current + 1;
      goToSlide(next, false);
    }, AUTOSCROLL_INTERVAL);

    return () => {
      if (autoScrollTimer.current) clearInterval(autoScrollTimer.current);
    };
  }, [items.length, modalVisible, timerResetTick, goToSlide]);

  const syncIndexFromOffset = (offsetX: number) => {
    if (items.length <= 1) return;
    let nextIdx: number;
    if (offsetX >= maxOffset - 8) {
      nextIdx = items.length - 1;
    } else {
      nextIdx = Math.max(0, Math.min(items.length - 1, Math.round(offsetX / snapInterval)));
    }
    if (nextIdx !== activeIndexRef.current) {
      activeIndexRef.current = nextIdx;
      setActiveIndex(nextIdx);
    }
  };

  const handleCardPress = (item: FreeGiveaway) => {
    onDealPress?.(item);
    setSelectedItem(item);
    setModalVisible(true);
  };

  const handleOpenDealLink = async (customUrl?: string) => {
    const targetUrl = customUrl || selectedItem?.open_giveaway_url;
    await openDealLink(targetUrl, isDark);
  };

  const getStoreMeta = (targetRaw?: string): StoreMeta | null => {
    const rawTarget = (targetRaw || '').toString().trim().toLowerCase();
    if (!rawTarget) return null;

    if (storeMap[rawTarget]) return storeMap[rawTarget];

    for (const key of Object.keys(storeMap)) {
      if (key.length > 2 && rawTarget.includes(key)) {
        return storeMap[key];
      }
    }

    return null;
  };

  const handleShare = async (item: FreeGiveaway) => {
    if (!item.open_giveaway_url) return;
    const storeMeta = getStoreMeta(item.storeID || item.platform);
    const platformName =
      storeMeta?.name ||
      (item.platform && !/^\d+$/.test(item.platform)
        ? item.platform
        : t('deals.store', { defaultValue: 'Digital Store' }));

    try {
      const shareMessage = t('deals.share_message', {
        defaultValue: `🔥 Game Deal Alert: {{title}} is on sale for {{price}} (Saved {{saved}}) at {{platform}}!\nGet it here: {{url}}`,
        title: item.title,
        price: item.worth,
        saved: item.savings
          ? `${item.savings}%`
          : `$${(parseFloat(item.normalPrice || '0') - parseFloat(item.salePrice || '0')).toFixed(2)}`,
        platform: platformName,
        url: item.open_giveaway_url,
      });

      await Share.share({
        message: shareMessage,
        title: item.title,
      });
    } catch (error) {
      console.error('Error sharing carousel deal payload:', error);
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => gestureState.dy > 5,
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy > 0) {
          translateY.setValue(gestureState.dy);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy > 100) {
          Animated.timing(translateY, {
            toValue: windowHeight * 0.72,
            duration: 200,
            useNativeDriver: true,
          }).start(() => {
            setModalVisible(false);
            setSelectedItem(null);
            setExtendedData(null);
            translateY.setValue(0);
          });
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            friction: 6,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  if (loading) {
    return (
      <View className="mb-6">
        <View
          style={{ height: POSTER_CARD_HEIGHT, backgroundColor: placeholderBg }}
          className="w-full rounded-3xl opacity-30 animate-pulse"
        />
      </View>
    );
  }

  if (items.length === 0) return null;

  const shadowStyle = Platform.select({
    ios: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: isDark ? 4 : 6 },
      shadowOpacity: isDark ? 0.28 : 0.09,
      shadowRadius: isDark ? 8 : 12,
    },
    android: { elevation: isDark ? 3 : 4 },
  });

  const selSalePriceNum = parseFloat(selectedItem?.salePrice || '0');
  const selNormalPriceNum = parseFloat(selectedItem?.normalPrice || '0');
  const selTotalCashSaved = Math.max(0, selNormalPriceNum - selSalePriceNum).toFixed(2);

  const selStoreMeta = getStoreMeta(selectedItem?.storeID || selectedItem?.platform);
  const selStoreName =
    selStoreMeta?.name ||
    (selectedItem?.platform && !/^\d+$/.test(selectedItem.platform)
      ? selectedItem.platform
      : t('deals.store', { defaultValue: 'Digital Store' }));
  const selStoreIcon = selStoreMeta?.icon || null;

  const activeSteamPercent = extendedData?.steamRatingPercent || selectedItem?.steamRatingPercent;
  const activeSteamText = extendedData?.steamRatingText;
  const activeMetacritic = extendedData?.metacriticScore;

  const lowestPriceEverVal = extendedData?.cheapestPriceEver?.price
    ? parseFloat(extendedData.cheapestPriceEver.price)
    : null;
  const isAllTimeLow = lowestPriceEverVal !== null && selSalePriceNum <= lowestPriceEverVal;
  const lowestPriceEverDate = extendedData?.cheapestPriceEver?.date
    ? new Date(extendedData.cheapestPriceEver.date * 1000).toLocaleDateString()
    : null;

  const selLocalSalePrice = formatSecondary(selectedItem?.salePrice);
  const selLocalLowestPrice = lowestPriceEverVal !== null ? formatSecondary(lowestPriceEverVal) : null;

  return (
    <View
      className="mb-6 -mx-4"
      onLayout={(e) => {
        const nextWidth = e.nativeEvent.layout.width;
        if (Math.abs(nextWidth - viewportWidth) > 1) {
          setViewportWidth(nextWidth);
        }
      }}
    >
      <Animated.ScrollView
        ref={carouselRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={snapInterval}
        snapToAlignment="start"
        disableIntervalMomentum={true}
        contentContainerStyle={{
          paddingHorizontal: HORIZONTAL_PADDING,
          paddingVertical: 4,
        }}
        scrollEventThrottle={16}
        onScrollBeginDrag={() => {
          isDraggingRef.current = true;
        }}
        onScrollEndDrag={(e) => {
          const offsetX = e.nativeEvent.contentOffset.x;
          syncIndexFromOffset(offsetX);
          if (Platform.OS === 'web') {
            isDraggingRef.current = false;
            setTimerResetTick((n) => n + 1);
          }
        }}
        onMomentumScrollEnd={(e) => {
          isDraggingRef.current = false;
          syncIndexFromOffset(e.nativeEvent.contentOffset.x);
          setTimerResetTick((n) => n + 1);
        }}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          {
            useNativeDriver: Platform.OS !== 'web',
            listener: (e: any) => {
              if (Platform.OS === 'web') {
                syncIndexFromOffset(e.nativeEvent.contentOffset.x);
              }
            },
          }
        )}
      >
        {items.map((deal, rankIndex) => {
          const storeMeta = getStoreMeta(deal.storeID || deal.platform);
          const storeName =
            storeMeta?.name ||
            (deal.platform && !/^\d+$/.test(deal.platform)
              ? deal.platform
              : t('deals.store', { defaultValue: 'Digital Store' }));
          const storeIcon = storeMeta?.icon || null;
          const cardLocalPrice = formatSecondary(deal.salePrice);
          const slideImageUri = deal.thumbnail || deal.image;
          const pctOff = deal.savings ? Math.round(parseFloat(deal.savings)) : 0;

          const inputRange = [
            (rankIndex - 1) * snapInterval,
            Math.min(rankIndex * snapInterval, maxOffset),
            (rankIndex + 1) * snapInterval,
          ];
          const cardScale =
            items.length > 1
              ? scrollX.interpolate({
                  inputRange,
                  outputRange: [0.96, 1, 0.96],
                  extrapolate: 'clamp',
                })
              : 1;

          return (
            <Animated.View
              key={deal.id ?? rankIndex}
              style={{
                width: cardWidth,
                marginRight: rankIndex === items.length - 1 ? 0 : CARD_GAP,
                transform: [{ scale: cardScale }],
              }}
            >
              <Pressable
                onPress={() => handleCardPress(deal)}
                style={[
                  {
                    height: POSTER_CARD_HEIGHT,
                    borderWidth: 1,
                    borderColor: isDark
                      ? 'rgba(255, 255, 255, 0.14)'
                      : 'rgba(0, 0, 0, 0.12)',
                    backgroundColor: '#101016',
                  },
                  shadowStyle,
                ]}
                className="rounded-3xl overflow-hidden relative active:opacity-95"
              >
                {/* Unobstructed Full-Bleed Artwork */}
                {slideImageUri ? (
                  <Image
                    source={{ uri: slideImageUri }}
                    style={{ width: cardWidth, height: POSTER_CARD_HEIGHT }}
                    contentFit="cover"
                    contentPosition="center"
                  />
                ) : (
                  <View className="w-full h-full items-center justify-center bg-zinc-900">
                    <Game size="36" color={accent.primary} variant="Broken" />
                  </View>
                )}

                {/* Top Floating Pills (Blended directly over raw artwork — zero top overlay) */}
                <View className="absolute top-3 inset-x-3 flex-row items-center justify-between gap-2 z-10">
                  <View className="flex-row items-center gap-1.5 shrink-0">
                    <View
                      style={{
                        backgroundColor: 'rgba(10, 10, 14, 0.42)',
                        borderColor: 'rgba(255, 255, 255, 0.2)',
                      }}
                      className="px-2.5 py-1.5 rounded-full border flex-row items-center gap-1"
                    >
                      <Flash size="10" color="#eab308" variant="Bold" />
                      <Text
                        style={{
                          textShadowColor: 'rgba(0, 0, 0, 0.5)',
                          textShadowOffset: { width: 0, height: 1 },
                          textShadowRadius: 2,
                        }}
                        className="text-[9px] font-montBlack text-yellow-400 tracking-wider"
                      >
                        TOP #{rankIndex + 1}
                      </Text>
                    </View>

                    {pctOff > 0 && (
                      <View
                        style={{ backgroundColor: accent.primary }}
                        className="px-2 py-1.5 rounded-full"
                      >
                        <Text className="text-[9px] font-montBlack text-white uppercase tracking-wider">
                          -{pctOff}%
                        </Text>
                      </View>
                    )}
                  </View>

                  <View
                    style={{
                      backgroundColor: 'rgba(10, 10, 14, 0.42)',
                      borderColor: 'rgba(255, 255, 255, 0.2)',
                    }}
                    className="px-2.5 py-1.5 rounded-full border flex-row items-center gap-1.5 shrink"
                  >
                    {storeIcon ? (
                      <Image
                        source={{ uri: storeIcon }}
                        style={{ width: 13, height: 13, borderRadius: 3 }}
                        contentFit="contain"
                      />
                    ) : (
                      <Shop size="12" color="#ffffff" variant="Bold" />
                    )}
                    <Text
                      numberOfLines={1}
                      style={{
                        textShadowColor: 'rgba(0, 0, 0, 0.5)',
                        textShadowOffset: { width: 0, height: 1 },
                        textShadowRadius: 2,
                      }}
                      className="text-[9px] font-montBlack text-white uppercase tracking-wider max-w-[96px]"
                    >
                      {storeName}
                    </Text>
                  </View>
                </View>

                {/* Bottom Frosted Glass Dock */}
                <View
                  style={{
                    borderTopWidth: 1,
                    borderTopColor: 'rgba(255, 255, 255, 0.16)',
                    overflow: 'hidden',
                  }}
                  className="absolute bottom-0 inset-x-0 px-3.5 py-3"
                >
                  {/* Pixel-Aligned Blurred Backdrop */}
                  {slideImageUri && (
                    <Image
                      source={{ uri: slideImageUri }}
                      blurRadius={Platform.OS === 'android' ? 18 : 26}
                      style={{
                        position: 'absolute',
                        bottom: 0,
                        left: 0,
                        width: cardWidth,
                        height: POSTER_CARD_HEIGHT,
                      }}
                      contentFit="cover"
                      contentPosition="center"
                    />
                  )}
                  <View
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      backgroundColor: 'rgba(10, 10, 14, 0.58)',
                    }}
                  />

                  {/* Title + Counter */}
                  <View className="flex-row items-center justify-between gap-2 mb-1">
                    <Text
                      numberOfLines={1}
                      className="text-white font-montBlack text-[15px] leading-snug tracking-tight flex-1"
                    >
                      {deal.title}
                    </Text>
                    <Text className="text-[10px] font-montBold text-white/65 shrink-0">
                      {rankIndex + 1}/{items.length}
                    </Text>
                  </View>

                  {/* Price + Direct Claim Pill */}
                  <View className="flex-row items-center justify-between gap-2 mt-0.5">
                    <View className="shrink">
                      <View className="flex-row items-baseline gap-1.5">
                        <Text className="font-montBlack text-[15px] text-emerald-400 tracking-tight">
                          {deal.worth}
                        </Text>
                        {deal.normalPrice && (
                          <Text className="text-[11px] font-montBold line-through text-zinc-300/80">
                            ${deal.normalPrice}
                          </Text>
                        )}
                      </View>
                      {cardLocalPrice && (
                        <Text className="text-[9px] font-mont text-zinc-300/75">
                          {cardLocalPrice}
                        </Text>
                      )}
                    </View>

                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        handleOpenDealLink(deal.open_giveaway_url);
                      }}
                      hitSlop={6}
                      style={{ backgroundColor: accent.primary }}
                      className="h-8 px-3.5 rounded-full flex-row items-center justify-center gap-1.5 active:opacity-85"
                    >
                      <Gift size="12" color="#ffffff" variant="Bold" />
                      <Text className="text-[10px] font-montBlack text-white uppercase tracking-wider">
                        {t('deals.claim', { defaultValue: 'Claim' })}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </Pressable>
            </Animated.View>
          );
        })}
      </Animated.ScrollView>

      {/* Interactive Tappable Pagination Dots */}
      {items.length > 1 && (
        <View className="flex-row items-center justify-center gap-1.5 mt-2">
          {items.map((_, dotIndex) => {
            const isSelected = activeIndex === dotIndex;
            return (
              <Pressable
                key={dotIndex}
                onPress={() => goToSlide(dotIndex)}
                hitSlop={8}
                style={{
                  width: isSelected ? 20 : 6,
                  height: 6,
                  backgroundColor: isSelected
                    ? accent.primary
                    : isDark
                      ? 'rgba(255, 255, 255, 0.22)'
                      : 'rgba(0, 0, 0, 0.16)',
                  borderRadius: 999,
                }}
              />
            );
          })}
        </View>
      )}

      {/* 72% HEIGHT INTERACTIVE DETAIL MODAL */}
      <Modal
        visible={modalVisible && !!selectedItem}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setModalVisible(false);
          setSelectedItem(null);
          setExtendedData(null);
        }}
      >
        {selectedItem && (
          <View className="flex-1 justify-end">
            <Pressable
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.58)',
              }}
              onPress={() => {
                setModalVisible(false);
                setSelectedItem(null);
                setExtendedData(null);
              }}
            />

            <Animated.View
              style={{
                height: windowHeight * 0.72,
                backgroundColor: modalBgColor,
                borderTopLeftRadius: 32,
                borderTopRightRadius: 32,
                overflow: 'hidden',
                transform: [{ translateY }],
              }}
              className="w-full flex-col shadow-2xl"
            >
              <View {...panResponder.panHandlers} className="w-full h-[34%] relative bg-zinc-950">
                {selectedItem.image ? (
                  <Image
                    source={{ uri: selectedItem.image }}
                    style={{ width: '100%', height: '100%' }}
                    contentFit="cover"
                  />
                ) : (
                  <View className="w-full h-full items-center justify-center bg-zinc-900">
                    <Game size="40" color={accent.primary} variant="Broken" />
                  </View>
                )}
                <View className="absolute inset-0 bg-black/35" />

                <View className="absolute top-3 inset-x-0 items-center">
                  <View
                    style={{ backgroundColor: 'rgba(255, 255, 255, 0.5)' }}
                    className="w-12 h-1 rounded-full"
                  />
                </View>

                <View
                  style={{ borderColor: accent.tintBg, borderWidth: 1 }}
                  className="absolute bottom-3 left-4 bg-neutral-900/90 px-2.5 py-1 rounded-lg flex-row items-center gap-2"
                >
                  {selStoreIcon ? (
                    <Image
                      source={{ uri: selStoreIcon }}
                      style={{ width: 16, height: 16 }}
                      contentFit="contain"
                    />
                  ) : (
                    <Shop size="14" color={accent.iconDark} variant="Bold" />
                  )}
                  <Text
                    style={{ color: accent.iconDark }}
                    className="text-[10px] font-montBlack tracking-wider uppercase"
                  >
                    {selStoreName}
                  </Text>
                </View>
              </View>

              <View className="flex-1">
                <ScrollView
                  className="flex-1 px-5 pt-4"
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ paddingBottom: 20 }}
                >
                  <View className="flex-row items-center justify-between mb-2">
                    <ThemedText className="font-mont text-xs tracking-wider uppercase opacity-60">
                      {t('deals.hot_deal', { defaultValue: 'Hot Game Deal' })}
                    </ThemedText>

                    <View className="items-end">
                      <View className="flex-row items-center gap-2">
                        {selectedItem.normalPrice && (
                          <Text className="text-[11px] font-montBold line-through text-zinc-400 dark:text-zinc-500">
                            ${selNormalPriceNum.toFixed(2)}
                          </Text>
                        )}
                        <View className="bg-emerald-500/10 dark:bg-emerald-500/20 px-2 py-0.5 rounded-lg">
                          <ThemedText className="text-emerald-500 font-montBlack text-xs">
                            {selectedItem.worth}
                          </ThemedText>
                        </View>
                      </View>
                      {selLocalSalePrice && (
                        <Text className="text-[10px] font-mont text-zinc-400 dark:text-zinc-500 mt-0.5">
                          {selLocalSalePrice}
                        </Text>
                      )}
                    </View>
                  </View>

                  <ThemedText className="font-montBlack text-xl tracking-tight mb-3 leading-tight">
                    {selectedItem.title}
                  </ThemedText>

                  <View className="flex-row flex-wrap gap-2 mb-4">
                    {activeSteamPercent && (
                      <View
                        style={{ backgroundColor: cardBgColor }}
                        className="px-2.5 py-1 rounded-xl flex-row items-center gap-1.5"
                      >
                        <Star1 size="14" color="#eab308" variant="Outline" />
                        <ThemedText className="text-[10px] font-montBold opacity-85">
                          {t('deals.steam_rating', {
                            defaultValue: '{{percent}}% Steam Rating {{text}}',
                            percent: activeSteamPercent,
                            text: activeSteamText ? `(${activeSteamText})` : '',
                          })}
                        </ThemedText>
                      </View>
                    )}

                    {activeMetacritic && (
                      <View className="bg-amber-500/20 border border-amber-500/30 px-2.5 py-1 rounded-xl flex-row items-center gap-1.5">
                        <ThemedText className="text-[10px] font-montBlack text-amber-500">
                          {t('deals.metacritic_score', {
                            defaultValue: 'Metacritic: {{score}}',
                            score: activeMetacritic,
                          })}
                        </ThemedText>
                      </View>
                    )}

                    <View
                      style={{ backgroundColor: cardBgColor }}
                      className="px-2.5 py-1 rounded-xl flex-row items-center gap-1.5"
                    >
                      <CalendarTick size="12" color={iconColor} variant="Outline" />
                      <ThemedText className="text-[10px] font-montBold opacity-85">
                        {t('deals.verified_promo', { defaultValue: 'Verified Promo' })}
                      </ThemedText>
                    </View>
                  </View>

                  <ThemedText className="font-mont text-[12px] leading-relaxed opacity-80 mb-4">
                    {selectedItem.description}
                  </ThemedText>

                  {selectedItem.normalPrice && selectedItem.savings && (
                    <View style={{ backgroundColor: cardBgColor }} className="rounded-xl p-3 mb-4">
                      <ThemedText
                        style={{ color: accent.soft }}
                        className="font-montBold text-[11px] mb-1"
                      >
                        {t('deals.breakdown_title', { defaultValue: 'Deal Breakdown:' })}
                      </ThemedText>
                      <ThemedText className="font-mont text-[10px] leading-relaxed opacity-85">
                        {t('deals.breakdown_body', {
                          defaultValue: `You save {{saved}} off the original retail valuation of {{original}} ({{percent}}% discount).`,
                          saved: `$${selTotalCashSaved}`,
                          original: `$${selNormalPriceNum.toFixed(2)}`,
                          percent: selectedItem.savings,
                        })}
                      </ThemedText>
                    </View>
                  )}

                  {lowestPriceEverVal !== null && (
                    <View
                      style={{ backgroundColor: cardBgColor }}
                      className="rounded-xl p-3 mb-4 flex-row items-center justify-between border border-emerald-500/20"
                    >
                      <View className="flex-1 pr-2">
                        <View className="flex-row items-center gap-1.5 mb-1">
                          <TrendDown size="16" color="#10b981" variant="Outline" />
                          <ThemedText className="font-montBold text-[11px] text-emerald-500">
                            {t('deals.lowest_price_ever', { defaultValue: 'Lowest Price Ever' })}
                          </ThemedText>
                          {isAllTimeLow && (
                            <View className="bg-emerald-500/20 px-1.5 py-0.5 rounded">
                              <Text className="text-[8px] font-montBlack text-emerald-400 uppercase">
                                {t('deals.all_time_low', { defaultValue: 'All-Time Low!' })}
                              </Text>
                            </View>
                          )}
                        </View>
                        <ThemedText className="font-mont text-[10px] leading-relaxed opacity-85">
                          {lowestPriceEverDate
                            ? t('deals.lowest_price_record', {
                                defaultValue: 'Historical low of ${{price}} reached on {{date}}',
                                price: lowestPriceEverVal.toFixed(2),
                                date: lowestPriceEverDate,
                              })
                            : t('deals.lowest_price_nodate', {
                                defaultValue: 'Historical low recorded at ${{price}}',
                                price: lowestPriceEverVal.toFixed(2),
                              })}
                        </ThemedText>
                      </View>
                      <View className="items-end">
                        <ThemedText className="font-montBlack text-sm text-emerald-500">
                          ${lowestPriceEverVal.toFixed(2)}
                        </ThemedText>
                        {selLocalLowestPrice && (
                          <Text className="text-[9px] font-mont text-zinc-400 dark:text-zinc-500">
                            {selLocalLowestPrice}
                          </Text>
                        )}
                      </View>
                    </View>
                  )}

                  {/* ENLARGED LIVE MULTI-STORE PRICE COMPARISON SECTION */}
                  <View className="mb-4">
                    <View className="flex-row items-center justify-between mb-2.5">
                      <ThemedText
                        style={{ color: accent.soft }}
                        className="font-montBlack text-xs uppercase tracking-wider"
                      >
                        {t('deals.live_store_comparisons', {
                          defaultValue: 'Live Store Comparisons',
                        })}
                      </ThemedText>
                      {loadingExtended && (
                        <ActivityIndicator size="small" color={accent.primary} />
                      )}
                    </View>

                    {extendedData?.otherStores && extendedData.otherStores.length > 0 ? (
                      <View
                        style={{ backgroundColor: cardBgColor }}
                        className="rounded-2xl p-3 gap-3 border border-white/5"
                      >
                        {extendedData.otherStores.map((comp) => {
                          const compStoreInfo = getStoreMeta(comp.storeID);
                          const compStoreName =
                            compStoreInfo?.name ||
                            t('deals.store', { defaultValue: 'Digital Store' });
                          const compIcon = compStoreInfo?.icon || null;
                          const compPriceNum = parseFloat(comp.price || '0');
                          const isCheapestStore = compPriceNum <= selSalePriceNum;
                          const compLocalPrice = formatSecondary(compPriceNum);

                          return (
                            <View
                              key={comp.dealID}
                              className="flex-row items-center justify-between py-2.5 px-3 rounded-xl bg-black/10"
                            >
                              <View className="flex-row items-center gap-2.5 flex-1 pr-2">
                                {compIcon ? (
                                  <Image
                                    source={{ uri: compIcon }}
                                    style={{ width: 20, height: 20, borderRadius: 4 }}
                                    contentFit="contain"
                                  />
                                ) : (
                                  <Shop size="18" color={iconColor} variant="Outline" />
                                )}
                                <ThemedText
                                  className="font-montBold text-xs flex-shrink"
                                  numberOfLines={1}
                                >
                                  {compStoreName}
                                </ThemedText>
                                {isCheapestStore && (
                                  <View className="bg-emerald-500/20 px-2 py-0.5 rounded-md">
                                    <Text className="text-[9px] font-montBlack text-emerald-400 uppercase">
                                      {t('deals.best_price', { defaultValue: 'Best Price' })}
                                    </Text>
                                  </View>
                                )}
                              </View>

                              <View className="flex-row items-center gap-3">
                                <View className="items-end">
                                  <Text className="text-sm font-montBlack text-emerald-500">
                                    ${compPriceNum.toFixed(2)}
                                  </Text>
                                  {compLocalPrice && (
                                    <Text className="text-[9px] font-mont text-zinc-400 dark:text-zinc-500">
                                      {compLocalPrice}
                                    </Text>
                                  )}
                                </View>
                                <Pressable
                                  onPress={() =>
                                    handleOpenDealLink(
                                      `https://www.cheapshark.com/redirect?dealID=${comp.dealID}`
                                    )
                                  }
                                  hitSlop={6}
                                  style={{
                                    backgroundColor: accent.tintBg,
                                    borderColor: accent.primary,
                                    borderWidth: 1,
                                  }}
                                  className="px-3.5 py-1.5 rounded-lg active:opacity-60"
                                >
                                  <Text
                                    style={{ color: isDark ? accent.iconDark : accent.iconLight }}
                                    className="text-[11px] font-montBold"
                                  >
                                    {t('deals.view', { defaultValue: 'View' })}
                                  </Text>
                                </Pressable>
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    ) : null}
                  </View>
                </ScrollView>

                <View
                  style={{
                    borderTopWidth: 1,
                    borderColor: adaptiveBorderColor,
                    paddingBottom: Platform.OS === 'ios' ? 30 : 15,
                    backgroundColor: modalBgColor,
                  }}
                  className="flex-row items-center gap-3 px-5 pt-3.5"
                >
                  <View className="flex-row items-center gap-3">
                    <FavoriteButton
                      isSaved={localIsSaved}
                      onToggle={() => handleToggleSave(selectedItem)}
                      cardBgColor={cardBgColor}
                      inactiveColor={iconColor}
                    />

                    <Pressable
                      onPress={() => handleShare(selectedItem)}
                      hitSlop={10}
                      style={{ backgroundColor: iconBtnBg, borderColor: iconBtnBorder }}
                      className="p-2.5 rounded-xl border active:opacity-60"
                    >
                      <ShareIcon size="16" color={iconColor} variant="Outline" />
                    </Pressable>
                  </View>

                  <Pressable
                    onPress={() => handleOpenDealLink()}
                    style={{ backgroundColor: accent.primary }}
                    className="flex-1 h-11 rounded-full flex-row items-center justify-center gap-2 active:opacity-85 shadow-lg"
                  >
                    <Gift size="16" color="#ffffff" variant="Broken" />
                    <ThemedText className="text-white font-montBlack text-xs uppercase tracking-wider">
                      {t('deals.claim', { defaultValue: 'Claim' })}
                    </ThemedText>
                  </Pressable>
                </View>
              </View>
            </Animated.View>
          </View>
        )}
      </Modal>
    </View>
  );
}