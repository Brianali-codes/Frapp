import '@/components/i18n';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { CustomThemeProvider, useCustomTheme } from '@/context/ThemeContext';
import { Stack, useRouter, useNavigationContainerRef } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import {
  View,
  ActivityIndicator,
  Image,
  Modal,
  Linking,
  Pressable,
  Platform,
  ScrollView,
  Text,
  useWindowDimensions,
} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as SplashScreen from 'expo-splash-screen';
import 'react-native-reanimated';
import '../global.css';
import { useAssets } from 'expo-asset';
import { ThemedText } from '@/components/ThemedText';
import AsyncStorage from '@react-native-async-storage/async-storage';
import CloseCircle from 'iconsax-react-nativejs/dist/cjs/CloseCircle';
import ExportSquare from 'iconsax-react-nativejs/dist/cjs/ExportSquare';
import ArrowRight2 from 'iconsax-react-nativejs/dist/cjs/ArrowRight2';
import Flash from 'iconsax-react-nativejs/dist/cjs/Flash';
import { useTranslation } from 'react-i18next';
import {
  useFonts,
  Montserrat_400Regular,
  Montserrat_700Bold,
  Montserrat_800ExtraBold,
  Montserrat_900Black,
} from '@expo-google-fonts/montserrat';

const NOTIFICATIONS_KEY = '@frapp_user_notifications_enabled';
const LANGUAGE_KEY = '@frapp_user_language';
const CURRENT_VERSION = 'v1.1.8';

SplashScreen.preventAutoHideAsync().catch(() => {});

type ChangelogLine = {
  type: 'heading' | 'bullet' | 'text';
  text: string;
};

interface UpdateInfo {
  latestTag: string;
  releaseName: string;
  publishedAt: string;
  apkSizeLabel: string;
  changelog: ChangelogLine[];
  downloadUrl: string;
  releaseUrl: string;
}

function getNotificationHelpers(): {
  initNotifications?: () => Promise<void>;
  scheduleAllGiveawayTimers?: () => Promise<void>;
  registerNotificationPressListeners?: () => () => void;
} {
  if (Platform.OS === 'web') return {};
  try {
    return require('@/lib/notifications');
  } catch {
    return {};
  }
}

function cleanVersion(versionStr: string): string {
  return versionStr.replace(/[^0-9.]/g, '');
}

function isNewerVersion(remote: string, local: string): boolean {
  const rParts = cleanVersion(remote).split('.').map(Number);
  const lParts = cleanVersion(local).split('.').map(Number);
  const len = Math.max(rParts.length, lParts.length);

  for (let i = 0; i < len; i++) {
    const r = rParts[i] || 0;
    const l = lParts[i] || 0;
    if (r > l) return true;
    if (r < l) return false;
  }
  return false;
}

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

function parseReleaseChangelog(body?: string | null): ChangelogLine[] {
  if (!body || typeof body !== 'string') return [];

  const lines = body.replace(/\r\n/g, '\n').split('\n');
  const parsed: ChangelogLine[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    if (/^\*?\*?Full Changelog\*?\*?:/i.test(trimmed)) continue;

    if (/^#{1,6}\s+/.test(trimmed)) {
      const text = stripInlineMarkdown(trimmed.replace(/^#{1,6}\s+/, ''));
      if (text) parsed.push({ type: 'heading', text });
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const text = stripInlineMarkdown(trimmed.replace(/^[-*•]\s+/, ''));
      if (text) parsed.push({ type: 'bullet', text });
      continue;
    }

    const text = stripInlineMarkdown(trimmed);
    if (text) parsed.push({ type: 'text', text });
  }

  return parsed;
}

function formatReleaseDate(isoDate?: string): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function extractApkSizeLabel(assets?: any[]): string {
  if (!Array.isArray(assets)) return '';
  const apk = assets.find(
    (a) => typeof a?.name === 'string' && a.name.toLowerCase().endsWith('.apk')
  );
  if (!apk || typeof apk.size !== 'number' || apk.size <= 0) return '';
  return `${(apk.size / (1024 * 1024)).toFixed(1)} MB`;
}

function getBulletAccentColor(text: string, primary: string, soft: string): string {
  const lower = text.toLowerCase();
  if (/^(fix|fixed|bug|patch|resolv|crash)/.test(lower)) return '#f59e0b';
  if (/^(add|added|new|feat|introduc|launch)/.test(lower)) return '#22c55e';
  if (/^(perf|fast|speed|improv|upgrad|optimiz|redesign|ui)/.test(lower)) return primary;
  return soft;
}

function RootLayoutContent() {
  const { t, i18n } = useTranslation();
  const { themeMode, amoledEnabled, accent } = useCustomTheme();
  const { height: windowHeight } = useWindowDimensions();
  const router = useRouter();
  const rootNavigationRef = useNavigationContainerRef();
  const [isCheckingStorage, setIsCheckingStorage] = useState(true);
  const [isNavigationReady, setIsNavigationReady] = useState(false);
  const [targetRoute, setTargetRoute] = useState<'/(tabs)' | '/onboarding'>('/(tabs)');

  const [updateModalVisible, setUpdateModalVisible] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo>({
    latestTag: '',
    releaseName: '',
    publishedAt: '',
    apkSizeLabel: '',
    changelog: [],
    downloadUrl: 'https://frappgiveaways.vercel.app',
    releaseUrl: '',
  });

  const isDark = themeMode === 'dark';
  const modalBgColor = isDark ? (amoledEnabled ? '#0e0e11' : '#1e1e24') : '#ffffff';
  const cardBgColor = isDark ? (amoledEnabled ? '#17171c' : '#26262f') : '#f4f4f6';
  const adaptiveBorderColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)';
  const subtleTextColor = isDark ? '#a1a1aa' : '#52525b';
  const accentTextColor = isDark ? accent.iconDark : accent.iconLight;

  const [assets, assetsError] = useAssets([require('@/assets/images/FRAPP_ICON1.png')]);

  const [fontsLoaded, fontError] = useFonts({
    'Mont-Regular': Montserrat_400Regular,
    'Mont-Bold': Montserrat_700Bold,
    'Mont-ExtraBold': Montserrat_800ExtraBold,
    'Mont-Black': Montserrat_900Black,
  });

  // Restore saved language preference on app launch
  useEffect(() => {
    async function restoreLanguage() {
      try {
        const savedLanguage = await AsyncStorage.getItem(LANGUAGE_KEY);
        if (savedLanguage) {
          await i18n.changeLanguage(savedLanguage);
        }
      } catch (e) {
        console.error('Failed to load saved language on launch:', e);
      }
    }

    restoreLanguage();
  }, [i18n]);

  // Open the exact deal/giveaway link when a user taps a FRAPP notification
  useEffect(() => {
    const { registerNotificationPressListeners } = getNotificationHelpers();
    if (!registerNotificationPressListeners) return;

    const unsubscribe = registerNotificationPressListeners();
    return () => {
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    async function checkFirstLaunch() {
      try {
        const hasLaunchedBefore =
          Platform.OS === 'web'
            ? await AsyncStorage.getItem('frapp_has_launched')
            : await SecureStore.getItemAsync('frapp_has_launched');

        if (hasLaunchedBefore === null) {
          if (Platform.OS === 'web') {
            await AsyncStorage.setItem('frapp_has_launched', 'true');
            await AsyncStorage.setItem(`frapp_seen_update_${CURRENT_VERSION}`, 'true');
          } else {
            await SecureStore.setItemAsync('frapp_has_launched', 'true');
            await SecureStore.setItemAsync(`frapp_seen_update_${CURRENT_VERSION}`, 'true');
          }
          setTargetRoute('/onboarding');
        }
      } catch (error) {
        console.error('Initialization error querying storage context:', error);
      } finally {
        setIsCheckingStorage(false);
      }
    }
    checkFirstLaunch();
  }, []);

  useEffect(() => {
    async function silentLaunchUpdateCheck() {
      try {
        const response = await fetch(
          'https://api.github.com/repos/Brianali-codes/FRAPP/releases/latest'
        );
        if (!response.ok) return;

        const data = await response.json();
        const rawLatestVersion = data?.tag_name;

        if (rawLatestVersion && isNewerVersion(rawLatestVersion, CURRENT_VERSION)) {
          setUpdateInfo({
            latestTag: rawLatestVersion,
            releaseName: typeof data?.name === 'string' ? data.name.trim() : '',
            publishedAt: formatReleaseDate(data?.published_at),
            apkSizeLabel: extractApkSizeLabel(data?.assets),
            changelog: parseReleaseChangelog(data?.body),
            downloadUrl: 'https://frappgiveaways.vercel.app',
            releaseUrl: typeof data?.html_url === 'string' ? data.html_url : '',
          });
          setUpdateModalVisible(true);
        }
      } catch {
        console.log('Silent update verification check bypassed (likely offline state).');
      }
    }

    if (!isCheckingStorage && fontsLoaded && assets) {
      silentLaunchUpdateCheck();
    }
  }, [isCheckingStorage, fontsLoaded, assets]);

  useEffect(() => {
    const unsubscribe = rootNavigationRef?.addListener('state', () => {
      setIsNavigationReady(true);
    });
    return unsubscribe;
  }, [rootNavigationRef]);

  // Register Android/iOS launcher shortcuts & route taps cleanly
  useEffect(() => {
    if (Platform.OS === 'web') return;

    let subscription: { remove: () => void } | undefined;

    try {
      const QuickActions = require('expo-quick-actions');

      QuickActions.setItems([
        {
          id: 'freebies',
          title: 'Freebies',
          subtitle: 'Browse 100% free game drops',
          params: { href: '/(tabs)' },
        },
        {
          id: 'deals',
          title: 'Game Deals',
          subtitle: 'Check live store discounts',
          params: { href: '/(tabs)/deals' },
        },
        {
          id: 'saved',
          title: 'My Library',
          subtitle: 'Open saved & claimed games',
          params: { href: '/(tabs)/saved' },
        },
      ]);

      const routeFromAction = (action: any) => {
        const href = action?.params?.href;
        if (typeof href === 'string') {
          router.replace(href as any);
        }
      };

      if (isNavigationReady && QuickActions.initial) {
        routeFromAction(QuickActions.initial);
      }

      subscription = QuickActions.addListener(routeFromAction);
    } catch {
      // No-op in Expo Go or unsupported environments
    }

    return () => {
      subscription?.remove?.();
    };
  }, [isNavigationReady, router]);

  useEffect(() => {
    const isAppReady = !isCheckingStorage && (fontsLoaded || fontError) && (assets || assetsError);

    if (isAppReady && isNavigationReady) {
      SplashScreen.hideAsync().catch(() => {});

      const { initNotifications } = getNotificationHelpers();
      if (initNotifications) {
        AsyncStorage.getItem(NOTIFICATIONS_KEY)
          .then((saved) => {
            const isEnabled = saved !== null ? JSON.parse(saved) : true;
            if (isEnabled) {
              initNotifications().catch(() => {});
            }
          })
          .catch(() => {});
      }

      if (targetRoute === '/onboarding') {
        router.replace('/onboarding');
      }
    }
  }, [
    isCheckingStorage,
    fontsLoaded,
    fontError,
    assets,
    assetsError,
    isNavigationReady,
    targetRoute,
    router,
  ]);

  if (isCheckingStorage || !fontsLoaded || !assets) {
    return (
      <View className="flex-1 items-center justify-center bg-zinc-950">
        <Image
          source={require('@/assets/images/FRAPP_ICON1.png')}
          style={{ width: 96, height: 96, borderRadius: 16 }}
          className="w-24 h-24"
          resizeMode="cover"
        />
        <ActivityIndicator size="small" color={accent.soft} className="mt-8" />
        <StatusBar style="light" />
      </View>
    );
  }

  const bulletCount = updateInfo.changelog.filter((l) => l.type === 'bullet').length;
  const showReleaseSubtitle =
    Boolean(updateInfo.releaseName) &&
    cleanVersion(updateInfo.releaseName) !== cleanVersion(updateInfo.latestTag);

  return (
    <ThemeProvider value={themeMode === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="+not-found" options={{ headerShown: true }} />
      </Stack>

      <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />

      {/* --- UPGRADED UPDATE & CHANGELOG BOTTOM SHEET --- */}
      <Modal
        animationType="slide"
        transparent={true}
        statusBarTranslucent
        visible={updateModalVisible}
        onRequestClose={() => setUpdateModalVisible(false)}
      >
        <View className="flex-1 justify-end bg-black/65">
          <Pressable
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
            onPress={() => setUpdateModalVisible(false)}
          />

          <View
            style={{
              backgroundColor: modalBgColor,
              borderColor: adaptiveBorderColor,
              borderTopWidth: 1,
              borderLeftWidth: 1,
              borderRightWidth: 1,
              paddingBottom: Platform.OS === 'ios' ? 32 : 20,
            }}
            className="w-full rounded-t-[32px] px-5 pt-3 shadow-2xl"
          >
            {/* Grab Handle */}
            <View className="items-center mb-4">
              <View
                style={{
                  backgroundColor: isDark ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.16)',
                }}
                className="w-10 h-1 rounded-full"
              />
            </View>

            {/* Hero Header */}
            <View className="flex-row items-center justify-between gap-3 mb-4">
              <View className="flex-row items-center gap-3 flex-1">
                <View
                  style={{
                    borderColor: accent.primary,
                    borderWidth: 1.5,
                  }}
                  className="w-12 h-12 rounded-2xl overflow-hidden shrink-0"
                >
                  <Image
                    source={require('@/assets/images/FRAPP_ICON1.png')}
                    style={{ width: '100%', height: '100%' }}
                    resizeMode="cover"
                  />
                </View>

                <View className="flex-1">
                  <View className="flex-row items-center gap-1.5 mb-0.5">
                    <View
                      style={{ backgroundColor: accent.tintBg }}
                      className="px-2 py-0.5 rounded-full flex-row items-center gap-1"
                    >
                      <Flash size="10" color={accentTextColor} variant="Bold" />
                      <Text
                        style={{ color: accentTextColor }}
                        className="text-[9px] font-montBlack uppercase tracking-wider"
                      >
                        New Release
                      </Text>
                    </View>
                    {!!updateInfo.apkSizeLabel && (
                      <View
                        style={{ backgroundColor: cardBgColor }}
                        className="px-2 py-0.5 rounded-full"
                      >
                        <ThemedText className="text-[9px] font-montBold opacity-70">
                          {updateInfo.apkSizeLabel}
                        </ThemedText>
                      </View>
                    )}
                  </View>

                  <ThemedText
                    numberOfLines={1}
                    className="font-montBlack text-lg tracking-tight"
                  >
                    {t('updateModal.title', 'Update Available')}
                  </ThemedText>

                  {showReleaseSubtitle && (
                    <ThemedText
                      numberOfLines={1}
                      style={{ color: subtleTextColor }}
                      className="font-mont text-[11px] mt-0.5"
                    >
                      {updateInfo.releaseName}
                    </ThemedText>
                  )}
                </View>
              </View>

              <Pressable
                onPress={() => setUpdateModalVisible(false)}
                hitSlop={10}
                className="active:opacity-60 self-start"
              >
                <CloseCircle size="24" color={isDark ? '#a1a1aa' : '#71717a'} variant="Broken" />
              </Pressable>
            </View>

            {/* Version Transition Strip */}
            <View
              style={{
                backgroundColor: cardBgColor,
                borderColor: adaptiveBorderColor,
                borderWidth: 1,
              }}
              className="flex-row items-center justify-between px-3.5 py-2.5 rounded-2xl mb-4"
            >
              <View className="flex-row items-center gap-2">
                <ThemedText
                  style={{ color: subtleTextColor }}
                  className="font-montBold text-xs"
                >
                  {CURRENT_VERSION}
                </ThemedText>
                <ArrowRight2 size="13" color={subtleTextColor} variant="Linear" />
                <View className="bg-emerald-500/15 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                  <Text className="font-montBlack text-xs text-emerald-500">
                    {updateInfo.latestTag}
                  </Text>
                </View>
              </View>

              {!!updateInfo.publishedAt && (
                <ThemedText
                  style={{ color: subtleTextColor }}
                  className="font-montBold text-[11px]"
                >
                  {updateInfo.publishedAt}
                </ThemedText>
              )}
            </View>

            {/* Changelog Section */}
            {updateInfo.changelog.length > 0 ? (
              <View className="mb-5">
                <View className="flex-row items-center justify-between mb-2 px-0.5">
                  <View className="flex-row items-center gap-2">
                    <ThemedText className="font-montBlack text-xs uppercase tracking-wider opacity-75">
                      {t('updateModal.whatsNew', "What's New")}
                    </ThemedText>
                    {bulletCount > 0 && (
                      <View
                        style={{ backgroundColor: cardBgColor }}
                        className="px-2 py-0.5 rounded-full"
                      >
                        <ThemedText className="text-[10px] font-montBold opacity-65">
                          {bulletCount} {bulletCount === 1 ? 'change' : 'changes'}
                        </ThemedText>
                      </View>
                    )}
                  </View>

                  {!!updateInfo.releaseUrl && (
                    <Pressable
                      onPress={() => Linking.openURL(updateInfo.releaseUrl)}
                      hitSlop={8}
                      className="flex-row items-center gap-1 active:opacity-65"
                    >
                      <ThemedText
                        style={{ color: accentTextColor }}
                        className="text-[11px] font-montBold"
                      >
                        GitHub
                      </ThemedText>
                      <ExportSquare size="11" color={accentTextColor} variant="Linear" />
                    </Pressable>
                  )}
                </View>

                <View
                  style={{
                    backgroundColor: cardBgColor,
                    borderColor: adaptiveBorderColor,
                    borderWidth: 1,
                    maxHeight: Math.min(280, windowHeight * 0.36),
                  }}
                  className="w-full rounded-2xl px-3.5 py-3"
                >
                  <ScrollView
                    showsVerticalScrollIndicator={true}
                    nestedScrollEnabled={true}
                    contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
                  >
                    {updateInfo.changelog.map((line, index) => {
                      if (line.type === 'heading') {
                        return (
                          <View
                            key={index}
                            style={
                              index > 0
                                ? {
                                    borderTopWidth: 1,
                                    borderColor: adaptiveBorderColor,
                                    paddingTop: 8,
                                    marginTop: 2,
                                  }
                                : undefined
                            }
                          >
                            <ThemedText
                              style={{ color: accentTextColor }}
                              className="font-montBlack text-[11px] uppercase tracking-wider"
                            >
                              {line.text}
                            </ThemedText>
                          </View>
                        );
                      }

                      if (line.type === 'bullet') {
                        const dotColor = getBulletAccentColor(
                          line.text,
                          accent.primary,
                          accent.soft
                        );
                        return (
                          <View key={index} className="flex-row items-start gap-2.5">
                            <View
                              style={{ backgroundColor: dotColor }}
                              className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                            />
                            <ThemedText className="font-mont text-xs leading-relaxed flex-1 opacity-90">
                              {line.text}
                            </ThemedText>
                          </View>
                        );
                      }

                      return (
                        <ThemedText
                          key={index}
                          style={{ color: subtleTextColor }}
                          className="font-mont text-xs leading-relaxed"
                        >
                          {line.text}
                        </ThemedText>
                      );
                    })}
                  </ScrollView>
                </View>
              </View>
            ) : (
              <ThemedText
                style={{ color: subtleTextColor }}
                className="font-mont text-xs leading-relaxed mb-5 px-1"
              >
                {t('updateModal.description', {
                  defaultValue:
                    'Version {{latest}} is ready with improvements and fixes over {{current}}.',
                  latest: updateInfo.latestTag,
                  current: CURRENT_VERSION,
                })}
              </ThemedText>
            )}

            {/* Action Buttons */}
            <View className="gap-2">
              <Pressable
                onPress={() => {
                  setUpdateModalVisible(false);
                  Linking.openURL(updateInfo.downloadUrl);
                }}
                style={[
                  { backgroundColor: accent.primary },
                  Platform.select({
                    ios: {
                      shadowColor: accent.primary,
                      shadowOffset: { width: 0, height: 6 },
                      shadowOpacity: 0.28,
                      shadowRadius: 10,
                    },
                    android: { elevation: 4 },
                  }),
                ]}
                className="w-full h-12 rounded-full flex-row items-center justify-center gap-2 active:opacity-85"
              >
                <ExportSquare size="16" color="#ffffff" variant="Bold" />
                <Text className="text-white font-montBlack text-xs uppercase tracking-wider">
                  {t('updateModal.updateNow', 'Update Now')}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setUpdateModalVisible(false)}
                className="w-full h-10 rounded-full items-center justify-center active:opacity-65"
              >
                <ThemedText
                  style={{ color: subtleTextColor }}
                  className="font-montBold text-xs"
                >
                  {t('updateModal.later', 'Remind me later')}
                </ThemedText>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <CustomThemeProvider>
      <RootLayoutContent />
    </CustomThemeProvider>
  );
}