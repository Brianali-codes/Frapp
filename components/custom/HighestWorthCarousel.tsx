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
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { openDealLink } from '@/lib/openDealLink';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTranslation } from 'react-i18next';
import { ThemedText } from '@/components/ThemedText';
import { API_ENDPOINTS } from '@/constants/api';
import { Giveaway } from '@/types';
import { useCustomTheme } from '@/context/ThemeContext';
import ShareIcon from 'iconsax-react-nativejs/dist/cjs/Share';
import CalendarTick from 'iconsax-react-nativejs/dist/cjs/CalendarTick';
import Game from 'iconsax-react-nativejs/dist/cjs/Game';
import Gift from 'iconsax-react-nativejs/dist/cjs/Gift';
import InfoCircle from 'iconsax-react-nativejs/dist/cjs/InfoCircle';
import TimerStart from 'iconsax-react-nativejs/dist/cjs/TimerStart';
import Heart from 'iconsax-react-nativejs/dist/cjs/Heart';
import Star1 from 'iconsax-react-nativejs/dist/cjs/Star1';
import Shop from 'iconsax-react-nativejs/dist/cjs/Shop';
import Flash from 'iconsax-react-nativejs/dist/cjs/Flash';
import ArrowRight from 'iconsax-react-nativejs/dist/cjs/ArrowRight';

const POSTER_CARD_HEIGHT = 208;
const AUTOSCROLL_INTERVAL = 5000;
const HORIZONTAL_PADDING = 16; // Matches parent ScrollView px-4
const CARD_GAP = 12;
const PEEK_WIDTH = 18; // Subtle peek without squeezing the card width

// Sparkle Burst Particle Constants
const SPARKLE_COUNT = 6;
const SPARKLE_PARTICLES = Array.from({ length: SPARKLE_COUNT }).map((_, i) => {
  const angle = (i * 2 * Math.PI) / SPARKLE_COUNT;
  return {
    x: Math.cos(angle) * 24,
    y: Math.sin(angle) * 24,
  };
});

// GamerPower Native Platform Icon Dictionary
const GAMERPOWER_PLATFORMS_MAP: Record<string, { name: string; icon: string }> = {
  steam: { name: 'Steam', icon: 'https://www.svgrepo.com/show/452107/steam.svg' },
  'epic-games-store': { name: 'Epic Games', icon: 'https://www.cheapshark.com/img/stores/icons/24.png' },
  'epic games': { name: 'Epic Games', icon: 'https://www.cheapshark.com/img/stores/icons/24.png' },
  epic: { name: 'Epic Games', icon: 'https://www.cheapshark.com/img/stores/icons/24.png' },
  gog: { name: 'GOG', icon: 'https://www.cheapshark.com/img/stores/icons/6.png' },
  ubisoft: { name: 'Ubisoft', icon: 'https://www.cheapshark.com/img/stores/icons/13.png' },
  uplay: { name: 'Ubisoft', icon: 'https://www.cheapshark.com/img/stores/icons/13.png' },
  origin: { name: 'EA Play', icon: 'https://www.cheapshark.com/img/stores/icons/7.png' },
  ea: { name: 'EA Play', icon: 'https://www.cheapshark.com/img/stores/icons/7.png' },
  'itch.io': { name: 'itch.io', icon: 'https://www.svgrepo.com/show/452232/itch-io.svg' },
  itchio: { name: 'itch.io', icon: 'https://www.svgrepo.com/show/452232/itch-io.svg' },
  ps5: { name: 'PS5', icon: 'https://www.svgrepo.com/show/452087/playstation.svg' },
  ps4: { name: 'PS4', icon: 'https://www.svgrepo.com/show/452087/playstation.svg' },
  playstation: { name: 'PlayStation', icon: 'https://www.svgrepo.com/show/452087/playstation.svg' },
  'xbox-series-xs': { name: 'Xbox Series', icon: 'https://www.svgrepo.com/show/303368/xbox-9-logo.svg' },
  'xbox-one': { name: 'Xbox One', icon: 'https://www.svgrepo.com/show/452137/xbox.svg' },
  xbox: { name: 'Xbox', icon: 'https://www.svgrepo.com/show/452137/xbox.svg' },
  switch: { name: 'Switch', icon: 'https://www.svgrepo.com/show/388137/nintendo-switch.svg' },
  android: { name: 'Android', icon: 'https://www.svgrepo.com/show/475427/android.svg' },
  ios: { name: 'iOS', icon: 'https://www.svgrepo.com/show/494331/apple-round.svg' },
  'drm-free': { name: 'DRM-Free', icon: 'https://www.svgrepo.com/show/477064/unlock.svg' },
  pc: { name: 'PC', icon: 'https://www.svgrepo.com/show/382713/windows-applications.svg' },
};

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

  return compiledMap;
};

interface FavoriteButtonProps {
  isSaved: boolean;
  onToggle: () => void;
  containerStyle?: any;
  className?: string;
  iconSize?: string;
  inactiveColor?: string;
  hitSlop?: number | { top?: number; bottom?: number; left?: number; right?: number };
}

function FavoriteButton({
  isSaved,
  onToggle,
  containerStyle,
  className,
  iconSize = '18',
  inactiveColor,
  hitSlop,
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
        hitSlop={hitSlop}
        style={containerStyle}
        className={className}
      >
        <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
          <Heart
            size={iconSize}
            color={isSaved ? '#22c55e' : inactiveColor}
            variant={isSaved ? 'Bold' : 'Outline'}
          />
        </Animated.View>
      </Pressable>
    </View>
  );
}

interface HighestWorthCarouselProps {
  onClaimPress?: (item: Giveaway) => void;
}

export default function HighestWorthCarousel({ onClaimPress }: HighestWorthCarouselProps) {
  const { t } = useTranslation();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const [items, setItems] = useState<Giveaway[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Giveaway | null>(null);
  const [localIsSaved, setLocalIsSaved] = useState(false);
  const [storeMap, setStoreMap] = useState<Record<string, StoreMeta>>(storeMetadataCache || {});
  const [viewportWidth, setViewportWidth] = useState(0);
  const [timerResetTick, setTimerResetTick] = useState(0);

  const carouselRef = useRef<any>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const activeIndexRef = useRef(0);
  const isDraggingRef = useRef(false);
  const autoScrollTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const translateY = useRef(new Animated.Value(0)).current;
  const claimScale = useRef(new Animated.Value(1)).current;

  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isExpired: boolean;
  } | null>(null);

  const { themeMode, amoledEnabled, accent } = useCustomTheme();
  const isDark = themeMode === 'dark';

  const cardBgColor = isDark ? (amoledEnabled ? '#111114' : '#2c2c35') : '#f1f2f6';
  const modalBgColor = isDark ? (amoledEnabled ? '#0e0e11' : '#1e1e24') : '#ffffff';
  const adaptiveBorderColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.14)';
  const placeholderBg = isDark ? '#27272a' : '#e4e4e7';
  const iconColor = isDark ? accent.iconDark : accent.iconLight;
  const iconBtnBg = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.03)';
  const iconBtnBorder = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';

  const padZero = (n: number) => String(n).padStart(2, '0');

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

  // Sync scroll offset if screen dimensions change (rotation / resize)
  useEffect(() => {
    if (items.length > 0 && activeIndexRef.current > 0) {
      const targetX = Math.min(activeIndexRef.current * snapInterval, maxOffset);
      scrollToOffset(targetX, false);
    }
  }, [snapInterval, maxOffset, items.length, scrollToOffset]);

  // Load store metadata for store logos and names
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

  // Helper to retrieve resolved Store Name & Icon
  const getStoreMeta = (item: Giveaway | null): StoreMeta | null => {
    if (!item) return null;
    const rawTarget = (item.platforms || item.platform || (item as any).storeID || '')
      .toString()
      .trim()
      .toLowerCase();
    if (!rawTarget) return null;

    for (const key of Object.keys(GAMERPOWER_PLATFORMS_MAP)) {
      if (rawTarget === key || rawTarget.includes(key)) {
        return GAMERPOWER_PLATFORMS_MAP[key];
      }
    }

    if (storeMap[rawTarget]) return storeMap[rawTarget];

    for (const key of Object.keys(storeMap)) {
      if (key.length > 2 && rawTarget.includes(key)) {
        return storeMap[key];
      }
    }

    return null;
  };

  // Reset drag animation whenever modal visibility changes
  useEffect(() => {
    if (modalVisible) {
      translateY.setValue(0);
    }
  }, [modalVisible, translateY]);

  // Real-time tick timer calculating remaining duration down to seconds
  useEffect(() => {
    if (!selectedItem?.end_date || selectedItem.end_date === 'N/A') {
      setTimeLeft(null);
      return;
    }

    const parsedDate = Date.parse(selectedItem.end_date);
    if (isNaN(parsedDate)) {
      setTimeLeft(null);
      return;
    }

    const updateCountdown = () => {
      const now = Date.now();
      const diff = parsedDate - now;

      if (diff <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true });
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const minutes = Math.floor((diff / (1000 * 60)) % 60);
      const seconds = Math.floor((diff / 1000) % 60);

      setTimeLeft({ days, hours, minutes, seconds, isExpired: false });
    };

    updateCountdown();
    const timerInterval = setInterval(updateCountdown, 1000);

    return () => clearInterval(timerInterval);
  }, [selectedItem?.end_date]);

  // Sync saved state from AsyncStorage whenever selectedItem changes
  useEffect(() => {
    if (!selectedItem) return;

    const checkSavedStatus = async () => {
      try {
        const stored = await AsyncStorage.getItem('saved_giveaways');
        if (stored) {
          const parsed: Giveaway[] = JSON.parse(stored);
          const exists = parsed.some((item) => item.id === selectedItem.id);
          setLocalIsSaved(exists);
        } else {
          setLocalIsSaved(false);
        }
      } catch (error) {
        console.error('Failed to read saved list in carousel modal:', error);
        setLocalIsSaved(false);
      }
    };

    checkSavedStatus();
  }, [selectedItem]);

  const handleToggleSave = async (item: Giveaway) => {
    const nextSavedState = !localIsSaved;
    setLocalIsSaved(nextSavedState);

    try {
      const stored = await AsyncStorage.getItem('saved_giveaways');
      let parsed: Giveaway[] = stored ? JSON.parse(stored) : [];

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

  const handleClaimPressIn = () => {
    Animated.spring(claimScale, {
      toValue: 0.93,
      useNativeDriver: true,
      speed: 50,
      bounciness: 4,
    }).start();
  };

  const handleClaimPressOut = () => {
    Animated.spring(claimScale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 25,
      bounciness: 8,
    }).start();
  };

  useEffect(() => {
    const fetchTopWorth = async () => {
      try {
        const response = await fetch(API_ENDPOINTS.HighestWorth);
        if (!response.ok) throw new Error();
        const data: Giveaway[] = await response.json();
        if (Array.isArray(data)) {
          setItems(data.slice(0, 5));
        }
      } catch (error) {
        console.error("Couldn't sync carousel assets:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchTopWorth();
  }, []);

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

  const handleCardPress = (item: Giveaway) => {
    setSelectedItem(item);
    setModalVisible(true);
  };

  const handleOpenClaimSite = async (item: Giveaway) => {
    onClaimPress?.(item);
    const targetUrl = item.open_giveaway_url || item.open_giveaway || item.game_url;
    await openDealLink(targetUrl, isDark);
  };

  const handleShare = async (item: Giveaway) => {
    const targetUrl = item.open_giveaway_url || item.open_giveaway || item.game_url;
    if (!targetUrl) return;
    try {
      const worthVal = item.worth || 'N/A';
      const plainSavedVal = worthVal.replace(/[^0-9.]/g, '');
      const meta = getStoreMeta(item);
      const platformName = meta?.name || item.platform || item.platforms || 'PC';

      const shareMessage = t('deals.share_message', {
        title: item.title,
        price: t('deals.free_uppercase'),
        saved: plainSavedVal || '0',
        platform: platformName,
        url: targetUrl,
      });

      await Share.share({
        message: shareMessage,
        title: item.title,
      });
    } catch (error) {
      console.error('Error sharing giveaway:', error);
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
            toValue: windowHeight * 0.7,
            duration: 220,
            useNativeDriver: true,
          }).start(() => {
            setModalVisible(false);
            setSelectedItem(null);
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

  const selectedStoreMeta = getStoreMeta(selectedItem);
  const selectedDisplayPlatform =
    selectedStoreMeta?.name ||
    selectedItem?.platform ||
    selectedItem?.platforms ||
    t('deals.store', 'Digital Store');
  const selectedStoreIcon = selectedStoreMeta?.icon || null;

  const shadowStyle = Platform.select({
    ios: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: isDark ? 4 : 6 },
      shadowOpacity: isDark ? 0.28 : 0.09,
      shadowRadius: isDark ? 8 : 12,
    },
    android: { elevation: isDark ? 3 : 4 },
  });

  const selectedItemWorth = selectedItem?.worth || 'N/A';
  const selectedItemHasWorth =
    selectedItemWorth !== 'N/A' && selectedItemWorth !== '0' && selectedItemWorth !== '$0.00';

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
        {items.map((item, rankIndex) => {
          const meta = getStoreMeta(item);
          const platform =
            meta?.name || item.platform || item.platforms || t('deals.store', 'Digital Store');
          const storeIcon = meta?.icon || null;
          const worth = item.worth || 'N/A';
          const hasWorth = worth !== 'N/A' && worth !== '0' && worth !== '$0.00';
          const slideImageUri = item.thumbnail || item.image;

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
              key={item.id ?? rankIndex}
              style={{
                width: cardWidth,
                marginRight: rankIndex === items.length - 1 ? 0 : CARD_GAP,
                transform: [{ scale: cardScale }],
              }}
            >
              <Pressable
                onPress={() => handleCardPress(item)}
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
                  <View
                    style={{
                      backgroundColor: 'rgba(10, 10, 14, 0.42)',
                      borderColor: 'rgba(255, 255, 255, 0.2)',
                    }}
                    className="px-2.5 py-1.5 rounded-full border flex-row items-center gap-1 shrink-0"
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
                      TOP #{rankIndex + 1} VALUE
                    </Text>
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
                        style={{ width: 13, height: 13 }}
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
                      {platform}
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

                  {/* Title + Slide Counter */}
                  <View className="flex-row items-center justify-between gap-2 mb-1.5">
                    <Text
                      numberOfLines={1}
                      className="text-white font-montBlack text-[15px] leading-snug tracking-tight flex-1"
                    >
                      {item.title}
                    </Text>
                    <Text className="text-[10px] font-montBold text-white/65 shrink-0">
                      {rankIndex + 1}/{items.length}
                    </Text>
                  </View>

                  {/* Price + Direct Claim Pill */}
                  <View className="flex-row items-center justify-between gap-2">
                    <View className="flex-row items-baseline gap-1.5">
                      <Text className="font-montBlack text-[15px] text-emerald-400 tracking-tight">
                        {t('deals.free_uppercase', 'FREE')}
                      </Text>
                      {hasWorth && (
                        <Text className="text-[11px] font-montBold line-through text-zinc-300/80">
                          {worth}
                        </Text>
                      )}
                    </View>

                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        handleOpenClaimSite(item);
                      }}
                      hitSlop={6}
                      style={{ backgroundColor: accent.primary }}
                      className="h-8 px-3.5 rounded-full flex-row items-center justify-center gap-1.5 active:opacity-85"
                    >
                      <Gift size="12" color="#ffffff" variant="Bold" />
                      <Text className="text-[10px] font-montBlack text-white uppercase tracking-wider">
                        {t('deals.claim', 'Claim')}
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

      {/* 70% HEIGHT INTERACTIVE DETAIL MODAL */}
      <Modal
        visible={modalVisible && !!selectedItem}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setModalVisible(false);
          setSelectedItem(null);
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
              }}
            />

            <Animated.View
              style={{
                height: windowHeight * 0.7,
                backgroundColor: modalBgColor,
                borderTopLeftRadius: 32,
                borderTopRightRadius: 32,
                overflow: 'hidden',
                transform: [{ translateY }],
              }}
              className="w-full flex-col shadow-2xl"
            >
              <View {...panResponder.panHandlers} className="w-full h-[35%] relative bg-zinc-950">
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

                {/* MODAL HEADER STORE ICON BADGE */}
                <View
                  style={{ borderColor: accent.tintBg, borderWidth: 1 }}
                  className="absolute bottom-3 left-4 bg-neutral-900/90 px-2.5 py-1 rounded-lg flex-row items-center gap-2"
                >
                  {selectedStoreIcon ? (
                    <Image
                      source={{ uri: selectedStoreIcon }}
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
                    {selectedDisplayPlatform}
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
                      {selectedItem.type || 'Free Game Loot'}
                    </ThemedText>

                    <View className="flex-row items-center gap-2">
                      {selectedItemHasWorth && (
                        <Text className="text-[11px] font-montBold line-through text-zinc-400 dark:text-zinc-500">
                          {selectedItemWorth}
                        </Text>
                      )}
                      <View className="bg-emerald-500/10 dark:bg-emerald-500/20 px-2 py-0.5 rounded-lg">
                        <ThemedText className="text-emerald-500 font-montBlack text-xs">
                          {t('deals.free_uppercase')}
                        </ThemedText>
                      </View>
                    </View>
                  </View>

                  <ThemedText className="font-montBlack text-xl tracking-tight mb-3 leading-tight">
                    {selectedItem.title}
                  </ThemedText>

                  <View className="flex-row flex-wrap gap-2 mb-4">
                    {selectedItem.status && (
                      <View
                        style={{ backgroundColor: cardBgColor }}
                        className="px-2.5 py-1 rounded-xl flex-row items-center gap-1.5"
                      >
                        <View className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        <ThemedText className="text-[10px] font-montBold opacity-85 uppercase tracking-wide">
                          {selectedItem.status}
                        </ThemedText>
                      </View>
                    )}

                    {timeLeft ? (
                      <View
                        style={{ backgroundColor: cardBgColor }}
                        className="px-2.5 py-1 rounded-xl flex-row items-center gap-1.5"
                      >
                        <TimerStart
                          size="12"
                          color={timeLeft.isExpired ? '#f43f5e' : '#e11d48'}
                          variant="Outline"
                        />
                        <ThemedText
                          className={`text-[10px] font-montBold ${timeLeft.isExpired
                            ? 'text-rose-500'
                            : 'text-rose-500 dark:text-rose-400'
                            }`}
                        >
                          {timeLeft.isExpired
                            ? 'Expired'
                            : `${timeLeft.days > 0 ? `${timeLeft.days}d ` : ''}${padZero(timeLeft.hours)}h ${padZero(timeLeft.minutes)}m ${padZero(timeLeft.seconds)}s left`}
                        </ThemedText>
                      </View>
                    ) : (
                      <View
                        style={{ backgroundColor: cardBgColor }}
                        className="px-2.5 py-1 rounded-xl flex-row items-center gap-1.5"
                      >
                        <CalendarTick size="12" color={iconColor} variant="Outline" />
                        <ThemedText className="text-[10px] font-montBold opacity-85">
                          {selectedItem.end_date && selectedItem.end_date !== 'N/A'
                            ? selectedItem.end_date
                            : 'Limited Time'}
                        </ThemedText>
                      </View>
                    )}

                    {selectedItem.keys_left && selectedItem.keys_left !== 'N/A' && (
                      <View
                        style={{ backgroundColor: cardBgColor }}
                        className="px-2.5 py-1 rounded-xl flex-row items-center gap-1.5"
                      >
                        <InfoCircle size="12" color={iconColor} variant="Outline" />
                        <ThemedText className="text-[10px] font-montBold opacity-85">
                          Keys Left: {selectedItem.keys_left}
                        </ThemedText>
                      </View>
                    )}
                  </View>

                  <ThemedText className="font-mont text-[12px] leading-relaxed opacity-80 mb-4">
                    {selectedItem.description || t('deals.no_description')}
                  </ThemedText>

                  {selectedItem.instructions ? (
                    <View style={{ backgroundColor: cardBgColor }} className="rounded-xl p-3 mb-2">
                      <ThemedText
                        style={{ color: accent.soft }}
                        className="font-montBold text-[11px] mb-1"
                      >
                        {t('giveaways.tracking.instructions_title')}
                      </ThemedText>
                      <ThemedText className="font-mont text-[10px] leading-relaxed opacity-85">
                        {selectedItem.instructions}
                      </ThemedText>
                    </View>
                  ) : (
                    selectedItemHasWorth && (
                      <View style={{ backgroundColor: cardBgColor }} className="rounded-xl p-3 mb-2">
                        <ThemedText
                          style={{ color: accent.soft }}
                          className="font-montBold text-[11px] mb-1"
                        >
                          {t('deals.breakdown_title')}
                        </ThemedText>
                        <ThemedText className="font-mont text-[10px] leading-relaxed opacity-85">
                          {t('deals.breakdown_body', {
                            saved: selectedItemWorth,
                            original: selectedItemWorth,
                            percent: '100',
                          })}
                        </ThemedText>
                      </View>
                    )
                  )}
                </ScrollView>

                {/* Bottom Sticky Action Bar */}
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
                      containerStyle={{ backgroundColor: cardBgColor }}
                      className="w-11 h-11 rounded-2xl flex-row items-center justify-center active:opacity-75"
                      iconSize="18"
                      inactiveColor={iconColor}
                    />

                    <Pressable
                      onPress={() => handleShare(selectedItem)}
                      hitSlop={10}
                      style={{ backgroundColor: iconBtnBg, borderColor: iconBtnBorder }}
                      className="p-2.5 rounded-xl border active:opacity-60"
                    >
                      <ShareIcon size="16" color={iconColor} variant="Broken" />
                    </Pressable>
                  </View>

                  <Animated.View style={{ flex: 1, transform: [{ scale: claimScale }] }}>
                    <Pressable
                      onPressIn={handleClaimPressIn}
                      onPressOut={handleClaimPressOut}
                      onPress={() => handleOpenClaimSite(selectedItem)}
                      style={{ backgroundColor: accent.primary }}
                      className="w-full h-11 rounded-full flex-row items-center justify-center gap-2 shadow-lg"
                    >
                      <Gift size="16" color="#ffffff" variant="Broken" />
                      <ThemedText className="text-white font-montBlack text-xs uppercase tracking-wider">
                        {t('deals.claim')}
                      </ThemedText>
                    </Pressable>
                  </Animated.View>
                </View>
              </View>
            </Animated.View>
          </View>
        )}
      </Modal>
    </View>
  );
}