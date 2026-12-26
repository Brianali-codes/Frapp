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
} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as SplashScreen from 'expo-splash-screen';
import 'react-native-reanimated';
import '../global.css';
import { useAssets } from 'expo-asset';
import { ThemedText } from '@/components/ThemedText';
import Button from '@/components/custom/Button';
import AsyncStorage from '@react-native-async-storage/async-storage';
import CloseCircle from 'iconsax-react-nativejs/dist/cjs/CloseCircle';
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
const CURRENT_VERSION = 'v1.1.7';

SplashScreen.preventAutoHideAsync().catch(() => {});

type ChangelogLine = {
  type: 'heading' | 'bullet' | 'text';
  text: string;
};

interface UpdateInfo {
  latestTag: string;
  releaseName: string;
  publishedAt: string;
  changelog: ChangelogLine[];
  downloadUrl: string;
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

function RootLayoutContent() {
  const { t, i18n } = useTranslation();
  const { themeMode, accent } = useCustomTheme();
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
    changelog: [],
    downloadUrl: 'https://frappgiveaways.vercel.app',
  });

  const isDark = themeMode === 'dark';
  const adaptiveBorderColor = isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0, 0, 0, 0.07)';
  const changelogBoxBg = isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(0, 0, 0, 0.03)';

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
            releaseName: typeof data?.name === 'string' ? data.name : '',
            publishedAt: formatReleaseDate(data?.published_at),
            changelog: parseReleaseChangelog(data?.body),
            downloadUrl: 'https://frappgiveaways.vercel.app',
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

  return (
    <ThemeProvider value={themeMode === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="+not-found" options={{ headerShown: true }} />
      </Stack>

      <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />

      <Modal
        animationType="fade"
        transparent={true}
        visible={updateModalVisible}
        onRequestClose={() => setUpdateModalVisible(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/60 px-6">
          <View
            style={{
              backgroundColor: isDark ? '#1e1e24' : '#ffffff',
              borderColor: adaptiveBorderColor,
              borderWidth: 1,
            }}
            className="w-full rounded-3xl p-6 shadow-2xl max-w-sm"
          >
            <Pressable
              onPress={() => setUpdateModalVisible(false)}
              className="absolute top-4 right-4 active:opacity-60 z-10"
            >
              <CloseCircle size="22" color={isDark ? '#a1a1aa' : '#71717a'} variant="Broken" />
            </Pressable>

            <ThemedText className="font-montBlack text-lg text-center mt-1 mb-1 tracking-tight">
              {t('updateModal.title', 'Update Available')}
            </ThemedText>

            <View className="flex-row items-center justify-center gap-2 mb-3">
              <View
                style={{ backgroundColor: accent.tintBg }}
                className="px-2.5 py-0.5 rounded-full"
              >
                <ThemedText
                  style={{ color: isDark ? accent.iconDark : accent.iconLight }}
                  className="font-montBlack text-[11px] uppercase tracking-wider"
                >
                  {CURRENT_VERSION} → {updateInfo.latestTag}
                </ThemedText>
              </View>
              {!!updateInfo.publishedAt && (
                <ThemedText className="font-montBold text-[10px] text-zinc-400">
                  {updateInfo.publishedAt}
                </ThemedText>
              )}
            </View>

            {updateInfo.changelog.length > 0 ? (
              <View
                style={{
                  backgroundColor: changelogBoxBg,
                  borderColor: adaptiveBorderColor,
                  borderWidth: 1,
                  maxHeight: 220,
                }}
                className="w-full rounded-2xl p-3.5 mb-5"
              >
                <ThemedText className="font-montBold text-[10px] uppercase tracking-widest text-zinc-400 mb-2">
                  {t('updateModal.whatsNew', "What's New")}
                </ThemedText>

                <ScrollView
                  showsVerticalScrollIndicator={true}
                  nestedScrollEnabled={true}
                  contentContainerStyle={{ gap: 6, paddingBottom: 4 }}
                >
                  {updateInfo.changelog.map((line, index) => {
                    if (line.type === 'heading') {
                      return (
                        <ThemedText
                          key={index}
                          style={{ color: accent.soft }}
                          className="font-montBlack text-xs mt-1.5"
                        >
                          {line.text}
                        </ThemedText>
                      );
                    }

                    if (line.type === 'bullet') {
                      return (
                        <View key={index} className="flex-row items-start gap-2">
                          <View
                            style={{ backgroundColor: accent.primary }}
                            className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                          />
                          <ThemedText className="font-mont text-xs leading-relaxed flex-1 text-zinc-600 dark:text-zinc-300">
                            {line.text}
                          </ThemedText>
                        </View>
                      );
                    }

                    return (
                      <ThemedText
                        key={index}
                        className="font-mont text-xs leading-relaxed text-zinc-500 dark:text-zinc-400"
                      >
                        {line.text}
                      </ThemedText>
                    );
                  })}
                </ScrollView>
              </View>
            ) : (
              <ThemedText className="font-mont text-zinc-500 dark:text-zinc-400 text-[13px] text-center leading-relaxed mb-5 px-2">
                {t('updateModal.description', {
                  latest: updateInfo.latestTag,
                  current: CURRENT_VERSION,
                })}
              </ThemedText>
            )}

            <View className="flex-row items-center gap-3 w-full">
              <Button
                type="dark"
                text={t('updateModal.later', 'Later')}
                onPress={() => setUpdateModalVisible(false)}
                className="flex-1 font-montBold"
              />
              <Button
                type="primary"
                text={t('updateModal.updateNow', 'Update Now')}
                onPress={() => {
                  setUpdateModalVisible(false);
                  Linking.openURL(updateInfo.downloadUrl);
                }}
                className="flex-1 font-montBold"
              />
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