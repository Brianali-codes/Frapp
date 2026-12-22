import { useFocusEffect } from 'expo-router';
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Platform,
  Pressable,
  Share,
  Text,
  TextInput,
  Modal,
  ScrollView,
  Dimensions,
  PanResponder,
  Animated,
  ActivityIndicator,
  KeyboardAvoidingView,
  Switch,
} from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import QuickContextMenu from '@/components/custom/QuickContextMenu';
import { openDealLink } from '@/lib/openDealLink';
import { useViewedItem } from '@/lib/viewedItems';
import { useCurrency } from '@/hooks/useCurrency';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTranslation } from 'react-i18next';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { FreeGiveaway } from '@/types';
import { useCustomTheme } from '@/context/ThemeContext';
import ArrowCircleRight from 'iconsax-react-nativejs/dist/cjs/ArrowCircleRight';
import ExportSquare from 'iconsax-react-nativejs/dist/cjs/ExportSquare';
import ShareIcon from 'iconsax-react-nativejs/dist/cjs/Share';
import Star1 from 'iconsax-react-nativejs/dist/cjs/Star1';
import Game from 'iconsax-react-nativejs/dist/cjs/Game';
import Gift from 'iconsax-react-nativejs/dist/cjs/Gift';
import Heart from 'iconsax-react-nativejs/dist/cjs/Heart';
import Shop from 'iconsax-react-nativejs/dist/cjs/Shop';
import TrendDown from 'iconsax-react-nativejs/dist/cjs/TrendDown';
import Notification from 'iconsax-react-nativejs/dist/cjs/Notification';
import Trash from 'iconsax-react-nativejs/dist/cjs/Trash';
import Sms from 'iconsax-react-nativejs/dist/cjs/Sms';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

export type DealCardVariant = 'poster' | 'normal' | 'compact' | 'minimal';

const ALERTS_STORAGE_KEY = '@frapp_price_alerts';
const ALERT_EMAIL_STORAGE_KEY = '@frapp_alert_email';

// Smooth zero-dependency exponential vignette stops for Poster cards
const POSTER_SCRIM_STOPS: { height: `${number}%`; opacity: number }[] = [
  { height: '72%', opacity: 0.05 },
  { height: '62%', opacity: 0.1 },
  { height: '52%', opacity: 0.16 },
  { height: '42%', opacity: 0.24 },
  { height: '32%', opacity: 0.34 },
  { height: '22%', opacity: 0.48 },
  { height: '13%', opacity: 0.62 },
];

// Animated Favorite Button Component with Sparkle Burst
const SPARKLE_COUNT = 6;
const SPARKLE_PARTICLES = Array.from({ length: SPARKLE_COUNT }).map((_, i) => {
  const angle = (i * 2 * Math.PI) / SPARKLE_COUNT;
  return {
    x: Math.cos(angle) * 24,
    y: Math.sin(angle) * 24,
  };
});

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

// Zero-dependency Interactive Price Slider
interface PriceSliderProps {
  min: number;
  max: number;
  value: number;
  onChange: (val: number) => void;
  isDark: boolean;
  accentPrimary: string;
  accentSoft: string;
}

function PriceSlider({
  min,
  max,
  value,
  onChange,
  isDark,
  accentPrimary,
  accentSoft,
}: PriceSliderProps) {
  const trackWidthRef = useRef(0);
  const safeMax = Math.max(max, min + 0.5);
  const clampedValue = Math.min(safeMax, Math.max(min, value));
  const ratio = (clampedValue - min) / (safeMax - min);

  const updateFromLocationX = (locationX: number) => {
    const width = trackWidthRef.current;
    if (width <= 0) return;
    const pct = Math.min(1, Math.max(0, locationX / width));
    const raw = min + pct * (safeMax - min);
    const snapped = pct <= 0.01 ? min : pct >= 0.99 ? safeMax : Math.round(raw * 4) / 4;
    onChange(Number(snapped.toFixed(2)));
  };

  const sliderPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        updateFromLocationX(evt.nativeEvent.locationX);
      },
      onPanResponderMove: (evt) => {
        updateFromLocationX(evt.nativeEvent.locationX);
      },
    })
  ).current;

  return (
    <View className="w-full py-2">
      <View
        onLayout={(e) => {
          trackWidthRef.current = e.nativeEvent.layout.width;
        }}
        {...sliderPanResponder.panHandlers}
        className="w-full h-9 justify-center"
      >
        <View
          style={{
            backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)',
          }}
          className="w-full h-2 rounded-full overflow-hidden"
        >
          <View
            style={{ width: `${ratio * 100}%`, backgroundColor: accentPrimary }}
            className="h-full rounded-full"
          />
        </View>

        <View
          pointerEvents="none"
          style={{
            left: `${ratio * 100}%`,
            marginLeft: -12,
            backgroundColor: accentSoft,
            borderColor: isDark ? '#1e1e24' : '#ffffff',
            borderWidth: 3,
          }}
          className="absolute w-6 h-6 rounded-full shadow-md"
        />
      </View>

      <View className="flex-row items-center justify-between mt-0.5">
        <ThemedText className="text-[10px] font-montBold opacity-55">
          ${min.toFixed(2)}
        </ThemedText>
        <ThemedText className="text-[10px] font-montBold opacity-55">
          ${safeMax.toFixed(2)}
        </ThemedText>
      </View>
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
  gameID?: string;
  metacriticScore?: string;
  steamRatingPercent?: string;
  steamRatingText?: string;
  steamRatingCount?: string;
  otherStores?: StoreDealComparison[];
  cheapestPriceEver?: CheapestPriceEver;
}

interface PriceAlertRecord {
  id: string;
  gameID?: string;
  title: string;
  targetPrice: number;
  initialPrice: number;
  email?: string;
  thumbnail?: string;
  createdAt: number;
}

interface DealItemProps {
  giveaway: FreeGiveaway;
  variant?: DealCardVariant;
  ctaText?: string;
  isSaved?: boolean;
  onToggleSave?: () => void;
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
    gog: 'gog',
    ubisoft: 'ubisoft connect',
    uplay: 'ubisoft connect',
    origin: 'ea play',
    ea: 'ea play',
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

export default function DealItem({
  giveaway,
  variant = 'normal',
  ctaText,
  isSaved: externalIsSaved,
  onToggleSave: externalOnToggleSave,
}: DealItemProps) {
  const { themeMode, amoledEnabled, accent } = useCustomTheme();
  const { t } = useTranslation();
  const { formatSecondary } = useCurrency();

  const [modalVisible, setModalVisible] = useState(false);
  const [contextMenuVisible, setContextMenuVisible] = useState(false);

  const handleLongPressCard = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      // No-op on unsupported devices
    }
    setContextMenuVisible(true);
  };

  const [internalIsSaved, setInternalIsSaved] = useState(false);
  const [storeMap, setStoreMap] = useState<Record<string, StoreMeta>>(storeMetadataCache || {});
  const [extendedData, setExtendedData] = useState<ExtendedDealData | null>(null);
  const [loadingExtended, setLoadingExtended] = useState(false);

  // Price Alert state
  const [existingAlert, setExistingAlert] = useState<PriceAlertRecord | null>(null);
  const [alertSheetVisible, setAlertSheetVisible] = useState(false);
  const [targetPrice, setTargetPrice] = useState<number>(0);
  const [useEmailAlert, setUseEmailAlert] = useState(false);
  const [alertEmail, setAlertEmail] = useState('');
  const [savingAlert, setSavingAlert] = useState(false);
  const [alertStatusMsg, setAlertStatusMsg] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);

  const isSaved = externalIsSaved !== undefined ? externalIsSaved : internalIsSaved;
  const translateY = useRef(new Animated.Value(0)).current;
  const claimScale = useRef(new Animated.Value(1)).current;

  const resolvedCtaText = ctaText || t('deals.claim', 'Claim');
  const { isViewed, markViewed } = useViewedItem(giveaway.id);

  const handleOpenModal = () => {
    markViewed();
    setModalVisible(true);
  };

  const isDark = themeMode === 'dark';
  const isPoster = variant === 'poster';
  const isCompact = variant === 'compact';
  const isMinimal = variant === 'minimal';

  const cardBgColor = isDark ? (amoledEnabled ? '#111114' : '#2c2c35') : '#f1f2f6';
  const modalBgColor = isDark ? (amoledEnabled ? '#0e0e11' : '#1e1e24') : '#ffffff';
  const minimalBgColor = isDark ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.02)';

  const adaptiveBorderColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.14)';
  const posterRimBorder = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.12)';

  const iconBtnBg = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.03)';
  const iconBtnBorder = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';
  const iconColor = isDark ? accent.iconDark : accent.iconLight;

  useEffect(() => {
    if (modalVisible) {
      translateY.setValue(0);
    } else {
      setAlertSheetVisible(false);
      setAlertStatusMsg(null);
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

  useFocusEffect(
    useCallback(() => {
      if (externalIsSaved !== undefined) return;

      let isActive = true;

      const checkSavedStatus = async () => {
        try {
          const stored = await AsyncStorage.getItem('saved_giveaways');

          if (!isActive) return;

          if (stored) {
            const parsed: FreeGiveaway[] = JSON.parse(stored);
            const exists = parsed.some((item) => item.id === giveaway.id);
            setInternalIsSaved(exists);
          } else {
            setInternalIsSaved(false);
          }
        } catch (error) {
          console.error('Failed to read saved list:', error);
        }
      };

      checkSavedStatus();

      return () => {
        isActive = false;
      };
    }, [giveaway.id, externalIsSaved])
  );

  // Load existing price alert and remembered email when modal opens
  useEffect(() => {
    if (!modalVisible) return;

    let isMounted = true;
    const loadAlertState = async () => {
      try {
        const [rawAlerts, savedEmail] = await Promise.all([
          AsyncStorage.getItem(ALERTS_STORAGE_KEY),
          AsyncStorage.getItem(ALERT_EMAIL_STORAGE_KEY),
        ]);

        if (!isMounted) return;

        if (savedEmail) {
          setAlertEmail(savedEmail);
        }

        if (rawAlerts) {
          const parsed: PriceAlertRecord[] = JSON.parse(rawAlerts);
          const dealKey = String(giveaway.id);
          const match = parsed.find(
            (a) => a.id === dealKey || (extendedData?.gameID && a.gameID === extendedData.gameID)
          );
          setExistingAlert(match || null);
          if (match?.email) {
            setAlertEmail(match.email);
            setUseEmailAlert(true);
          }
        } else {
          setExistingAlert(null);
        }
      } catch (error) {
        console.warn('Failed to load price alert state:', error);
      }
    };

    loadAlertState();
    return () => {
      isMounted = false;
    };
  }, [modalVisible, giveaway.id, extendedData?.gameID]);

  useEffect(() => {
    if (!modalVisible) return;

    let isMounted = true;
    const fetchCheapSharkExtendedMetrics = async () => {
      setLoadingExtended(true);
      try {
        const headers = {
          Accept: 'application/json',
          'User-Agent': 'GameDealsApp/1.0',
        };
        const rawTitle = giveaway.title || '';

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
            gameID,
            metacriticScore: metacritic,
            steamRatingPercent: steamPercent,
            steamRatingText: steamText,
            otherStores: comparisons,
            cheapestPriceEver: cheapestEver,
          });
        }
      } catch (error) {
        console.warn('Extended metrics fetch failed:', error);
      } finally {
        if (isMounted) setLoadingExtended(false);
      }
    };

    fetchCheapSharkExtendedMetrics();
    return () => {
      isMounted = false;
    };
  }, [modalVisible, giveaway.title]);

  const handleToggleSave = async () => {
    if (externalOnToggleSave) {
      externalOnToggleSave();
      return;
    }

    try {
      const stored = await AsyncStorage.getItem('saved_giveaways');
      let parsed: FreeGiveaway[] = stored ? JSON.parse(stored) : [];

      if (isSaved) {
        parsed = parsed.filter((item) => item.id !== giveaway.id);
        setInternalIsSaved(false);
      } else {
        parsed.push(giveaway);
        setInternalIsSaved(true);
      }

      await AsyncStorage.setItem('saved_giveaways', JSON.stringify(parsed));
    } catch (error) {
      console.error('Error modifying saved list:', error);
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

  const getStoreMeta = (): StoreMeta | null => {
    const rawTarget = (giveaway.storeID || giveaway.platform || '').toString().trim().toLowerCase();
    if (!rawTarget) return null;

    if (storeMap[rawTarget]) return storeMap[rawTarget];

    for (const key of Object.keys(storeMap)) {
      if (key.length > 2 && rawTarget.includes(key)) {
        return storeMap[key];
      }
    }

    return null;
  };

  const storeMetaInfo = getStoreMeta();
  const displayPlatform =
    storeMetaInfo?.name ||
    (giveaway.platform && !/^\d+$/.test(giveaway.platform)
      ? giveaway.platform
      : t('deals.store', 'Store'));
  const currentStoreIcon = storeMetaInfo?.icon || null;

  const salePriceNum = Number.isNaN(parseFloat(giveaway.salePrice || '0'))
    ? 0
    : parseFloat(giveaway.salePrice || '0');
  const normalPriceNum = Number.isNaN(parseFloat(giveaway.normalPrice || '0'))
    ? 0
    : parseFloat(giveaway.normalPrice || '0');
  const isFree = salePriceNum === 0;

  const totalCashSaved = Math.max(0, normalPriceNum - salePriceNum).toFixed(2);
  const hasValidPrice =
    Boolean(giveaway.normalPrice) && normalPriceNum > salePriceNum && parseFloat(totalCashSaved) > 0;
  const savingsPercent = giveaway.savings
    ? Math.round(parseFloat(giveaway.savings))
    : hasValidPrice && normalPriceNum > 0
      ? Math.round(((normalPriceNum - salePriceNum) / normalPriceNum) * 100)
      : 0;

  const lowestPriceEverVal = extendedData?.cheapestPriceEver?.price
    ? parseFloat(extendedData.cheapestPriceEver.price)
    : null;
  const isAllTimeLow = lowestPriceEverVal !== null && salePriceNum <= lowestPriceEverVal;
  const lowestPriceEverDate = extendedData?.cheapestPriceEver?.date
    ? new Date(extendedData.cheapestPriceEver.date * 1000).toLocaleDateString()
    : null;

  const localSalePrice = !isFree ? formatSecondary(salePriceNum) : null;
  const localLowestPrice = lowestPriceEverVal !== null ? formatSecondary(lowestPriceEverVal) : null;
  const localTargetPrice = formatSecondary(targetPrice);

  const imageUri = giveaway.image || giveaway.thumbnail;

  const openAlertSheet = () => {
    const initialTarget = existingAlert
      ? existingAlert.targetPrice
      : Number(Math.max(0.5, salePriceNum * 0.75).toFixed(2));
    setTargetPrice(Math.min(salePriceNum, initialTarget));
    setUseEmailAlert(Boolean(existingAlert?.email || alertEmail));
    setAlertStatusMsg(null);
    setAlertSheetVisible(true);
  };

  const handleSavePriceAlert = async () => {
    setAlertStatusMsg(null);
    const trimmedEmail = alertEmail.trim();
    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);

    if (useEmailAlert && !isValidEmail) {
      setAlertStatusMsg({
        type: 'error',
        text: t('deals.invalid_email', 'Please enter a valid email address.'),
      });
      return;
    }

    setSavingAlert(true);
    try {
      let emailSynced = false;

      if (useEmailAlert && trimmedEmail) {
        await AsyncStorage.setItem(ALERT_EMAIL_STORAGE_KEY, trimmedEmail);

        if (extendedData?.gameID) {
          const alertUrl = `https://www.cheapshark.com/api/1.0/alerts?action=set&email=${encodeURIComponent(
            trimmedEmail
          )}&gameID=${encodeURIComponent(extendedData.gameID)}&price=${targetPrice.toFixed(2)}`;

          const res = await fetch(alertUrl, {
            headers: {
              Accept: 'application/json',
              'User-Agent': 'GameDealsApp/1.0',
            },
          });
          const body = await res.text();
          emailSynced = res.ok && body.trim() === 'true';
        }
      }

      const rawAlerts = await AsyncStorage.getItem(ALERTS_STORAGE_KEY);
      const parsed: PriceAlertRecord[] = rawAlerts ? JSON.parse(rawAlerts) : [];
      const dealKey = String(giveaway.id);

      const filtered = parsed.filter(
        (a) => a.id !== dealKey && (!extendedData?.gameID || a.gameID !== extendedData.gameID)
      );

      const newAlert: PriceAlertRecord = {
        id: dealKey,
        gameID: extendedData?.gameID,
        title: giveaway.title,
        targetPrice,
        initialPrice: salePriceNum,
        email: useEmailAlert ? trimmedEmail : undefined,
        thumbnail: giveaway.thumbnail || giveaway.image,
        createdAt: Date.now(),
      };

      filtered.push(newAlert);
      await AsyncStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(filtered));
      setExistingAlert(newAlert);

      setAlertStatusMsg({
        type: 'success',
        text: emailSynced
          ? t('deals.alert_email_saved', 'Alert set! You will be notified in-app and via email.')
          : t('deals.alert_local_saved', 'Price alert saved on this device!'),
      });

      setTimeout(() => {
        setAlertSheetVisible(false);
        setAlertStatusMsg(null);
      }, 900);
    } catch (error) {
      console.error('Failed to save price alert:', error);
      setAlertStatusMsg({
        type: 'error',
        text: t('deals.alert_error', 'Could not save alert. Please try again.'),
      });
    } finally {
      setSavingAlert(false);
    }
  };

  const handleRemovePriceAlert = async () => {
    setSavingAlert(true);
    try {
      if (existingAlert?.email && existingAlert?.gameID) {
        await fetch(
          `https://www.cheapshark.com/api/1.0/alerts?action=delete&email=${encodeURIComponent(
            existingAlert.email
          )}&gameID=${encodeURIComponent(existingAlert.gameID)}`,
          {
            headers: {
              Accept: 'application/json',
              'User-Agent': 'GameDealsApp/1.0',
            },
          }
        ).catch(() => {});
      }

      const rawAlerts = await AsyncStorage.getItem(ALERTS_STORAGE_KEY);
      if (rawAlerts) {
        const parsed: PriceAlertRecord[] = JSON.parse(rawAlerts);
        const dealKey = String(giveaway.id);
        const filtered = parsed.filter(
          (a) => a.id !== dealKey && (!extendedData?.gameID || a.gameID !== extendedData.gameID)
        );
        await AsyncStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(filtered));
      }

      setExistingAlert(null);
      setAlertSheetVisible(false);
    } catch (error) {
      console.error('Failed to remove price alert:', error);
    } finally {
      setSavingAlert(false);
    }
  };

  const handleOpenClaimSite = async (customUrl?: string) => {
    markViewed();
    const targetUrl = customUrl || giveaway.open_giveaway_url || giveaway.game_url;
    await openDealLink(targetUrl, isDark);
  };

  const handleShare = async () => {
    const targetUrl = giveaway.open_giveaway_url || giveaway.game_url;
    if (!targetUrl) return;
    try {
      const localizedPriceText = isFree ? t('deals.free_uppercase', 'FREE') : `$${salePriceNum}`;
      const shareMessage = t('deals.share_message', {
        defaultValue: `🔥 Game Deal Alert: {{title}} is on sale for {{price}} (Saved \${{saved}}) at {{platform}}!\nGet it here: {{url}}`,
        title: giveaway.title,
        price: localizedPriceText,
        saved: totalCashSaved,
        platform: displayPlatform,
        url: targetUrl,
      });

      await Share.share({
        message: shareMessage,
        title: giveaway.title,
      });
    } catch (error) {
      console.error('Error sharing link profile layer:', error);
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
            toValue: SCREEN_HEIGHT,
            duration: 200,
            useNativeDriver: true,
          }).start(() => {
            setModalVisible(false);
          });
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            friction: 7,
            tension: 40,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  const activeSteamPercent = extendedData?.steamRatingPercent || giveaway.steamRatingPercent;
  const activeSteamText = extendedData?.steamRatingText;
  const activeMetacritic = extendedData?.metacriticScore || (giveaway as any).metacriticScore;

  const targetDropPercent =
    salePriceNum > 0
      ? Math.max(0, Math.round(((salePriceNum - targetPrice) / salePriceNum) * 100))
      : 0;

  const quickPresets = [
    { label: '-25%', value: Number(Math.max(0.5, salePriceNum * 0.75).toFixed(2)) },
    { label: '-50%', value: Number(Math.max(0.5, salePriceNum * 0.5).toFixed(2)) },
    ...(lowestPriceEverVal !== null && lowestPriceEverVal < salePriceNum
      ? [{ label: `Historic Low ($${lowestPriceEverVal.toFixed(2)})`, value: lowestPriceEverVal }]
      : []),
  ];

  return (
    <>
      {/* POSTER VARIANT (Mobile-First Full-Bleed Showcase) */}
      {isPoster && (
        <Pressable
          onPress={handleOpenModal}
          onLongPress={handleLongPressCard}
          delayLongPress={320}
          className="active:opacity-95"
        >
          <View
            key={giveaway.id}
            style={[
              {
                height: 238,
                borderRadius: 24,
                overflow: 'hidden',
                borderWidth: 1,
                borderColor: posterRimBorder,
                backgroundColor: '#101016',
                opacity: isViewed ? 0.68 : 1,
              },
              Platform.select({
                ios: {
                  shadowColor: '#000000',
                  shadowOffset: { width: 0, height: isDark ? 6 : 10 },
                  shadowOpacity: isDark ? 0.42 : 0.16,
                  shadowRadius: 14,
                },
                android: { elevation: isDark ? 5 : 6 },
              }),
            ]}
            className="w-full mb-4 relative"
          >
            {imageUri ? (
              <Image
                source={{ uri: imageUri }}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
              />
            ) : (
              <View className="w-full h-full items-center justify-center bg-zinc-900">
                <Game size="40" color={accent.primary} variant="Broken" />
              </View>
            )}

            {/* Subtle top shade so floating badges stay crisp over bright artwork */}
            <View
              pointerEvents="none"
              style={{ backgroundColor: 'rgba(8, 8, 12, 0.28)', height: '28%' }}
              className="absolute top-0 inset-x-0"
            />
            <View pointerEvents="none" className="absolute inset-0 bg-black/15" />

            {/* Smooth 7-stop exponential bottom vignette (zero extra dependencies) */}
            {POSTER_SCRIM_STOPS.map((stop, idx) => (
              <View
                key={idx}
                pointerEvents="none"
                style={{
                  backgroundColor: `rgba(8, 8, 12, ${stop.opacity})`,
                  height: stop.height,
                }}
                className="absolute bottom-0 inset-x-0"
              />
            ))}

            {/* Top Floating Pills */}
            <View className="absolute top-3 inset-x-3 flex-row items-center justify-between gap-2">
              <View className="bg-black/70 px-2.5 py-1.5 rounded-full border border-white/15 flex-row items-center gap-1.5 shrink">
                {currentStoreIcon ? (
                  <Image
                    source={{ uri: currentStoreIcon }}
                    style={{ width: 13, height: 13, borderRadius: 3 }}
                    contentFit="contain"
                  />
                ) : (
                  <Shop size="12" color={accent.iconDark} variant="Bold" />
                )}
                <Text
                  numberOfLines={1}
                  className="text-[10px] font-montBlack text-white uppercase tracking-wider max-w-[125px]"
                >
                  {displayPlatform}
                </Text>
              </View>

              <View className="flex-row items-center gap-1.5 shrink-0">
                {isFree ? (
                  <View className="bg-emerald-500/90 px-2.5 py-1.5 rounded-full border border-emerald-300/30">
                    <Text className="text-[9px] font-montBlack text-white uppercase tracking-wider">
                      100% OFF
                    </Text>
                  </View>
                ) : savingsPercent > 0 ? (
                  <View
                    style={{ backgroundColor: accent.primary }}
                    className="px-2.5 py-1.5 rounded-full shadow-sm"
                  >
                    <Text className="text-[10px] font-montBlack text-white uppercase tracking-wider">
                      -{savingsPercent}%
                    </Text>
                  </View>
                ) : hasValidPrice ? (
                  <View
                    style={{ backgroundColor: accent.primary }}
                    className="px-2.5 py-1.5 rounded-full shadow-sm"
                  >
                    <Text className="text-[10px] font-montBlack text-white uppercase tracking-wider">
                      SAVE ${totalCashSaved}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            {/* Bottom Content & Action Bar */}
            <View className="absolute bottom-0 inset-x-0 px-3.5 pb-3.5 pt-2">
              {/* Metadata Micro-Row */}
              <View className="flex-row items-center gap-1.5 mb-1.5 flex-wrap">
                {activeSteamPercent && activeSteamPercent !== '0' && (
                  <View className="bg-black/65 px-2 py-0.5 rounded-md border border-white/15 flex-row items-center gap-1">
                    <Star1 size="10" color="#eab308" variant="Bold" />
                    <Text className="text-[9px] font-montBlack text-white">
                      {activeSteamPercent}% Steam
                    </Text>
                  </View>
                )}

                {activeMetacritic && activeMetacritic !== '0' && (
                  <View className="bg-amber-500/25 px-2 py-0.5 rounded-md border border-amber-400/35">
                    <Text className="text-[9px] font-montBlack text-amber-200 uppercase">
                      MC {activeMetacritic}
                    </Text>
                  </View>
                )}

                {hasValidPrice && parseFloat(totalCashSaved) >= 5 && (
                  <View className="bg-emerald-500/20 px-2 py-0.5 rounded-md border border-emerald-400/30">
                    <Text className="text-[8px] font-montBlack text-emerald-300 uppercase tracking-wider">
                      Save ${totalCashSaved}
                    </Text>
                  </View>
                )}

                {existingAlert && (
                  <View
                    style={{ backgroundColor: accent.primary }}
                    className="px-2 py-0.5 rounded-md flex-row items-center gap-1"
                  >
                    <Notification size="9" color="#ffffff" variant="Bold" />
                    <Text className="text-[8px] font-montBlack text-white">
                      ≤ ${existingAlert.targetPrice.toFixed(0)}
                    </Text>
                  </View>
                )}
              </View>

              {/* Hero Title */}
              <Text
                numberOfLines={2}
                style={{
                  textShadowColor: 'rgba(0, 0, 0, 0.65)',
                  textShadowOffset: { width: 0, height: 1 },
                  textShadowRadius: 4,
                }}
                className="text-white font-montBlack text-[18px] leading-snug tracking-tight mb-2.5"
              >
                {giveaway.title}
              </Text>

              {/* Hairline Footer Row: Price + Quick Actions + Claim Pill */}
              <View
                style={{
                  borderTopWidth: 1,
                  borderColor: 'rgba(255, 255, 255, 0.14)',
                }}
                className="flex-row items-center justify-between gap-2 pt-2.5"
              >
                <View className="shrink">
                  <View className="flex-row items-baseline gap-1.5">
                    <Text className="font-montBlack text-base text-emerald-400 tracking-tight">
                      {isFree ? t('deals.free_uppercase', 'FREE') : `$${salePriceNum.toFixed(2)}`}
                    </Text>
                    {hasValidPrice && (
                      <Text className="text-[11px] font-montBold line-through text-zinc-300/80">
                        ${normalPriceNum.toFixed(2)}
                      </Text>
                    )}
                  </View>
                  {localSalePrice && (
                    <Text className="text-[9px] font-mont text-zinc-300/75 mt-0.5">
                      {localSalePrice}
                    </Text>
                  )}
                </View>

                <View className="flex-row items-center gap-1.5 shrink-0">
                  <FavoriteButton
                    isSaved={isSaved}
                    onToggle={handleToggleSave}
                    containerStyle={{
                      backgroundColor: 'rgba(255, 255, 255, 0.14)',
                      borderColor: 'rgba(255, 255, 255, 0.22)',
                    }}
                    className="w-9 h-9 rounded-full border items-center justify-center active:opacity-70"
                    iconSize="15"
                    inactiveColor="#ffffff"
                    hitSlop={6}
                  />

                  <Pressable
                    onPress={handleShare}
                    hitSlop={6}
                    style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.14)',
                      borderColor: 'rgba(255, 255, 255, 0.22)',
                    }}
                    className="w-9 h-9 rounded-full border items-center justify-center active:opacity-70"
                  >
                    <ShareIcon size="15" color="#ffffff" variant="Outline" />
                  </Pressable>

                  <Animated.View style={{ transform: [{ scale: claimScale }] }}>
                    <Pressable
                      onPressIn={handleClaimPressIn}
                      onPressOut={handleClaimPressOut}
                      onPress={() => handleOpenClaimSite()}
                      hitSlop={4}
                      style={{ backgroundColor: accent.primary }}
                      className="h-9 px-3.5 rounded-full flex-row items-center justify-center gap-1.5 active:opacity-85 shadow-md"
                    >
                      <ExportSquare size="13" color="#ffffff" variant="Bold" />
                      <Text className="text-[10px] font-montBlack text-white uppercase tracking-wider">
                        {resolvedCtaText}
                      </Text>
                    </Pressable>
                  </Animated.View>
                </View>
              </View>
            </View>
          </View>
        </Pressable>
      )}

      {/* MINIMAL VARIANT */}
      {isMinimal && (
        <Pressable
          onPress={handleOpenModal}
          onLongPress={handleLongPressCard}
          delayLongPress={320}
          className="active:opacity-95"
        >
          <ThemedView
            key={giveaway.id}
            className="rounded-2xl mb-4 p-2.5 flex-row gap-3 border"
            style={{
              backgroundColor: minimalBgColor,
              borderColor: adaptiveBorderColor,
              opacity: isViewed ? 0.62 : 1,
            }}
          >
            <View className="relative w-24 h-24 rounded-xl overflow-hidden bg-zinc-800">
              <Image
                source={{ uri: giveaway.thumbnail || giveaway.image }}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
              />
              <View className="absolute inset-0 bg-black/10" />

              {hasValidPrice && (
                <View
                  style={{ backgroundColor: accent.primary }}
                  className="absolute top-1 left-1 px-1 py-0.5 rounded shadow-sm"
                >
                  <Text className="text-[7px] font-montBlack text-white uppercase tracking-tight">
                    -${parseFloat(totalCashSaved)}
                  </Text>
                </View>
              )}
            </View>

            <View className="flex-1 justify-between py-0.5">
              <View>
                <View className="flex-row items-center justify-between mb-0.5 pr-1">
                  <ThemedText numberOfLines={1} className="font-montBlack text-sm flex-1 tracking-tight">
                    {giveaway.title}
                  </ThemedText>
                </View>
                <ThemedText className="text-zinc-500 dark:text-zinc-400 text-[11px] leading-normal font-mont" numberOfLines={2}>
                  {giveaway.description}
                </ThemedText>
              </View>

              <View className="flex-row items-center justify-between mt-1">
                <View>
                  <View className="flex-row items-center gap-1.5">
                    {hasValidPrice && (
                      <Text className="text-[10px] font-montBold line-through text-zinc-400 dark:text-zinc-500">
                        ${normalPriceNum.toFixed(2)}
                      </Text>
                    )}
                    <ThemedText className="font-montBlack text-[12px] text-emerald-500">
                      {isFree ? t('deals.free_uppercase', 'FREE') : `$${salePriceNum.toFixed(2)}`}
                    </ThemedText>
                  </View>
                  {localSalePrice && (
                    <Text className="text-[9px] font-mont text-zinc-400 dark:text-zinc-500">
                      {localSalePrice}
                    </Text>
                  )}
                </View>

                <View className="flex-row items-center gap-2">
                  <Pressable onPress={() => handleOpenClaimSite()} hitSlop={8} style={{ backgroundColor: iconBtnBg, borderColor: iconBtnBorder }} className="p-1.5 rounded-lg border active:opacity-60">
                    <ExportSquare size="13" color={iconColor} variant="Outline" />
                  </Pressable>
                  <Pressable onPress={handleShare} hitSlop={8} style={{ backgroundColor: iconBtnBg, borderColor: iconBtnBorder }} className="p-1.5 rounded-lg border active:opacity-60">
                    <ShareIcon size="13" color={iconColor} variant="Outline" />
                  </Pressable>
                </View>
              </View>
            </View>
          </ThemedView>
        </Pressable>
      )}

      {/* COMPACT VARIANT */}
      {isCompact && (
        <Pressable
          onPress={handleOpenModal}
          onLongPress={handleLongPressCard}
          delayLongPress={320}
          className="active:opacity-95"
        >
          <ThemedView
            key={giveaway.id}
            className="rounded-2xl mb-4 p-3 flex-row gap-3"
            style={[
              {
                backgroundColor: cardBgColor,
                borderWidth: 1,
                borderColor: adaptiveBorderColor,
                opacity: isViewed ? 0.62 : 1,
              },
              Platform.select({
                ios: { shadowColor: '#000000', shadowOffset: { width: 0, height: isDark ? 2 : 4 }, shadowOpacity: isDark ? 0.25 : 0.06, shadowRadius: isDark ? 8 : 10 },
                android: { elevation: isDark ? 2 : 3 },
              }),
            ]}
          >
            <View className="relative w-28 h-28 rounded-xl overflow-hidden bg-zinc-800">
              <Image
                source={{ uri: giveaway.thumbnail || giveaway.image }}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
              />
              <View className="absolute inset-0 bg-black/10" />

              <View className="absolute top-1.5 left-1.5 bg-black/70 p-1 rounded-lg border border-white/10 flex-row items-center justify-center">
                {currentStoreIcon ? (
                  <Image
                    source={{ uri: currentStoreIcon }}
                    style={{ width: 14, height: 14, borderRadius: 3 }}
                    contentFit="contain"
                  />
                ) : (
                  <Shop size="12" color={accent.iconDark} variant="Bold" />
                )}
              </View>

              {savingsPercent > 0 ? (
                <View
                  style={{ backgroundColor: accent.primary }}
                  className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded shadow-sm"
                >
                  <Text className="text-[8px] font-montBlack text-white uppercase tracking-wider">
                    -{savingsPercent}%
                  </Text>
                </View>
              ) : hasValidPrice ? (
                <View
                  style={{ backgroundColor: accent.primary }}
                  className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded shadow-sm"
                >
                  <Text className="text-[8px] font-montBlack text-white uppercase tracking-wider">
                    SAVE ${totalCashSaved}
                  </Text>
                </View>
              ) : null}
            </View>

            <View className="flex-1 justify-between py-0.5">
              <View>
                <ThemedText numberOfLines={1} className="font-montBlack text-base tracking-tight mb-1">
                  {giveaway.title}
                </ThemedText>
                <ThemedText className="text-zinc-500 dark:text-zinc-400 text-[11px] leading-snug font-mont" numberOfLines={2}>
                  {giveaway.description}
                </ThemedText>
              </View>

              <View className="flex-row items-center justify-between mt-1">
                <View>
                  <View className="flex-row items-center gap-1.5">
                    {hasValidPrice && (
                      <Text className="text-[10px] font-montBold line-through text-zinc-400 dark:text-zinc-500">
                        ${normalPriceNum.toFixed(2)}
                      </Text>
                    )}
                    <ThemedText className="font-montBlack text-[12px] text-emerald-500">
                      {isFree ? t('deals.free_uppercase', 'FREE') : `$${salePriceNum.toFixed(2)}`}
                    </ThemedText>
                  </View>
                  {localSalePrice && (
                    <Text className="text-[9px] font-mont text-zinc-400 dark:text-zinc-500">
                      {localSalePrice}
                    </Text>
                  )}
                </View>

                <View className="flex-row items-center gap-2">
                  <FavoriteButton
                    isSaved={isSaved}
                    onToggle={handleToggleSave}
                    containerStyle={{ backgroundColor: iconBtnBg, borderColor: iconBtnBorder }}
                    className="p-1.5 rounded-lg border active:opacity-60"
                    iconSize="15"
                    inactiveColor={iconColor}
                    hitSlop={10}
                  />
                  <Pressable onPress={() => handleOpenClaimSite()} hitSlop={10} style={{ backgroundColor: iconBtnBg, borderColor: iconBtnBorder }} className="p-1.5 rounded-lg border active:opacity-60">
                    <ExportSquare size="15" color={iconColor} variant="Outline" />
                  </Pressable>
                  <Pressable onPress={handleShare} hitSlop={10} style={{ backgroundColor: iconBtnBg, borderColor: iconBtnBorder }} className="p-1.5 rounded-lg border active:opacity-60">
                    <ShareIcon size="15" color={iconColor} variant="Outline" />
                  </Pressable>
                </View>
              </View>
            </View>
          </ThemedView>
        </Pressable>
      )}

      {/* NORMAL VARIANT */}
      {!isPoster && !isMinimal && !isCompact && (
        <Pressable
          onPress={handleOpenModal}
          onLongPress={handleLongPressCard}
          delayLongPress={320}
          className="active:opacity-95"
        >
          <ThemedView
            key={giveaway.id}
            className="rounded-2xl mb-5"
            style={[
              {
                backgroundColor: cardBgColor,
                borderWidth: 1,
                borderColor: adaptiveBorderColor,
                overflow: 'hidden',
                opacity: isViewed ? 0.62 : 1,
              },
              Platform.select({
                ios: { shadowColor: '#000000', shadowOffset: { width: 0, height: isDark ? 4 : 5 }, shadowOpacity: isDark ? 0.22 : 0.06, shadowRadius: isDark ? 8 : 10 },
                android: { elevation: isDark ? 2 : 4 },
              }),
            ]}
          >
            <View className="relative w-full h-40 bg-zinc-900">
              <Image
                source={{ uri: imageUri }}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
              />
              <View className="absolute inset-0 bg-black/10" />

              {savingsPercent > 0 ? (
                <View
                  style={{ backgroundColor: accent.primary }}
                  className="absolute top-3 left-3 px-2.5 py-1 rounded-md shadow-sm"
                >
                  <Text className="text-[10px] font-montBlack text-white uppercase tracking-wider">
                    -{savingsPercent}% OFF
                  </Text>
                </View>
              ) : hasValidPrice ? (
                <View
                  style={{ backgroundColor: accent.primary }}
                  className="absolute top-3 left-3 px-2.5 py-1 rounded-md shadow-sm"
                >
                  <Text className="text-[10px] font-montBlack text-white uppercase tracking-wider">
                    SAVE ${totalCashSaved}
                  </Text>
                </View>
              ) : null}

              <View className="absolute bottom-3 left-3 bg-black/75 px-2 py-1 rounded-lg border border-white/10 flex-row items-center gap-1.5">
                {currentStoreIcon ? (
                  <Image
                    source={{ uri: currentStoreIcon }}
                    style={{ width: 16, height: 16, borderRadius: 3 }}
                    contentFit="contain"
                  />
                ) : (
                  <Shop size="14" color={accent.iconDark} variant="Bold" />
                )}
                <Text
                  style={{ color: accent.iconDark }}
                  className="text-[9px] font-montBlack uppercase tracking-wider"
                >
                  {displayPlatform}
                </Text>
              </View>
            </View>

            <View className="p-4">
              <ThemedText numberOfLines={1} className="font-montBlack text-base tracking-tight mb-0.5">
                {giveaway.title}
              </ThemedText>
              <ThemedText className="text-zinc-500 dark:text-zinc-400 text-xs leading-snug font-mont mb-3" numberOfLines={2}>
                {giveaway.description}
              </ThemedText>

              <View
                style={{ borderTopWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)' }}
                className="flex-row items-center justify-between pt-2.5 mt-0.5"
              >
                <Pressable onPress={() => handleOpenClaimSite()} className="flex-row items-center gap-1 active:opacity-70">
                  <ThemedText style={{ color: accent.primary }} className="text-[10px] font-montBlack uppercase tracking-widest">
                    {resolvedCtaText}
                  </ThemedText>
                  <ArrowCircleRight size="14" color={accent.primary} variant="Bold" />
                </Pressable>

                <View className="flex-row items-center gap-3">
                  <View className="items-end">
                    <View className="flex-row items-center gap-1.5">
                      {hasValidPrice && (
                        <Text className="text-[10px] font-montBold line-through text-zinc-400 dark:text-zinc-500">
                          ${normalPriceNum.toFixed(2)}
                        </Text>
                      )}
                      <ThemedText className="text-[12px] font-montBlack text-emerald-500">
                        {isFree ? t('deals.free_uppercase', 'FREE') : `$${salePriceNum.toFixed(2)}`}
                      </ThemedText>
                    </View>
                    {localSalePrice && (
                      <Text className="text-[9px] font-mont text-zinc-400 dark:text-zinc-500">
                        {localSalePrice}
                      </Text>
                    )}
                  </View>

                  <View className="flex-row items-center gap-2">
                    <Pressable onPress={() => handleOpenClaimSite()} hitSlop={10} style={{ backgroundColor: iconBtnBg, borderColor: iconBtnBorder }} className="p-2 rounded-xl border active:opacity-60">
                      <ExportSquare size="15" color={iconColor} variant="Outline" />
                    </Pressable>

                    <FavoriteButton
                      isSaved={isSaved}
                      onToggle={handleToggleSave}
                      containerStyle={{ backgroundColor: iconBtnBg, borderColor: iconBtnBorder }}
                      className="p-2 rounded-xl border active:opacity-60"
                      iconSize="15"
                      inactiveColor={iconColor}
                      hitSlop={10}
                    />

                    <Pressable onPress={handleShare} hitSlop={10} style={{ backgroundColor: iconBtnBg, borderColor: iconBtnBorder }} className="p-2 rounded-xl border active:opacity-60">
                      <ShareIcon size="15" color={iconColor} variant="Outline" />
                    </Pressable>
                  </View>
                </View>
              </View>
            </View>
          </ThemedView>
        </Pressable>
      )}

      {/* DETAIL MODAL WITH CHEAPSHARK COMPARISONS & PRICE ALERT SHEET */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          if (alertSheetVisible) {
            setAlertSheetVisible(false);
          } else {
            setModalVisible(false);
          }
        }}
      >
        <View className="flex-1 justify-end">
          <Pressable
            style={{
              ...Platform.select({ web: { cursor: 'default' } }),
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.58)',
            }}
            onPress={() => setModalVisible(false)}
          />

          <Animated.View
            style={{
              height: SCREEN_HEIGHT * 0.72,
              backgroundColor: modalBgColor,
              borderTopLeftRadius: 32,
              borderTopRightRadius: 32,
              overflow: 'hidden',
              transform: [{ translateY }],
            }}
            className="w-full flex-col shadow-2xl"
          >
            <View {...panResponder.panHandlers} className="w-full h-[34%] relative bg-zinc-950">
              {imageUri ? (
                <Image
                  source={{ uri: imageUri }}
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
                {currentStoreIcon ? (
                  <Image
                    source={{ uri: currentStoreIcon }}
                    style={{ width: 16, height: 16, borderRadius: 3 }}
                    contentFit="contain"
                  />
                ) : (
                  <Shop size="14" color={accent.iconDark} variant="Bold" />
                )}
                <Text
                  style={{ color: accent.iconDark }}
                  className="text-[10px] font-montBlack tracking-wider uppercase"
                >
                  {displayPlatform}
                </Text>
              </View>

              {existingAlert && (
                <View
                  style={{ backgroundColor: accent.primary }}
                  className="absolute bottom-3 right-4 px-2.5 py-1 rounded-lg flex-row items-center gap-1.5"
                >
                  <Notification size="12" color="#ffffff" variant="Bold" />
                  <Text className="text-[10px] font-montBlack text-white">
                    ≤ ${existingAlert.targetPrice.toFixed(2)}
                  </Text>
                </View>
              )}
            </View>

            <View className="flex-1">
              <ScrollView
                className="flex-1 px-5 pt-4"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 20 }}
              >
                <View className="flex-row items-center justify-between mb-2">
                  <ThemedText className="font-mont text-xs tracking-wider uppercase opacity-60">
                    {giveaway.genre || t('deals.hot_deal', 'Hot Game Deal')}
                  </ThemedText>

                  <View className="items-end">
                    <View className="flex-row items-center gap-2">
                      {hasValidPrice && (
                        <Text className="text-[11px] font-montBold line-through text-zinc-400 dark:text-zinc-500">
                          ${normalPriceNum.toFixed(2)}
                        </Text>
                      )}
                      <View className="bg-emerald-500/10 dark:bg-emerald-500/20 px-2 py-0.5 rounded-lg">
                        <ThemedText className="text-emerald-500 font-montBlack text-xs">
                          {isFree ? t('deals.free_uppercase', 'FREE') : `$${salePriceNum.toFixed(2)}`}
                        </ThemedText>
                      </View>
                    </View>
                    {localSalePrice && (
                      <Text className="text-[10px] font-mont text-zinc-400 dark:text-zinc-500 mt-0.5">
                        {localSalePrice}
                      </Text>
                    )}
                  </View>
                </View>

                <ThemedText className="font-montBlack text-xl tracking-tight mb-3 leading-tight">
                  {giveaway.title}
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

                  {giveaway.publisher && (
                    <View
                      style={{ backgroundColor: cardBgColor }}
                      className="px-2.5 py-1 rounded-xl flex-row items-center gap-1.5"
                    >
                      <Game size="12" color={iconColor} variant="Outline" />
                      <ThemedText className="text-[10px] font-montBold opacity-85" numberOfLines={1}>
                        {giveaway.publisher}
                      </ThemedText>
                    </View>
                  )}
                </View>

                <ThemedText className="font-mont text-[12px] leading-relaxed opacity-80 mb-4">
                  {giveaway.description ||
                    giveaway.short_description ||
                    t('deals.no_description', 'No additional description provided.')}
                </ThemedText>

                {hasValidPrice && giveaway.savings && (
                  <View style={{ backgroundColor: cardBgColor }} className="rounded-xl p-3 mb-4">
                    <ThemedText
                      style={{ color: accent.soft }}
                      className="font-montBold text-[11px] mb-1"
                    >
                      {t('deals.breakdown_title', 'Deal Breakdown:')}
                    </ThemedText>
                    <ThemedText className="font-mont text-[10px] leading-relaxed opacity-85">
                      {t('deals.breakdown_body', {
                        defaultValue: `You save {{saved}} off the original retail valuation of {{original}} ({{percent}}% discount).`,
                        saved: `$${totalCashSaved}`,
                        original: `$${normalPriceNum.toFixed(2)}`,
                        percent: parseFloat(giveaway.savings).toFixed(0),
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
                          {t('deals.lowest_price_ever', 'Lowest Price Ever')}
                        </ThemedText>
                        {isAllTimeLow && (
                          <View className="bg-emerald-500/20 px-1.5 py-0.5 rounded">
                            <Text className="text-[8px] font-montBlack text-emerald-400 uppercase">
                              {t('deals.all_time_low', 'All-Time Low!')}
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
                      {localLowestPrice && (
                        <Text className="text-[9px] font-mont text-zinc-400 dark:text-zinc-500">
                          {localLowestPrice}
                        </Text>
                      )}
                    </View>
                  </View>
                )}

                {/* ENLARGED LIVE STORE COMPARISONS */}
                <View className="mb-4">
                  <View className="flex-row items-center justify-between mb-2.5">
                    <ThemedText
                      style={{ color: accent.soft }}
                      className="font-montBlack text-xs uppercase tracking-wider"
                    >
                      {t('deals.live_store_comparisons', 'Live Store Comparisons')}
                    </ThemedText>
                    {loadingExtended && <ActivityIndicator size="small" color={accent.primary} />}
                  </View>

                  {extendedData?.otherStores && extendedData.otherStores.length > 0 ? (
                    <View
                      style={{ backgroundColor: cardBgColor }}
                      className="rounded-2xl p-3 gap-2.5 border border-white/5"
                    >
                      {extendedData.otherStores.map((comp) => {
                        const compStoreInfo = storeMap[comp.storeID];
                        const compStoreName = compStoreInfo?.name || t('deals.store', 'Digital Store');
                        const compIcon = compStoreInfo?.icon || null;
                        const compPriceNum = parseFloat(comp.price || '0');
                        const isCheapestStore = compPriceNum <= salePriceNum;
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
                              <ThemedText className="font-montBold text-xs flex-shrink" numberOfLines={1}>
                                {compStoreName}
                              </ThemedText>
                              {isCheapestStore && (
                                <View className="bg-emerald-500/20 px-2 py-0.5 rounded-md">
                                  <Text className="text-[9px] font-montBlack text-emerald-400 uppercase">
                                    {t('deals.best_price', 'Best Price')}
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
                                  handleOpenClaimSite(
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
                                  {t('deals.view', 'View')}
                                </Text>
                              </Pressable>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  ) : !loadingExtended ? (
                    <ThemedText className="text-[11px] font-mont opacity-50 italic">
                      {t(
                        'deals.no_competing_offers',
                        'No competing store offers currently registered for this title.'
                      )}
                    </ThemedText>
                  ) : null}
                </View>
              </ScrollView>

              {/* MODAL FOOTER WITH ALERT BUTTON */}
              <View
                style={{
                  borderTopWidth: 1,
                  borderColor: adaptiveBorderColor,
                  paddingBottom: Platform.OS === 'ios' ? 30 : 15,
                  backgroundColor: modalBgColor,
                }}
                className="flex-row items-center gap-2.5 px-5 pt-3.5"
              >
                <View className="flex-row items-center gap-2">
                  <FavoriteButton
                    isSaved={isSaved}
                    onToggle={handleToggleSave}
                    containerStyle={{ backgroundColor: cardBgColor }}
                    className="w-11 h-11 rounded-2xl flex-row items-center justify-center active:opacity-75"
                    iconSize="18"
                    inactiveColor={iconColor}
                  />

                  {!isFree && (
                    <Pressable
                      onPress={openAlertSheet}
                      hitSlop={8}
                      style={{
                        backgroundColor: existingAlert ? accent.tintBg : cardBgColor,
                        borderColor: existingAlert ? accent.primary : iconBtnBorder,
                      }}
                      className="h-11 px-3 rounded-2xl border flex-row items-center justify-center gap-1.5 active:opacity-75"
                    >
                      <Notification
                        size="18"
                        color={existingAlert ? accent.soft : iconColor}
                        variant={existingAlert ? 'Bold' : 'Outline'}
                      />
                      {existingAlert && (
                        <ThemedText
                          style={{ color: isDark ? accent.iconDark : accent.iconLight }}
                          className="text-[10px] font-montBlack"
                        >
                          ${existingAlert.targetPrice.toFixed(0)}
                        </ThemedText>
                      )}
                    </Pressable>
                  )}

                  <Pressable
                    onPress={handleShare}
                    hitSlop={10}
                    style={{ backgroundColor: iconBtnBg, borderColor: iconBtnBorder }}
                    className="w-11 h-11 rounded-2xl border items-center justify-center active:opacity-60"
                  >
                    <ShareIcon size="16" color={iconColor} variant="Broken" />
                  </Pressable>
                </View>

                <Pressable
                  onPress={() => handleOpenClaimSite()}
                  style={{ backgroundColor: accent.primary }}
                  className="flex-1 h-11 rounded-full flex-row items-center justify-center gap-2 active:opacity-85 shadow-lg"
                >
                  <Gift size="16" color="#ffffff" variant="Broken" />
                  <ThemedText className="text-white font-montBlack text-xs uppercase tracking-wider">
                    {resolvedCtaText}
                  </ThemedText>
                </Pressable>
              </View>
            </View>
          </Animated.View>

          {/* INLINE PRICE ALERT OVERLAY */}
          {alertSheetVisible && (
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              className="absolute inset-0 bg-black/70 justify-center px-5 z-50"
            >
              <Pressable
                style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
                onPress={() => setAlertSheetVisible(false)}
              />

              <View
                style={{
                  backgroundColor: modalBgColor,
                  borderColor: adaptiveBorderColor,
                }}
                className="rounded-3xl p-5 border shadow-2xl"
              >
                <View className="flex-row items-center justify-between mb-1">
                  <View className="flex-row items-center gap-2">
                    <Notification size="18" color={accent.soft} variant="Bold" />
                    <ThemedText className="font-montBlack text-base">
                      {t('deals.set_price_alert', 'Price Drop Alert')}
                    </ThemedText>
                  </View>
                  <View className="bg-emerald-500/15 px-2 py-0.5 rounded-lg">
                    <ThemedText className="text-[10px] font-montBlack text-emerald-500">
                      Now ${salePriceNum.toFixed(2)}
                    </ThemedText>
                  </View>
                </View>

                <ThemedText className="font-mont text-[11px] opacity-70 mb-4" numberOfLines={1}>
                  {giveaway.title}
                </ThemedText>

                {/* Target Price Display */}
                <View
                  style={{ backgroundColor: cardBgColor, borderColor: iconBtnBorder }}
                  className="rounded-2xl px-4 py-3 border mb-3"
                >
                  <View className="flex-row items-baseline justify-between mb-1">
                    <ThemedText className="text-[11px] font-montBold opacity-70">
                      {t('deals.remind_below', 'Notify when price drops to:')}
                    </ThemedText>
                    <View className="items-end">
                      <View className="flex-row items-baseline gap-1.5">
                        <ThemedText
                          style={{ color: accent.soft }}
                          className="font-montBlack text-2xl"
                        >
                          ${targetPrice.toFixed(2)}
                        </ThemedText>
                        {targetDropPercent > 0 && (
                          <Text className="text-[10px] font-montBlack text-emerald-500">
                            (-{targetDropPercent}%)
                          </Text>
                        )}
                      </View>
                      {localTargetPrice && (
                        <Text className="text-[10px] font-mont text-zinc-400 dark:text-zinc-500">
                          {localTargetPrice}
                        </Text>
                      )}
                    </View>
                  </View>

                  <PriceSlider
                    min={0}
                    max={salePriceNum}
                    value={targetPrice}
                    onChange={setTargetPrice}
                    isDark={isDark}
                    accentPrimary={accent.primary}
                    accentSoft={accent.soft}
                  />
                </View>

                {/* Quick Preset Chips */}
                <View className="flex-row flex-wrap gap-2 mb-4">
                  {quickPresets.map((preset) => (
                    <Pressable
                      key={preset.label}
                      onPress={() => setTargetPrice(preset.value)}
                      style={{ backgroundColor: cardBgColor, borderColor: iconBtnBorder }}
                      className="px-3 py-1.5 rounded-full border active:opacity-70"
                    >
                      <ThemedText
                        style={{ color: isDark ? accent.iconDark : accent.iconLight }}
                        className="text-[11px] font-montBold"
                      >
                        {preset.label}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>

                {/* CheapShark Email Notification Option */}
                <View
                  style={{ backgroundColor: cardBgColor, borderColor: iconBtnBorder }}
                  className="rounded-2xl p-3.5 border mb-4"
                >
                  <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center gap-2 flex-1 pr-2">
                      <Sms size="16" color={accent.soft} variant="Outline" />
                      <View className="flex-1">
                        <ThemedText className="font-montBold text-xs">
                          {t('deals.email_alerts_title', 'Also notify by email')}
                        </ThemedText>
                        <ThemedText className="font-mont text-[10px] opacity-60">
                          {t('deals.email_alerts_sub', 'Powered by CheapShark Alerts')}
                        </ThemedText>
                      </View>
                    </View>
                    <Switch
                      value={useEmailAlert}
                      onValueChange={setUseEmailAlert}
                      trackColor={{ false: '#52525b', true: accent.primary }}
                      thumbColor="#ffffff"
                    />
                  </View>

                  {useEmailAlert && (
                    <View className="mt-3">
                      <TextInput
                        value={alertEmail}
                        onChangeText={setAlertEmail}
                        placeholder="you@example.com"
                        placeholderTextColor={isDark ? '#71717a' : '#a1a1aa'}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                        style={{
                          backgroundColor: modalBgColor,
                          borderColor: iconBtnBorder,
                          color: isDark ? '#ffffff' : '#18181b',
                        }}
                        className="rounded-xl px-3.5 py-2.5 border font-mont text-xs"
                      />
                      {!extendedData?.gameID && !loadingExtended && (
                        <ThemedText className="text-[10px] font-mont text-amber-500 mt-1.5">
                          {t(
                            'deals.game_id_unavailable',
                            'CheapShark ID not matched—alert will be saved locally.'
                          )}
                        </ThemedText>
                      )}
                    </View>
                  )}
                </View>

                {alertStatusMsg && (
                  <View
                    className={`rounded-xl px-3 py-2 mb-3 ${
                      alertStatusMsg.type === 'error' ? 'bg-red-500/15' : 'bg-emerald-500/15'
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-montBold ${
                        alertStatusMsg.type === 'error' ? 'text-red-400' : 'text-emerald-400'
                      }`}
                    >
                      {alertStatusMsg.text}
                    </Text>
                  </View>
                )}

                {/* Action Buttons */}
                <View className="flex-row items-center gap-2">
                  {existingAlert && (
                    <Pressable
                      onPress={handleRemovePriceAlert}
                      disabled={savingAlert}
                      className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 active:opacity-70"
                    >
                      <Trash size="18" color="#ef4444" variant="Outline" />
                    </Pressable>
                  )}

                  <Pressable
                    onPress={() => setAlertSheetVisible(false)}
                    disabled={savingAlert}
                    style={{ backgroundColor: cardBgColor }}
                    className="flex-1 py-3 rounded-xl items-center active:opacity-70"
                  >
                    <ThemedText className="font-montBold text-xs">
                      {t('common.cancel', 'Cancel')}
                    </ThemedText>
                  </Pressable>

                  <Pressable
                    onPress={handleSavePriceAlert}
                    disabled={savingAlert}
                    style={{ backgroundColor: accent.primary }}
                    className="flex-1 py-3 rounded-xl items-center justify-center active:opacity-80"
                  >
                    {savingAlert ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <ThemedText className="font-montBlack text-xs text-white">
                        {existingAlert
                          ? t('deals.update_alert', 'Update Alert')
                          : t('deals.set_alert', 'Set Alert')}
                      </ThemedText>
                    )}
                  </Pressable>
                </View>
              </View>
            </KeyboardAvoidingView>
          )}
        </View>
      </Modal>

      <QuickContextMenu
        visible={contextMenuVisible}
        onClose={() => setContextMenuVisible(false)}
        title={giveaway.title}
        subtitle={`${displayPlatform} • ${isFree ? t('deals.free_uppercase', 'FREE') : `$${salePriceNum.toFixed(2)}`}`}
        imageUri={giveaway.thumbnail || giveaway.image}
        url={giveaway.open_giveaway_url || giveaway.game_url}
        isSaved={isSaved}
        shareMessage={t('deals.share_message', {
          defaultValue: `🔥 Game Deal Alert: {{title}} is on sale for {{price}} (Saved \${{saved}}) at {{platform}}!\nGet it here: {{url}}`,
          title: giveaway.title,
          price: isFree ? t('deals.free_uppercase', 'FREE') : `$${salePriceNum}`,
          saved: totalCashSaved,
          platform: displayPlatform,
          url: giveaway.open_giveaway_url || giveaway.game_url || '',
        })}
        onToggleSave={handleToggleSave}
        onOpenLink={() => handleOpenClaimSite()}
      />
    </>
  );
}