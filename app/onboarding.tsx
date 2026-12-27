import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Pressable,
  ScrollView,
  Platform,
  Animated,
  AppState,
  Text,
  Modal,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import LottieView from 'lottie-react-native';
import ArrowRight2 from 'iconsax-react-nativejs/dist/cjs/ArrowRight2';
import Moon from 'iconsax-react-nativejs/dist/cjs/Moon';
import Sun1 from 'iconsax-react-nativejs/dist/cjs/Sun1';
import CloseCircle from 'iconsax-react-nativejs/dist/cjs/CloseCircle';

import { ThemedText } from '@/components/ThemedText';
import { useThemeColor } from '@/hooks/useThemeColor';
import { ACCENT_OPTIONS, AccentColorId, useCustomTheme } from '@/context/ThemeContext';
import {
  getNotifee,
  loadNotificationPrefs,
  saveNotificationPrefs,
  DEFAULT_NOTIFICATION_PREFS,
  NotificationPrefs,
  scheduleAllGiveawayTimers,
} from '@/lib/notifications';
import {
  GIVEAWAY_PLATFORM_OPTIONS,
  DEALS_STORE_OPTIONS,
} from '@/lib/feedPrefs';

const TOTAL_STEPS = 4;
const INITIAL_VISIBLE_STORES = 6;

const SUPPORTED_STORES = [
  'Steam',
  'Epic Games',
  'GOG',
  'Humble Store',
  'Fanatical',
  'itch.io',
  'GreenManGaming',
  'Ubisoft Store',
  'PlayStation 5',
  'PlayStation 4',
  'Xbox Series X|S',
  'Xbox One',
  'Nintendo Switch',
  'Android',
  'iOS',
  'DRM-Free',
  'GamersGate',
  'Origin / EA',
  'WinGameStore',
  'Gamesplanet',
  'IndieGala',
  'Blizzard',
];

const fireHaptic = (kind: 'light' | 'medium' | 'success' = 'light') => {
  try {
    if (kind === 'success') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (kind === 'medium') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else {
      Haptics.selectionAsync();
    }
  } catch {
    // No-op on unsupported devices/web
  }
};

export default function OnboardingScreen() {
  const router = useRouter();
  const { t } = useTranslation();

  const [currentStep, setCurrentStep] = useState(1);
  const [agreed, setAgreed] = useState(false);
  const [storesExpanded, setStoresExpanded] = useState(false);

  // Notification Preferences State (synced with Settings)
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(DEFAULT_NOTIFICATION_PREFS);
  const [notifModalVisible, setNotifModalVisible] = useState(false);

  // Permission States
  const [pushGranted, setPushGranted] = useState(false);
  const [alarmGranted, setAlarmGranted] = useState(Platform.OS !== 'android');

  // CTA Press Animation
  const ctaScale = useRef(new Animated.Value(1)).current;

  const backgroundColor = useThemeColor({}, 'background');
  const {
    themeMode,
    toggleTheme,
    amoledEnabled,
    accentColor,
    accent,
    setAccentColor,
  } = useCustomTheme();

  const isDark = themeMode === 'dark';
  const cardBgColor = isDark ? (amoledEnabled ? '#111114' : '#26262f') : '#f1f2f6';
  const elevatedBg = isDark ? (amoledEnabled ? '#18181d' : '#1e1e26') : '#ffffff';
  const modalBgColor = isDark ? (amoledEnabled ? '#111114' : '#1e1e26') : '#ffffff';
  const adaptiveBorderColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)';
  const subtleTextColor = isDark ? '#a1a1aa' : '#52525b';
  const accentTextColor = isDark ? accent.iconDark : accent.iconLight;

  useEffect(() => {
    loadNotificationPrefs().then(setNotifPrefs);
  }, []);

  const checkCurrentPermissions = useCallback(async () => {
    const notifeeMod = getNotifee();
    if (!notifeeMod) return;

    const notifee = notifeeMod.default;
    const { AuthorizationStatus, AndroidNotificationSetting } = notifeeMod;

    try {
      const settings = await notifee.getNotificationSettings();
      const isPushOk =
        settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
        settings.authorizationStatus === AuthorizationStatus.PROVISIONAL;
      setPushGranted(isPushOk);

      if (Platform.OS === 'android') {
        const isAlarmOk = settings.android?.alarm !== AndroidNotificationSetting.DISABLED;
        setAlarmGranted(isAlarmOk);
      } else {
        setAlarmGranted(true);
      }
    } catch (error) {
      console.error('Error reading permission states:', error);
    }
  }, []);

  useEffect(() => {
    checkCurrentPermissions();
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        checkCurrentPermissions();
      }
    });

    return () => subscription.remove();
  }, [currentStep, checkCurrentPermissions]);

  const toggleNotifGiveawayPlatform = (platformId: string) => {
    fireHaptic('light');
    setNotifPrefs((prev) => ({
      ...prev,
      giveawayPlatforms: prev.giveawayPlatforms.includes(platformId)
        ? prev.giveawayPlatforms.filter((id) => id !== platformId)
        : [...prev.giveawayPlatforms, platformId],
    }));
  };

  const toggleNotifDealStore = (storeId: string) => {
    fireHaptic('light');
    setNotifPrefs((prev) => ({
      ...prev,
      dealStoreIds: prev.dealStoreIds.includes(storeId)
        ? prev.dealStoreIds.filter((id) => id !== storeId)
        : [...prev.dealStoreIds, storeId],
    }));
  };

  const persistNotifPrefs = async (prefsToSave: NotificationPrefs) => {
    await saveNotificationPrefs(prefsToSave);
    if (pushGranted) {
      await scheduleAllGiveawayTimers();
    }
  };

  const handleSaveNotifPrefs = async () => {
    fireHaptic('success');
    setNotifModalVisible(false);
    await persistNotifPrefs(notifPrefs);
  };

  const handleRequestPush = async () => {
    fireHaptic('medium');
    const notifeeMod = getNotifee();
    if (!notifeeMod) {
      setPushGranted(true);
      return;
    }

    try {
      const notifee = notifeeMod.default;
      const { AuthorizationStatus } = notifeeMod;
      const settings = await notifee.requestPermission();
      const isOk =
        settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
        settings.authorizationStatus === AuthorizationStatus.PROVISIONAL;
      setPushGranted(isOk);
      if (isOk) {
        fireHaptic('success');
        await scheduleAllGiveawayTimers();
      }
    } catch (err) {
      console.error('Push permission error:', err);
    }
  };

  const handleRequestAlarms = async () => {
    fireHaptic('medium');
    const notifeeMod = getNotifee();
    if (!notifeeMod || Platform.OS !== 'android') {
      setAlarmGranted(true);
      return;
    }

    try {
      await notifeeMod.default.openAlarmPermissionSettings();
      checkCurrentPermissions();
    } catch (err) {
      console.error('Alarm permission error:', err);
    }
  };

  const handleSelectAccent = async (id: AccentColorId) => {
    fireHaptic('light');
    await setAccentColor(id);
  };

  const handleBackStep = () => {
    if (currentStep <= 1) return;
    fireHaptic('light');
    setCurrentStep((prev) => prev - 1);
  };

  const handleNextStep = () => {
    if (currentStep === 2) {
      persistNotifPrefs(notifPrefs).catch(() => {});
    }

    if (currentStep < TOTAL_STEPS) {
      fireHaptic('light');
      setCurrentStep((prev) => prev + 1);
    } else if (agreed) {
      fireHaptic('success');
      router.replace('/(tabs)');
    }
  };

  const handleCtaPressIn = () => {
    Animated.spring(ctaScale, {
      toValue: 0.98,
      useNativeDriver: true,
      speed: 50,
      bounciness: 4,
    }).start();
  };

  const handleCtaPressOut = () => {
    Animated.spring(ctaScale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 25,
      bounciness: 6,
    }).start();
  };

  const isCtaDisabled = currentStep === TOTAL_STEPS && !agreed;
  const visibleStores = storesExpanded
    ? SUPPORTED_STORES
    : SUPPORTED_STORES.slice(0, INITIAL_VISIBLE_STORES);
  const hiddenStoresCount = SUPPORTED_STORES.length - INITIAL_VISIBLE_STORES;

  const selectedGiveawayLabels = notifPrefs.giveawayPlatforms.map(
    (id) => GIVEAWAY_PLATFORM_OPTIONS.find((opt) => opt.id === id)?.label || id
  );
  const selectedDealLabels = notifPrefs.dealStoreIds.map(
    (id) => DEALS_STORE_OPTIONS.find((opt) => opt.id === id)?.label || id
  );
  const combinedSelectedStores = Array.from(
    new Set([
      ...(notifPrefs.includeGiveaways ? selectedGiveawayLabels : []),
      ...(notifPrefs.includeDeals ? selectedDealLabels : []),
    ])
  );
  const hasAnyAlertEnabled = notifPrefs.includeGiveaways || notifPrefs.includeDeals;
  const hasCustomStores = combinedSelectedStores.length > 0;

  return (
    <View style={{ flex: 1, backgroundColor }} className="px-5 pt-14 pb-8 justify-between">
      {/* --- TOP NAVIGATION & PROGRESS BAR --- */}
      <View className="flex-row items-center justify-between mb-4">
        <View className="w-10">
          {currentStep > 1 && (
            <Pressable
              onPress={handleBackStep}
              hitSlop={10}
              style={{
                backgroundColor: cardBgColor,
                borderColor: adaptiveBorderColor,
                borderWidth: 1,
              }}
              className="w-9 h-9 rounded-full items-center justify-center active:opacity-70"
            >
              <View style={{ transform: [{ rotate: '180deg' }] }}>
                <ArrowRight2 size="16" color={isDark ? '#f4f4f5' : '#3f3f46'} variant="Linear" />
              </View>
            </Pressable>
          )}
        </View>

        <View className="items-center">
          <View className="flex-row items-center gap-1.5">
            {[1, 2, 3, 4].map((step) => {
              const isActive = step === currentStep;
              const isPast = step < currentStep;
              return (
                <View
                  key={step}
                  style={{
                    width: isActive ? 24 : 8,
                    height: 5,
                    borderRadius: 999,
                    backgroundColor: isActive
                      ? accent.primary
                      : isPast
                        ? accent.soft
                        : isDark
                          ? 'rgba(255,255,255,0.16)'
                          : 'rgba(0,0,0,0.12)',
                  }}
                />
              );
            })}
          </View>
          <ThemedText className="text-[10px] font-montBold opacity-45 mt-1.5">
            {currentStep} / {TOTAL_STEPS}
          </ThemedText>
        </View>

        <View className="w-10 items-end">
          <Pressable
            onPress={() => {
              fireHaptic('light');
              toggleTheme();
            }}
            hitSlop={10}
            style={{
              backgroundColor: cardBgColor,
              borderColor: adaptiveBorderColor,
              borderWidth: 1,
            }}
            className="w-9 h-9 rounded-full items-center justify-center active:opacity-70"
          >
            {isDark ? (
              <Sun1 size="17" color="#f4f4f5" variant="Broken" />
            ) : (
              <Moon size="17" color="#3f3f46" variant="Broken" />
            )}
          </Pressable>
        </View>
      </View>

      {/* --- STEP BODY (PLAIN VIEW FOR ANDROID FABRIC STABILITY) --- */}
      <View style={{ flex: 1 }}>
        {/* ================= STEP 1: WELCOME & SUPPORTED STORES ================= */}
        {currentStep === 1 && (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: 'space-between',
              paddingVertical: 8,
            }}
          >
            <View className="items-center">
              <View
                style={{
                  borderColor: adaptiveBorderColor,
                  borderWidth: 1,
                }}
                className="w-14 h-14 rounded-2xl overflow-hidden mb-3.5"
              >
                <Image
                  source={require('@/assets/images/FRAPP_ICON1.png')}
                  style={{ width: '100%', height: '100%' }}
                  contentFit="cover"
                />
              </View>

              <ThemedText className="text-3xl font-montBlack tracking-tight text-center">
                {t('onboarding.welcome', { defaultValue: 'Welcome to Frapp' })}
              </ThemedText>

              <ThemedText
                style={{ color: subtleTextColor }}
                className="text-center text-xs leading-relaxed font-mont px-4 mt-2"
              >
                {t('onboarding.description', {
                  defaultValue:
                    'Keep-forever game giveaways and live store discounts in one place. Local-first, no ads, no accounts.',
                })}
              </ThemedText>
            </View>

            <View
              style={{
                backgroundColor: cardBgColor,
                borderColor: adaptiveBorderColor,
                borderWidth: 1,
              }}
              className="w-full max-w-md self-center rounded-3xl p-4 my-5"
            >
              <View className="w-full h-44 items-center justify-center">
                <LottieView
                  source={require('@/assets/images/onboarding-anim.json')}
                  autoPlay
                  loop
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="contain"
                />
              </View>

              <View
                style={{
                  borderTopWidth: 1,
                  borderColor: adaptiveBorderColor,
                }}
                className="pt-3.5 mt-2"
              >
                <View className="flex-row items-center justify-between mb-2.5">
                  <ThemedText className="text-[11px] font-montBold tracking-tight">
                    Supported stores & platforms
                  </ThemedText>
                  <ThemedText
                    style={{ color: accentTextColor }}
                    className="text-[10px] font-montBold"
                  >
                    {SUPPORTED_STORES.length} supported
                  </ThemedText>
                </View>

                <View className="flex-row flex-wrap gap-1.5">
                  {visibleStores.map((storeName) => (
                    <View
                      key={storeName}
                      style={{
                        backgroundColor: elevatedBg,
                        borderColor: adaptiveBorderColor,
                        borderWidth: 1,
                      }}
                      className="px-2 py-1 rounded-full"
                    >
                      <ThemedText className="text-[10px] font-montBold opacity-85">
                        {storeName}
                      </ThemedText>
                    </View>
                  ))}

                  <Pressable
                    onPress={() => {
                      fireHaptic('light');
                      setStoresExpanded((prev) => !prev);
                    }}
                    style={{
                      backgroundColor: accent.tintBg,
                      borderColor: accent.primary,
                      borderWidth: 1,
                    }}
                    className="px-2.5 py-1 rounded-full active:opacity-75"
                  >
                    <ThemedText
                      style={{ color: accentTextColor }}
                      className="text-[10px] font-montBold"
                    >
                      {storesExpanded ? 'Show less' : `+${hiddenStoresCount} more`}
                    </ThemedText>
                  </Pressable>
                </View>
              </View>
            </View>

            <View className="h-1" />
          </ScrollView>
        )}

        {/* ================= STEP 2: SIMPLE NOTIFICATION PREFERENCES ================= */}
        {currentStep === 2 && (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: 'center',
              paddingVertical: 10,
            }}
          >
            <View className="w-full max-w-md self-center">
              <ThemedText className="text-2xl font-montBlack tracking-tight mb-1.5">
                What should we alert you about?
              </ThemedText>
              <ThemedText
                style={{ color: subtleTextColor }}
                className="text-xs leading-relaxed font-mont mb-5"
              >
                Choose what kind of drops you want to hear about. You can change this anytime in Settings.
              </ThemedText>

              <View className="gap-3">
                {/* 1. Free Games Toggle Card */}
                <Pressable
                  onPress={() => {
                    fireHaptic('light');
                    setNotifPrefs((p) => ({ ...p, includeGiveaways: !p.includeGiveaways }));
                  }}
                  style={{
                    backgroundColor: cardBgColor,
                    borderColor: notifPrefs.includeGiveaways ? accent.primary : adaptiveBorderColor,
                    borderWidth: 1,
                  }}
                  className="p-4 rounded-3xl flex-row items-center justify-between gap-3 active:opacity-85"
                >
                  <View className="flex-1">
                    <ThemedText className="font-montBlack text-sm tracking-tight">
                      Free games to keep
                    </ThemedText>
                    <ThemedText
                      style={{ color: subtleTextColor }}
                      className="text-[11px] leading-snug font-mont mt-1"
                    >
                      Get pinged when paid games go 100% free on Epic, Steam, GOG & more.
                    </ThemedText>
                  </View>

                  <View
                    style={{
                      backgroundColor: notifPrefs.includeGiveaways ? accent.primary : elevatedBg,
                      borderColor: notifPrefs.includeGiveaways ? accent.primary : adaptiveBorderColor,
                      borderWidth: 1,
                    }}
                    className="px-3 py-1.5 rounded-full shrink-0"
                  >
                    <Text
                      style={{
                        color: notifPrefs.includeGiveaways ? '#ffffff' : subtleTextColor,
                      }}
                      className="font-montBlack text-[10px] uppercase tracking-wider"
                    >
                      {notifPrefs.includeGiveaways ? 'On' : 'Off'}
                    </Text>
                  </View>
                </Pressable>

                {/* 2. Big Store Discounts Toggle Card + Inline Discount Picker */}
                <View
                  style={{
                    backgroundColor: cardBgColor,
                    borderColor: notifPrefs.includeDeals ? accent.primary : adaptiveBorderColor,
                    borderWidth: 1,
                  }}
                  className="p-4 rounded-3xl"
                >
                  <Pressable
                    onPress={() => {
                      fireHaptic('light');
                      setNotifPrefs((p) => ({ ...p, includeDeals: !p.includeDeals }));
                    }}
                    className="flex-row items-center justify-between gap-3 active:opacity-85"
                  >
                    <View className="flex-1">
                      <ThemedText className="font-montBlack text-sm tracking-tight">
                        Big store discounts
                      </ThemedText>
                      <ThemedText
                        style={{ color: subtleTextColor }}
                        className="text-[11px] leading-snug font-mont mt-1"
                      >
                        Alerts when games hit steep price drops across PC storefronts.
                      </ThemedText>
                    </View>

                    <View
                      style={{
                        backgroundColor: notifPrefs.includeDeals ? accent.primary : elevatedBg,
                        borderColor: notifPrefs.includeDeals ? accent.primary : adaptiveBorderColor,
                        borderWidth: 1,
                      }}
                      className="px-3 py-1.5 rounded-full shrink-0"
                    >
                      <Text
                        style={{
                          color: notifPrefs.includeDeals ? '#ffffff' : subtleTextColor,
                        }}
                        className="font-montBlack text-[10px] uppercase tracking-wider"
                      >
                        {notifPrefs.includeDeals ? 'On' : 'Off'}
                      </Text>
                    </View>
                  </Pressable>

                  {notifPrefs.includeDeals && (
                    <View
                      style={{ borderTopWidth: 1, borderColor: adaptiveBorderColor }}
                      className="pt-3 mt-3.5"
                    >
                      <ThemedText
                        style={{ color: subtleTextColor }}
                        className="text-[11px] font-montBold mb-2"
                      >
                        Only notify me for discounts of at least:
                      </ThemedText>
                      <View className="flex-row gap-2">
                        {[50, 70, 80, 90].map((pct) => {
                          const selected = notifPrefs.minDealDiscount === pct;
                          return (
                            <Pressable
                              key={pct}
                              onPress={() => {
                                fireHaptic('light');
                                setNotifPrefs((p) => ({ ...p, minDealDiscount: pct }));
                              }}
                              style={{
                                backgroundColor: selected ? '#22c55e' : elevatedBg,
                                borderColor: selected ? '#22c55e' : adaptiveBorderColor,
                                borderWidth: 1,
                              }}
                              className="flex-1 py-2 rounded-xl items-center active:opacity-75"
                            >
                              <Text
                                style={{
                                  color: selected ? '#ffffff' : isDark ? '#d4d4d8' : '#3f3f46',
                                }}
                                className="text-[11px] font-montBlack"
                              >
                                {pct}%+
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  )}
                </View>

                {/* 3. Where Do You Play? (Store Filter Card) */}
                {hasAnyAlertEnabled ? (
                  <View
                    style={{
                      backgroundColor: cardBgColor,
                      borderColor: adaptiveBorderColor,
                      borderWidth: 1,
                    }}
                    className="p-4 rounded-3xl"
                  >
                    <View className="flex-row items-center justify-between gap-2 mb-1">
                      <ThemedText className="font-montBlack text-sm tracking-tight">
                        Where do you play?
                      </ThemedText>
                      <ThemedText
                        style={{ color: accentTextColor }}
                        className="text-[10px] font-montBold"
                      >
                        {hasCustomStores ? `${combinedSelectedStores.length} selected` : 'All stores'}
                      </ThemedText>
                    </View>

                    <ThemedText
                      style={{ color: subtleTextColor }}
                      className="text-[11px] leading-snug font-mont"
                    >
                      {hasCustomStores
                        ? 'We will only send alerts for the stores and platforms below.'
                        : 'Watching everywhere by default so you never miss a drop. Want only Steam, Epic, or PlayStation?'}
                    </ThemedText>

                    {hasCustomStores && (
                      <View className="flex-row flex-wrap gap-1.5 mt-3">
                        {combinedSelectedStores.slice(0, 6).map((label) => (
                          <View
                            key={label}
                            style={{
                              backgroundColor: elevatedBg,
                              borderColor: adaptiveBorderColor,
                              borderWidth: 1,
                            }}
                            className="px-2.5 py-1 rounded-full"
                          >
                            <ThemedText className="text-[10px] font-montBold">{label}</ThemedText>
                          </View>
                        ))}
                        {combinedSelectedStores.length > 6 && (
                          <View
                            style={{ backgroundColor: accent.tintBg }}
                            className="px-2.5 py-1 rounded-full"
                          >
                            <ThemedText
                              style={{ color: accentTextColor }}
                              className="text-[10px] font-montBold"
                            >
                              +{combinedSelectedStores.length - 6} more
                            </ThemedText>
                          </View>
                        )}
                      </View>
                    )}

                    <Pressable
                      onPress={() => {
                        fireHaptic('light');
                        setNotifModalVisible(true);
                      }}
                      style={{
                        backgroundColor: elevatedBg,
                        borderColor: accent.primary,
                        borderWidth: 1,
                      }}
                      className="w-full py-2.5 rounded-2xl items-center justify-center mt-3.5 active:opacity-75"
                    >
                      <ThemedText
                        style={{ color: accentTextColor }}
                        className="font-montBlack text-xs tracking-wide"
                      >
                        {hasCustomStores ? 'Edit My Stores' : 'Pick Specific Stores (Optional)'}
                      </ThemedText>
                    </Pressable>
                  </View>
                ) : (
                  <View
                    style={{
                      backgroundColor: cardBgColor,
                      borderColor: adaptiveBorderColor,
                      borderWidth: 1,
                    }}
                    className="p-4 rounded-3xl"
                  >
                    <ThemedText className="font-montBold text-xs">
                      Alerts paused
                    </ThemedText>
                    <ThemedText
                      style={{ color: subtleTextColor }}
                      className="text-[11px] leading-snug font-mont mt-1"
                    >
                      No problem—Frapp will stay quiet. You can still browse all giveaways and deals in the app anytime.
                    </ThemedText>
                  </View>
                )}
              </View>
            </View>
          </ScrollView>
        )}

        {/* ================= STEP 3: PERMISSIONS & APPEARANCE ================= */}
        {currentStep === 3 && (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: 'center',
              paddingVertical: 12,
            }}
          >
            <View className="w-full max-w-md self-center">
              <ThemedText className="text-2xl font-montBlack tracking-tight mb-2">
                {t('onboarding.permissionsTitle', { defaultValue: 'Alerts & appearance' })}
              </ThemedText>

              <ThemedText
                style={{ color: subtleTextColor }}
                className="text-xs leading-relaxed font-mont mb-6"
              >
                {t('onboarding.permissionsSubtitle', {
                  defaultValue:
                    'Turn on notifications so Frapp can reach you before free games expire. Everything here is optional.',
                })}
              </ThemedText>

              <View className="gap-3">
                {/* 1. Push Notifications Row */}
                <View
                  style={{
                    backgroundColor: cardBgColor,
                    borderColor: pushGranted ? 'rgba(34, 197, 94, 0.35)' : adaptiveBorderColor,
                    borderWidth: 1,
                  }}
                  className="flex-row items-center justify-between p-4 rounded-3xl"
                >
                  <View className="flex-1 mr-3">
                    <ThemedText className="font-montBlack text-xs tracking-tight">
                      {t('onboarding.pushTitle', { defaultValue: 'Push notifications' })}
                    </ThemedText>
                    <ThemedText
                      style={{ color: subtleTextColor }}
                      className="text-[11px] leading-snug font-mont mt-1"
                    >
                      {t('onboarding.pushDesc', {
                        defaultValue: 'Heads-up when free games or major discounts drop.',
                      })}
                    </ThemedText>
                  </View>

                  <Pressable
                    onPress={handleRequestPush}
                    disabled={pushGranted}
                    style={{
                      backgroundColor: pushGranted ? 'rgba(34, 197, 94, 0.14)' : accent.primary,
                    }}
                    className="px-3.5 py-2 rounded-full shrink-0 active:opacity-80"
                  >
                    <Text
                      style={{ color: pushGranted ? '#22c55e' : '#ffffff' }}
                      className="font-montBlack text-[10px] uppercase tracking-wider"
                    >
                      {pushGranted
                        ? t('onboarding.granted', { defaultValue: 'Enabled' })
                        : t('onboarding.allow', { defaultValue: 'Allow' })}
                    </Text>
                  </Pressable>
                </View>

                {/* 2. Exact Reminders Row */}
                <View
                  style={{
                    backgroundColor: cardBgColor,
                    borderColor: alarmGranted ? 'rgba(34, 197, 94, 0.35)' : adaptiveBorderColor,
                    borderWidth: 1,
                  }}
                  className="flex-row items-center justify-between p-4 rounded-3xl"
                >
                  <View className="flex-1 mr-3">
                    <ThemedText className="font-montBlack text-xs tracking-tight">
                      {t('onboarding.alarmTitle', { defaultValue: 'Exact reminders' })}
                    </ThemedText>
                    <ThemedText
                      style={{ color: subtleTextColor }}
                      className="text-[11px] leading-snug font-mont mt-1"
                    >
                      {t('onboarding.alarmDesc', {
                        defaultValue: '24-hour expiration reminders for games in your saved list.',
                      })}
                    </ThemedText>
                  </View>

                  <Pressable
                    onPress={handleRequestAlarms}
                    disabled={alarmGranted}
                    style={{
                      backgroundColor: alarmGranted ? 'rgba(34, 197, 94, 0.14)' : elevatedBg,
                      borderColor: alarmGranted ? 'transparent' : adaptiveBorderColor,
                      borderWidth: alarmGranted ? 0 : 1,
                    }}
                    className="px-3.5 py-2 rounded-full shrink-0 active:opacity-80"
                  >
                    <Text
                      style={{ color: alarmGranted ? '#22c55e' : accentTextColor }}
                      className="font-montBlack text-[10px] uppercase tracking-wider"
                    >
                      {alarmGranted
                        ? t('onboarding.granted', { defaultValue: 'Enabled' })
                        : t('onboarding.setup', { defaultValue: 'Set up' })}
                    </Text>
                  </Pressable>
                </View>

                {/* 3. Accent Picker */}
                <View
                  style={{
                    backgroundColor: cardBgColor,
                    borderColor: adaptiveBorderColor,
                    borderWidth: 1,
                  }}
                  className="p-4 rounded-3xl"
                >
                  <View className="flex-row items-center justify-between mb-3">
                    <ThemedText className="font-montBlack text-xs tracking-tight">
                      Accent color
                    </ThemedText>
                    <ThemedText
                      style={{ color: accentTextColor }}
                      className="text-[10px] font-montBold uppercase tracking-wider"
                    >
                      {accent.label}
                    </ThemedText>
                  </View>

                  <View className="flex-row items-center justify-between gap-2">
                    {ACCENT_OPTIONS.map((option) => {
                      const isSelected = option.id === accentColor;
                      return (
                        <Pressable
                          key={option.id}
                          onPress={() => handleSelectAccent(option.id)}
                          style={{
                            backgroundColor: isSelected ? option.tintBg : elevatedBg,
                            borderColor: isSelected ? option.primary : adaptiveBorderColor,
                            borderWidth: isSelected ? 1.5 : 1,
                          }}
                          className="flex-1 py-2.5 rounded-2xl items-center justify-center active:opacity-75"
                        >
                          <View
                            style={{
                              backgroundColor: option.primary,
                              borderWidth: isSelected ? 2 : 0,
                              borderColor: '#ffffff',
                            }}
                            className="w-5 h-5 rounded-full"
                          />
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </View>
            </View>
          </ScrollView>
        )}

        {/* ================= STEP 4: PRIVACY & TERMS ================= */}
        {currentStep === 4 && (
          <View className="flex-1 justify-between py-2 max-w-md w-full self-center">
            <View>
              <ThemedText className="text-2xl font-montBlack tracking-tight mb-1.5">
                {t('onboarding.legalTitle', { defaultValue: 'Before you jump in' })}
              </ThemedText>

              <ThemedText
                style={{ color: subtleTextColor }}
                className="text-xs leading-relaxed font-mont"
              >
                {t('onboarding.legalSubtitle', {
                  defaultValue: 'Frapp stays on your device—no accounts, no trackers, no ad networks.',
                })}
              </ThemedText>
            </View>

            <View
              style={{
                backgroundColor: cardBgColor,
                borderColor: adaptiveBorderColor,
                borderWidth: 1,
              }}
              className="flex-1 my-4 rounded-3xl p-4"
            >
              <ScrollView showsVerticalScrollIndicator={true} className="pr-1">
                <ThemedText
                  style={{ color: accentTextColor }}
                  className="text-[11px] font-montBlack uppercase tracking-wider mb-1.5"
                >
                  {t('onboarding.privacyHeader', { defaultValue: 'Privacy' })}
                </ThemedText>

                <ThemedText
                  style={{ color: subtleTextColor }}
                  className="text-xs leading-relaxed mb-4 font-mont"
                >
                  {t('onboarding.privacyBody', {
                    defaultValue:
                      'Frapp is an open-source, local-first aggregator. We do not run user accounts, collect personal data, or record telemetry. Your saved games, filters, and alert preferences stay on your phone.',
                  })}
                </ThemedText>

                <View
                  style={{ borderTopWidth: 1, borderColor: adaptiveBorderColor }}
                  className="pt-3.5"
                >
                  <ThemedText
                    style={{ color: accentTextColor }}
                    className="text-[11px] font-montBlack uppercase tracking-wider mb-1.5"
                  >
                    {t('report.attributionCard.title', {
                      defaultValue: 'Third-party data',
                    })}
                  </ThemedText>

                  <ThemedText
                    style={{ color: subtleTextColor }}
                    className="text-xs leading-relaxed font-mont"
                  >
                    {t('report.attributionCard.description', {
                      defaultValue:
                        'Listings are fetched directly from the public GamerPower and CheapShark APIs. Frapp does not modify store prices or control external availability.',
                    })}
                  </ThemedText>
                </View>
              </ScrollView>
            </View>

            <Pressable
              onPress={() => {
                fireHaptic('light');
                setAgreed((prev) => !prev);
              }}
              style={{
                backgroundColor: agreed ? accent.tintBg : cardBgColor,
                borderColor: agreed ? accent.primary : adaptiveBorderColor,
                borderWidth: 1,
              }}
              className="flex-row items-center gap-3 p-3.5 rounded-2xl mb-3 active:opacity-85"
            >
              <View
                style={{
                  backgroundColor: agreed ? accent.primary : 'transparent',
                  borderColor: agreed
                    ? accent.primary
                    : isDark
                      ? 'rgba(255,255,255,0.28)'
                      : 'rgba(0,0,0,0.25)',
                }}
                className="w-5 h-5 rounded-md border-2 items-center justify-center shrink-0"
              >
                {agreed && <View className="w-2 h-2 rounded-sm bg-white" />}
              </View>

              <ThemedText className="font-montBold text-xs leading-snug flex-1">
                {t('onboarding.consentLabel', {
                  defaultValue: 'I accept the Terms of Service & Privacy Statement',
                })}
              </ThemedText>
            </Pressable>
          </View>
        )}
      </View>

      {/* --- STICKY FOOTER CTA --- */}
      <View className="w-full max-w-md self-center pt-2">
        <Animated.View style={{ transform: [{ scale: ctaScale }] }}>
          <Pressable
            onPressIn={handleCtaPressIn}
            onPressOut={handleCtaPressOut}
            onPress={handleNextStep}
            disabled={isCtaDisabled}
            style={[
              {
                backgroundColor: isCtaDisabled
                  ? isDark
                    ? '#27272a'
                    : '#e4e4e7'
                  : accent.primary,
              },
              !isCtaDisabled &&
                Platform.select({
                  ios: {
                    shadowColor: accent.primary,
                    shadowOffset: { width: 0, height: 6 },
                    shadowOpacity: 0.28,
                    shadowRadius: 12,
                  },
                  android: { elevation: 4 },
                }),
            ]}
            className="w-full h-14 rounded-full flex-row items-center justify-center gap-2"
          >
            <Text
              style={{
                color: isCtaDisabled
                  ? isDark
                    ? '#71717a'
                    : '#a1a1aa'
                  : '#ffffff',
              }}
              className="font-montBlack text-sm tracking-wide"
            >
              {currentStep === 1
                ? t('onboarding.btnStep1', { defaultValue: 'Continue' })
                : currentStep === 2
                  ? 'Continue'
                  : currentStep === 3
                    ? t('onboarding.btnStep2', { defaultValue: 'Continue' })
                    : t('onboarding.btnStep3', { defaultValue: 'Start Exploring' })}
            </Text>

            <ArrowRight2
              size="16"
              color={
                isCtaDisabled
                  ? isDark
                    ? '#71717a'
                    : '#a1a1aa'
                  : '#ffffff'
              }
              variant="Bold"
            />
          </Pressable>
        </Animated.View>

        <ThemedText className="text-zinc-400 dark:text-zinc-600 text-[11px] text-center font-mont tracking-widest mt-4">
          {t('onboarding.versionLabel', { defaultValue: 'Frapp • v1.1.8' })}
        </ThemedText>
      </View>

      {/* --- STORE PICKER MODAL (PLAIN-LANGUAGE VERSION OF SETTINGS MODAL) --- */}
      <Modal
        visible={notifModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setNotifModalVisible(false)}
      >
        <View className="flex-1 bg-black/60 justify-center items-center px-5">
          <Pressable
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
            onPress={() => setNotifModalVisible(false)}
          />
          <View
            style={{
              backgroundColor: modalBgColor,
              borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
              borderWidth: 1,
              maxHeight: '82%',
            }}
            className="w-full rounded-3xl p-5 shadow-2xl"
          >
            <View className="flex-row items-center justify-between mb-1">
              <ThemedText className="font-montBlack text-base tracking-tight">
                Where do you play?
              </ThemedText>
              <Pressable
                onPress={() => setNotifModalVisible(false)}
                hitSlop={10}
                className="active:opacity-60"
              >
                <CloseCircle size="22" color={isDark ? '#a1a1aa' : '#71717a'} variant="Broken" />
              </Pressable>
            </View>

            <ThemedText
              style={{ color: subtleTextColor }}
              className="font-mont text-[11px] leading-snug mb-4"
            >
              Tap the launchers or consoles you use. Leave on “All” if you want alerts from everywhere.
            </ThemedText>

            <ScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator={false}>
              {/* Free Games Platforms */}
              {notifPrefs.includeGiveaways && (
                <View className="mb-5">
                  <ThemedText className="text-xs font-montBlack tracking-tight">
                    Free games (PC, Console & Mobile)
                  </ThemedText>
                  <ThemedText
                    style={{ color: subtleTextColor }}
                    className="text-[11px] font-mont mt-0.5 mb-2.5"
                  >
                    Choose where you claim keep-forever giveaways.
                  </ThemedText>

                  <View className="flex-row flex-wrap gap-1.5">
                    <Pressable
                      onPress={() => {
                        fireHaptic('light');
                        setNotifPrefs((p) => ({ ...p, giveawayPlatforms: [] }));
                      }}
                      style={{
                        backgroundColor:
                          notifPrefs.giveawayPlatforms.length === 0
                            ? accent.primary
                            : cardBgColor,
                        borderColor:
                          notifPrefs.giveawayPlatforms.length === 0
                            ? accent.primary
                            : adaptiveBorderColor,
                        borderWidth: 1,
                      }}
                      className="px-3 py-1.5 rounded-full active:opacity-75"
                    >
                      <ThemedText
                        style={{
                          color:
                            notifPrefs.giveawayPlatforms.length === 0
                              ? '#ffffff'
                              : isDark
                                ? '#d4d4d8'
                                : '#3f3f46',
                        }}
                        className="text-[11px] font-montBold"
                      >
                        All
                      </ThemedText>
                    </Pressable>

                    {GIVEAWAY_PLATFORM_OPTIONS.map((opt) => {
                      const selected = notifPrefs.giveawayPlatforms.includes(opt.id);
                      return (
                        <Pressable
                          key={opt.id}
                          onPress={() => toggleNotifGiveawayPlatform(opt.id)}
                          style={{
                            backgroundColor: selected ? accent.primary : cardBgColor,
                            borderColor: selected ? accent.primary : adaptiveBorderColor,
                            borderWidth: 1,
                          }}
                          className="px-3 py-1.5 rounded-full active:opacity-75"
                        >
                          <ThemedText
                            style={{
                              color: selected ? '#ffffff' : isDark ? '#d4d4d8' : '#3f3f46',
                            }}
                            className="text-[11px] font-montBold"
                          >
                            {opt.label}
                          </ThemedText>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* Store Discounts */}
              {notifPrefs.includeDeals && (
                <View className="mb-4">
                  <ThemedText className="text-xs font-montBlack tracking-tight">
                    Store sales (PC shops)
                  </ThemedText>
                  <ThemedText
                    style={{ color: subtleTextColor }}
                    className="text-[11px] font-mont mt-0.5 mb-2.5"
                  >
                    Choose which stores to watch for {notifPrefs.minDealDiscount}%+ discounts.
                  </ThemedText>

                  <View className="flex-row flex-wrap gap-1.5">
                    <Pressable
                      onPress={() => {
                        fireHaptic('light');
                        setNotifPrefs((p) => ({ ...p, dealStoreIds: [] }));
                      }}
                      style={{
                        backgroundColor:
                          notifPrefs.dealStoreIds.length === 0 ? accent.primary : cardBgColor,
                        borderColor:
                          notifPrefs.dealStoreIds.length === 0
                            ? accent.primary
                            : adaptiveBorderColor,
                        borderWidth: 1,
                      }}
                      className="px-3 py-1.5 rounded-full active:opacity-75"
                    >
                      <ThemedText
                        style={{
                          color:
                            notifPrefs.dealStoreIds.length === 0
                              ? '#ffffff'
                              : isDark
                                ? '#d4d4d8'
                                : '#3f3f46',
                        }}
                        className="text-[11px] font-montBold"
                      >
                        All
                      </ThemedText>
                    </Pressable>

                    {DEALS_STORE_OPTIONS.filter((s) => s.id !== 'all').map((store) => {
                      const selected = notifPrefs.dealStoreIds.includes(store.id);
                      return (
                        <Pressable
                          key={store.id}
                          onPress={() => toggleNotifDealStore(store.id)}
                          style={{
                            backgroundColor: selected ? accent.primary : cardBgColor,
                            borderColor: selected ? accent.primary : adaptiveBorderColor,
                            borderWidth: 1,
                          }}
                          className="px-3 py-1.5 rounded-full active:opacity-75"
                        >
                          <ThemedText
                            style={{
                              color: selected ? '#ffffff' : isDark ? '#d4d4d8' : '#3f3f46',
                            }}
                            className="text-[11px] font-montBold"
                          >
                            {store.label}
                          </ThemedText>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}
            </ScrollView>

            <Pressable
              onPress={handleSaveNotifPrefs}
              style={{ backgroundColor: accent.primary }}
              className="w-full py-3.5 rounded-2xl items-center justify-center mt-2 active:opacity-85"
            >
              <Text className="text-white font-montBlack text-xs tracking-wide">
                Save Store Choices
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}