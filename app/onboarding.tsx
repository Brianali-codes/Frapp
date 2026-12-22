import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Pressable,
  ScrollView,
  Platform,
  Animated,
  AppState,
  Text,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import LottieView from 'lottie-react-native';
import SecuritySafe from 'iconsax-react-nativejs/dist/cjs/SecuritySafe';
import Eye from 'iconsax-react-nativejs/dist/cjs/Eye';
import ArrowRight2 from 'iconsax-react-nativejs/dist/cjs/ArrowRight2';
import TickCircle from 'iconsax-react-nativejs/dist/cjs/TickCircle';
import Notification from 'iconsax-react-nativejs/dist/cjs/Notification';
import TimerStart from 'iconsax-react-nativejs/dist/cjs/TimerStart';
import ShieldTick from 'iconsax-react-nativejs/dist/cjs/ShieldTick';
import Moon from 'iconsax-react-nativejs/dist/cjs/Moon';
import Sun1 from 'iconsax-react-nativejs/dist/cjs/Sun1';
import Gift from 'iconsax-react-nativejs/dist/cjs/Gift';
import Flash from 'iconsax-react-nativejs/dist/cjs/Flash';
import Lock1 from 'iconsax-react-nativejs/dist/cjs/Lock1';
import ColorSwatch from 'iconsax-react-nativejs/dist/cjs/ColorSwatch';

import { ThemedText } from '@/components/ThemedText';
import { useThemeColor } from '@/hooks/useThemeColor';
import { ACCENT_OPTIONS, AccentColorId, useCustomTheme } from '@/context/ThemeContext';

const TOTAL_STEPS = 3;

const TRACKED_STORES = [
  { name: 'Steam', icon: 'https://www.svgrepo.com/show/452107/steam.svg' },
  { name: 'Epic', icon: 'https://www.cheapshark.com/img/stores/icons/24.png' },
  { name: 'GOG', icon: 'https://www.cheapshark.com/img/stores/icons/6.png' },
  { name: 'itch.io', icon: 'https://www.svgrepo.com/show/452232/itch-io.svg' },
];

// Lazy-load Notifee so Web previews / Expo Go never crash on import
function getNotifeeModule(): any | null {
  if (Platform.OS === 'web') return null;
  try {
    return require('@notifee/react-native');
  } catch {
    return null;
  }
}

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

  // Permission States
  const [pushGranted, setPushGranted] = useState(false);
  const [alarmGranted, setAlarmGranted] = useState(Platform.OS !== 'android');

  // Step Transition & CTA Press Animations
  const stepFade = useRef(new Animated.Value(1)).current;
  const stepSlide = useRef(new Animated.Value(0)).current;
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
  const adaptiveBorderColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)';
  const accentTextColor = isDark ? accent.iconDark : accent.iconLight;

  const checkCurrentPermissions = useCallback(async () => {
    const notifeeMod = getNotifeeModule();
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

  // Refresh permission states on step change and whenever user returns from Android Settings
  useEffect(() => {
    checkCurrentPermissions();
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        checkCurrentPermissions();
      }
    });

    return () => subscription.remove();
  }, [currentStep, checkCurrentPermissions]);

  // Animate step entrance cleanly
  useEffect(() => {
    stepFade.setValue(0);
    stepSlide.setValue(14);
    Animated.parallel([
      Animated.timing(stepFade, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.spring(stepSlide, {
        toValue: 0,
        friction: 8,
        tension: 70,
        useNativeDriver: true,
      }),
    ]).start();
  }, [currentStep, stepFade, stepSlide]);

  const handleRequestPush = async () => {
    fireHaptic('medium');
    const notifeeMod = getNotifeeModule();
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
      if (isOk) fireHaptic('success');
    } catch (err) {
      console.error('Push permission error:', err);
    }
  };

  const handleRequestAlarms = async () => {
    fireHaptic('medium');
    const notifeeMod = getNotifeeModule();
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
      toValue: 0.97,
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

  const isCtaDisabled = currentStep === 3 && !agreed;
  const readyPermissionsCount = (pushGranted ? 1 : 0) + (alarmGranted ? 1 : 0);

  return (
    <View style={{ flex: 1, backgroundColor }} className="px-5 pt-14 pb-8 justify-between">
      {/* --- TOP NAVIGATION & PROGRESS BAR --- */}
      <View className="flex-row items-center justify-between mb-3">
        {/* Back Button (Steps 2 & 3) */}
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

        {/* Segmented Progress Indicator */}
        <View className="items-center">
          <View className="flex-row items-center gap-1.5">
            {[1, 2, 3].map((step) => {
              const isActive = step === currentStep;
              const isPast = step < currentStep;
              return (
                <View
                  key={step}
                  style={{
                    width: isActive ? 26 : 8,
                    height: 6,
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
          <ThemedText className="text-[9px] font-montBold uppercase tracking-widest opacity-50 mt-1.5">
            Step {currentStep} of {TOTAL_STEPS}
          </ThemedText>
        </View>

        {/* Live Theme Toggle */}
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

      {/* --- ANIMATED STEP BODY --- */}
      <Animated.View
        style={{
          flex: 1,
          opacity: stepFade,
          transform: [{ translateY: stepSlide }],
        }}
      >
        {/* ================= STEP 1: WELCOME SHOWCASE ================= */}
        {currentStep === 1 && (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: 'space-between',
              paddingVertical: 12,
            }}
          >
            {/* Brand Identity Header */}
            <View className="items-center">
              <View
                style={[
                  {
                    backgroundColor: accent.primary,
                    borderColor: accent.tintBg,
                    borderWidth: 3,
                  },
                  Platform.select({
                    ios: {
                      shadowColor: accent.primary,
                      shadowOffset: { width: 0, height: 8 },
                      shadowOpacity: 0.35,
                      shadowRadius: 14,
                    },
                    android: { elevation: 6 },
                  }),
                ]}
                className="w-16 h-16 rounded-3xl overflow-hidden mb-3.5"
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

              <View
                style={{
                  backgroundColor: accent.tintBg,
                  borderColor: accent.primary,
                  borderWidth: 1,
                }}
                className="px-3 py-1 rounded-full mt-2"
              >
                <ThemedText
                  style={{ color: accentTextColor }}
                  className="font-montBlack text-[10px] uppercase tracking-wider"
                >
                  {t('onboarding.title2', { defaultValue: 'Giveaways & Deals in One Radar' })}
                </ThemedText>
              </View>
            </View>

            {/* Framed Hero Animation Card */}
            <View
              style={{
                backgroundColor: cardBgColor,
                borderColor: adaptiveBorderColor,
                borderWidth: 1,
              }}
              className="w-full max-w-sm self-center rounded-3xl p-4 my-5 overflow-hidden relative"
            >
              {/* Soft Ambient Corner Tint */}
              <View
                pointerEvents="none"
                style={{
                  backgroundColor: accent.tintBg,
                  width: 150,
                  height: 150,
                  borderRadius: 999,
                  position: 'absolute',
                  top: -50,
                  right: -40,
                }}
              />

              <View className="w-full h-48 items-center justify-center">
                <LottieView
                  source={require('@/assets/images/onboarding-anim.json')}
                  autoPlay
                  loop
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="contain"
                />
              </View>

              {/* Storefront Strip */}
              <View
                style={{
                  borderTopWidth: 1,
                  borderColor: adaptiveBorderColor,
                }}
                className="flex-row items-center justify-between pt-3 mt-1"
              >
                <ThemedText className="text-[10px] font-montBold uppercase tracking-wider opacity-60">
                  Tracking
                </ThemedText>
                <View className="flex-row items-center gap-2">
                  {TRACKED_STORES.map((store) => (
                    <View
                      key={store.name}
                      style={{
                        backgroundColor: elevatedBg,
                        borderColor: adaptiveBorderColor,
                        borderWidth: 1,
                      }}
                      className="flex-row items-center gap-1 px-2 py-1 rounded-full"
                    >
                      <Image
                        source={{ uri: store.icon }}
                        style={{ width: 12, height: 12, borderRadius: 2 }}
                        contentFit="contain"
                      />
                      <ThemedText className="text-[9px] font-montBold">
                        {store.name}
                      </ThemedText>
                    </View>
                  ))}
                </View>
              </View>
            </View>

            {/* Concise Value Highlights */}
            <View className="w-full max-w-md self-center">
              <ThemedText className="text-center font-montBlack text-base leading-snug tracking-tight mb-1.5">
                {t('onboarding.title', {
                  defaultValue: 'Never miss a free game drop again.',
                })}
              </ThemedText>
              <ThemedText className="text-zinc-500 dark:text-zinc-400 text-center text-xs leading-relaxed font-mont px-2 mb-4">
                {t('onboarding.description', {
                  defaultValue:
                    '100% free keep-forever giveaways and live store discounts—aggregated locally with zero ads or accounts.',
                })}
              </ThemedText>

              <View className="flex-row items-center justify-center flex-wrap gap-2">
                <View
                  style={{ backgroundColor: cardBgColor, borderColor: adaptiveBorderColor, borderWidth: 1 }}
                  className="px-3 py-1.5 rounded-full flex-row items-center gap-1.5"
                >
                  <Gift size="12" color="#22c55e" variant="Bold" />
                  <ThemedText className="text-[10px] font-montBold">100% Free Drops</ThemedText>
                </View>
                <View
                  style={{ backgroundColor: cardBgColor, borderColor: adaptiveBorderColor, borderWidth: 1 }}
                  className="px-3 py-1.5 rounded-full flex-row items-center gap-1.5"
                >
                  <Flash size="12" color={accent.soft} variant="Bold" />
                  <ThemedText className="text-[10px] font-montBold">Live Price Alerts</ThemedText>
                </View>
                <View
                  style={{ backgroundColor: cardBgColor, borderColor: adaptiveBorderColor, borderWidth: 1 }}
                  className="px-3 py-1.5 rounded-full flex-row items-center gap-1.5"
                >
                  <Lock1 size="12" color={accentTextColor} variant="Bold" />
                  <ThemedText className="text-[10px] font-montBold">Zero Ads</ThemedText>
                </View>
              </View>
            </View>
          </ScrollView>
        )}

        {/* ================= STEP 2: ALERTS & STYLE ================= */}
        {currentStep === 2 && (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: 'space-between',
              paddingVertical: 12,
            }}
          >
            <View className="items-center mb-4">
              <View
                style={{
                  backgroundColor: accent.tintBg,
                  borderColor: accent.primary,
                  borderWidth: 1,
                }}
                className="w-14 h-14 rounded-2xl items-center justify-center mb-3"
              >
                <ShieldTick size="28" color={accent.primary} variant="Bold" />
              </View>

              <ThemedText className="text-2xl font-montBlack tracking-tight text-center">
                {t('onboarding.permissionsTitle', { defaultValue: 'Stay Ahead of Drops' })}
              </ThemedText>

              <ThemedText className="text-zinc-500 dark:text-zinc-400 text-xs text-center px-4 mt-1.5 leading-relaxed font-mont">
                {t('onboarding.permissionsSubtitle', {
                  defaultValue:
                    'Enable alerts so Frapp can ping you before free games expire. Everything is optional and adjustable anytime in Settings.',
                })}
              </ThemedText>

              <View
                style={{
                  backgroundColor:
                    readyPermissionsCount === 2 ? 'rgba(34, 197, 94, 0.14)' : cardBgColor,
                  borderColor:
                    readyPermissionsCount === 2 ? 'rgba(34, 197, 94, 0.35)' : adaptiveBorderColor,
                  borderWidth: 1,
                }}
                className="px-3 py-1 rounded-full mt-3 flex-row items-center gap-1.5"
              >
                <View
                  style={{
                    backgroundColor: readyPermissionsCount === 2 ? '#22c55e' : accent.primary,
                  }}
                  className="w-1.5 h-1.5 rounded-full"
                />
                <ThemedText
                  style={{
                    color: readyPermissionsCount === 2 ? '#22c55e' : undefined,
                  }}
                  className="text-[10px] font-montBold"
                >
                  {readyPermissionsCount === 2
                    ? 'All alerts ready'
                    : `${readyPermissionsCount}/2 permissions enabled`}
                </ThemedText>
              </View>
            </View>

            {/* Permission Cards */}
            <View className="w-full max-w-md self-center gap-3 my-2">
              {/* 1. Push Notifications Card */}
              <View
                style={[
                  {
                    backgroundColor: cardBgColor,
                    borderColor: pushGranted ? 'rgba(34, 197, 94, 0.35)' : adaptiveBorderColor,
                    borderWidth: 1,
                  },
                  Platform.select({
                    ios: {
                      shadowColor: '#000000',
                      shadowOffset: { width: 0, height: 3 },
                      shadowOpacity: isDark ? 0.22 : 0.06,
                      shadowRadius: 8,
                    },
                    android: { elevation: 2 },
                  }),
                ]}
                className="flex-row items-center justify-between p-4 rounded-3xl"
              >
                <View className="flex-row items-center gap-3 flex-1 mr-3">
                  <View
                    style={{ backgroundColor: accent.tintBg }}
                    className="w-11 h-11 rounded-2xl items-center justify-center shrink-0"
                  >
                    <Notification size="20" color={accent.primary} variant="Bold" />
                  </View>
                  <View className="flex-1">
                    <ThemedText className="font-montBlack text-xs tracking-tight">
                      {t('onboarding.pushTitle', { defaultValue: 'Push Alerts' })}
                    </ThemedText>
                    <ThemedText className="text-zinc-500 dark:text-zinc-400 text-[11px] leading-snug font-mont mt-0.5">
                      {t('onboarding.pushDesc', {
                        defaultValue: 'Instant heads-up when free games or huge discounts land.',
                      })}
                    </ThemedText>
                  </View>
                </View>

                <Pressable
                  onPress={handleRequestPush}
                  disabled={pushGranted}
                  style={{
                    backgroundColor: pushGranted ? 'rgba(34, 197, 94, 0.16)' : accent.primary,
                  }}
                  className="px-3.5 py-2 rounded-full flex-row items-center gap-1 shrink-0 active:opacity-80"
                >
                  {pushGranted ? (
                    <>
                      <TickCircle size="14" color="#22c55e" variant="Bold" />
                      <Text className="text-emerald-500 font-montBlack text-[10px] uppercase">
                        {t('onboarding.granted', { defaultValue: 'Ready' })}
                      </Text>
                    </>
                  ) : (
                    <Text className="text-white font-montBlack text-[10px] uppercase tracking-wider">
                      {t('onboarding.allow', { defaultValue: 'Allow' })}
                    </Text>
                  )}
                </Pressable>
              </View>

              {/* 2. Exact Alarms Card */}
              <View
                style={[
                  {
                    backgroundColor: cardBgColor,
                    borderColor: alarmGranted ? 'rgba(34, 197, 94, 0.35)' : adaptiveBorderColor,
                    borderWidth: 1,
                  },
                  Platform.select({
                    ios: {
                      shadowColor: '#000000',
                      shadowOffset: { width: 0, height: 3 },
                      shadowOpacity: isDark ? 0.22 : 0.06,
                      shadowRadius: 8,
                    },
                    android: { elevation: 2 },
                  }),
                ]}
                className="flex-row items-center justify-between p-4 rounded-3xl"
              >
                <View className="flex-row items-center gap-3 flex-1 mr-3">
                  <View className="w-11 h-11 rounded-2xl bg-sky-500/15 items-center justify-center shrink-0">
                    <TimerStart size="20" color="#0ea5e9" variant="Bold" />
                  </View>
                  <View className="flex-1">
                    <ThemedText className="font-montBlack text-xs tracking-tight">
                      {t('onboarding.alarmTitle', { defaultValue: 'Exact Reminders' })}
                    </ThemedText>
                    <ThemedText className="text-zinc-500 dark:text-zinc-400 text-[11px] leading-snug font-mont mt-0.5">
                      {t('onboarding.alarmDesc', {
                        defaultValue: 'Timely 24h expiration reminders for your saved library.',
                      })}
                    </ThemedText>
                  </View>
                </View>

                <Pressable
                  onPress={handleRequestAlarms}
                  disabled={alarmGranted}
                  style={{
                    backgroundColor: alarmGranted ? 'rgba(34, 197, 94, 0.16)' : elevatedBg,
                    borderColor: alarmGranted ? 'transparent' : adaptiveBorderColor,
                    borderWidth: alarmGranted ? 0 : 1,
                  }}
                  className="px-3.5 py-2 rounded-full flex-row items-center gap-1 shrink-0 active:opacity-80"
                >
                  {alarmGranted ? (
                    <>
                      <TickCircle size="14" color="#22c55e" variant="Bold" />
                      <Text className="text-emerald-500 font-montBlack text-[10px] uppercase">
                        {t('onboarding.granted', { defaultValue: 'Ready' })}
                      </Text>
                    </>
                  ) : (
                    <Text
                      style={{ color: accentTextColor }}
                      className="font-montBlack text-[10px] uppercase tracking-wider"
                    >
                      {t('onboarding.setup', { defaultValue: 'Setup' })}
                    </Text>
                  )}
                </Pressable>
              </View>

              {/* 3. Live Accent Picker Card */}
              <View
                style={{
                  backgroundColor: cardBgColor,
                  borderColor: adaptiveBorderColor,
                  borderWidth: 1,
                }}
                className="p-4 rounded-3xl mt-1"
              >
                <View className="flex-row items-center justify-between mb-3">
                  <View className="flex-row items-center gap-2">
                    <ColorSwatch size="16" color={accent.primary} variant="Bold" />
                    <ThemedText className="font-montBlack text-xs tracking-tight">
                      Pick Your Accent
                    </ThemedText>
                  </View>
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

            <View className="h-2" />
          </ScrollView>
        )}

        {/* ================= STEP 3: PRIVACY & TERMS ================= */}
        {currentStep === 3 && (
          <View className="flex-1 justify-between py-3 max-w-md w-full self-center">
            <View className="items-center">
              <View
                style={{
                  backgroundColor: accent.tintBg,
                  borderColor: accent.primary,
                  borderWidth: 1,
                }}
                className="w-14 h-14 rounded-2xl items-center justify-center mb-3"
              >
                <SecuritySafe size="28" color={accent.primary} variant="Bold" />
              </View>

              <ThemedText className="text-2xl font-montBlack tracking-tight text-center">
                {t('onboarding.legalTitle', { defaultValue: 'Privacy & Disclosures' })}
              </ThemedText>

              <ThemedText className="text-zinc-500 dark:text-zinc-400 text-xs text-center px-3 mt-1 leading-relaxed font-mont">
                {t('onboarding.legalSubtitle', {
                  defaultValue: 'Local-first by design. Review our quick disclosures to jump in.',
                })}
              </ThemedText>

              {/* 3 Trust Badges */}
              <View className="flex-row items-center justify-center flex-wrap gap-1.5 mt-3">
                {['No Accounts', 'Zero Trackers', '100% On-Device'].map((badge) => (
                  <View
                    key={badge}
                    style={{
                      backgroundColor: 'rgba(34, 197, 94, 0.12)',
                      borderColor: 'rgba(34, 197, 94, 0.25)',
                      borderWidth: 1,
                    }}
                    className="px-2.5 py-1 rounded-full flex-row items-center gap-1"
                  >
                    <TickCircle size="11" color="#22c55e" variant="Bold" />
                    <Text className="text-[10px] font-montBold text-emerald-500">
                      {badge}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Scrollable Disclosures Box */}
            <View
              style={{
                backgroundColor: cardBgColor,
                borderColor: adaptiveBorderColor,
                borderWidth: 1,
              }}
              className="flex-1 my-4 rounded-3xl p-4"
            >
              <ScrollView showsVerticalScrollIndicator={true} className="pr-1">
                <View className="flex-row items-center gap-2 mb-1.5">
                  <Eye size="14" color={accent.soft} variant="Bold" />
                  <ThemedText
                    style={{ color: accentTextColor }}
                    className="text-[11px] font-montBlack uppercase tracking-wider"
                  >
                    {t('onboarding.privacyHeader', { defaultValue: 'Privacy Core Framework' })}
                  </ThemedText>
                </View>

                <ThemedText className="text-zinc-500 dark:text-zinc-400 text-xs leading-relaxed mb-4 font-mont">
                  {t('onboarding.privacyBody', {
                    defaultValue:
                      'Frapp operates entirely as an open-source, local-first aggregator. We do not maintain centralized accounts, harvest personal data, or trace user telemetry. Your library, filters, and preferences stay securely on your device.',
                  })}
                </ThemedText>

                <View
                  style={{ borderTopWidth: 1, borderColor: adaptiveBorderColor }}
                  className="pt-3.5"
                >
                  <View className="flex-row items-center gap-2 mb-1.5">
                    <SecuritySafe size="14" color={accent.soft} variant="Bold" />
                    <ThemedText
                      style={{ color: accentTextColor }}
                      className="text-[11px] font-montBlack uppercase tracking-wider"
                    >
                      {t('report.attributionCard.title', {
                        defaultValue: 'Third-Party API Disclosures',
                      })}
                    </ThemedText>
                  </View>

                  <ThemedText className="text-zinc-500 dark:text-zinc-400 text-xs leading-relaxed font-mont">
                    {t('report.attributionCard.description', {
                      defaultValue:
                        'All listings are fetched directly from the public GamerPower and CheapShark APIs. Frapp does not alter pricing or manage external store availability.',
                    })}
                  </ThemedText>
                </View>
              </ScrollView>
            </View>

            {/* Consent Checkbox Row */}
            <Pressable
              onPress={() => {
                fireHaptic('light');
                setAgreed((prev) => !prev);
              }}
              style={{
                backgroundColor: agreed ? accent.tintBg : cardBgColor,
                borderColor: agreed ? accent.primary : adaptiveBorderColor,
                borderWidth: 1.2,
              }}
              className="flex-row items-center gap-3 p-3.5 rounded-2xl mb-3 active:opacity-85"
            >
              <View className="w-6 h-6 items-center justify-center shrink-0">
                {agreed ? (
                  <TickCircle size="24" color={accent.primary} variant="Bold" />
                ) : (
                  <View
                    style={{
                      borderColor: isDark
                        ? 'rgba(255,255,255,0.28)'
                        : 'rgba(0,0,0,0.25)',
                    }}
                    className="w-5 h-5 rounded-md border-2 bg-transparent"
                  />
                )}
              </View>

              <ThemedText className="font-montBold text-xs leading-snug flex-1">
                {t('onboarding.consentLabel', {
                  defaultValue: 'I accept the Terms of Service & Privacy Statement',
                })}
              </ThemedText>
            </Pressable>
          </View>
        )}
      </Animated.View>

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
                    shadowOpacity: 0.3,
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
                  ? t('onboarding.btnStep2', { defaultValue: 'Continue to Privacy' })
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
          {t('onboarding.versionLabel', { defaultValue: 'Frapp • v1.1.7' })}
        </ThemedText>
      </View>
    </View>
  );
}