import Button from '@/components/custom/Button';
import { Divider } from '@/components/custom/Divider';
import { ThemedText } from '@/components/ThemedText';
import { APP_REPO_URL, APP_URLS } from '@/constants/app';
import React, { useState, useEffect } from 'react';
import {
  Alert,
  Linking,
  View,
  ScrollView,
  Pressable,
  Platform,
  Image,
  Modal,
  TextInput,
  Share as RNShare,
} from 'react-native';
import TimerStart from 'iconsax-react-nativejs/dist/cjs/TimerStart';
import {
  AlertRules,
  DEFAULT_ALERT_RULES,
  MAX_WATCHLIST_KEYWORDS,
  formatAlertRulesSummary,
  formatHourLabel,
  loadAlertRules,
  saveAlertRules,
} from '@/lib/alertRules';
import ColorSwatch from 'iconsax-react-nativejs/dist/cjs/ColorSwatch';
import ArchiveAdd from 'iconsax-react-nativejs/dist/cjs/ArchiveAdd';
import Moon from 'iconsax-react-nativejs/dist/cjs/Moon';
import Sun1 from 'iconsax-react-nativejs/dist/cjs/Sun1';
import Notification from 'iconsax-react-nativejs/dist/cjs/Notification';
import Global from 'iconsax-react-nativejs/dist/cjs/Global';
import Heart from 'iconsax-react-nativejs/dist/cjs/Heart';
import Coffee from 'iconsax-react-nativejs/dist/cjs/Coffee';
import ArrowRight2 from 'iconsax-react-nativejs/dist/cjs/ArrowRight2';
import InfoCircle from 'iconsax-react-nativejs/dist/cjs/InfoCircle';
import Refresh2 from 'iconsax-react-nativejs/dist/cjs/Refresh2';
import CloseCircle from 'iconsax-react-nativejs/dist/cjs/CloseCircle';
import ToggleOnCircle from 'iconsax-react-nativejs/dist/cjs/ToggleOnCircle';
import ToggleOffCircle from 'iconsax-react-nativejs/dist/cjs/ToggleOffCircle';
import User from 'iconsax-react-nativejs/dist/cjs/User';
import Mobile from 'iconsax-react-nativejs/dist/cjs/Mobile';
import Share from 'iconsax-react-nativejs/dist/cjs/Share';
import Lock1 from 'iconsax-react-nativejs/dist/cjs/Lock1';
import TickCircle from 'iconsax-react-nativejs/dist/cjs/TickCircle';
import Warning2 from 'iconsax-react-nativejs/dist/cjs/Warning2';
import Star1 from 'iconsax-react-nativejs/dist/cjs/Star1';
import ExportSquare from 'iconsax-react-nativejs/dist/cjs/ExportSquare';
import DollarCircle from 'iconsax-react-nativejs/dist/cjs/DollarCircle';
import Filter from 'iconsax-react-nativejs/dist/cjs/Filter';
import Game from 'iconsax-react-nativejs/dist/cjs/Game';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTranslation } from 'react-i18next';
import i18nInstanceSource from '@/components/i18n';
import { useThemeColor } from '@/hooks/useThemeColor';
import {
  useCustomTheme,
  ACCENT_OPTIONS,
  AccentColorId,
} from '@/context/ThemeContext';
import { getOpenExternalPref, setOpenExternalPref } from '@/lib/openDealLink';
import { SUPPORTED_CURRENCIES, CurrencyCode } from '@/lib/currency';
import { useCurrency } from '@/hooks/useCurrency';
import {
  GIVEAWAY_PLATFORM_OPTIONS,
  DEALS_STORE_OPTIONS,
  formatGiveawayDefaultLabel,
} from '@/lib/feedPrefs';
import { useFeedPrefs } from '@/hooks/useFeedPrefs';
import { buildFrappBackupJson, restoreFrappBackupJson } from '@/lib/backup';
import {
  scheduleAllGiveawayTimers,
  loadNotificationPrefs,
  saveNotificationPrefs,
  formatNotificationPrefsSummary,
  DEFAULT_NOTIFICATION_PREFS,
  NotificationPrefs,
  testNotificationPrefsNow,
  getNotificationPermissionGranted,
  requestNotificationPermission,
  cancelAllScheduledNotifications,
} from '@/lib/notifications';

const NOTIFICATIONS_KEY = '@frapp_user_notifications_enabled';
const LANGUAGE_KEY = '@frapp_user_language';

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  es: 'Español',
  fr: 'Français',
  zh: '中文',
  sw: 'Kiswahili',
  pt: 'Português',
  jp: '日本語',
  de: 'Deutsch',
  hi: 'हिन्दी',
};

const CURRENT_VERSION = 'v1.1.8';

export default function SettingsScreen() {
  const router = useRouter();
  const { t, i18n } = useTranslation(undefined, { i18n: i18nInstanceSource });

  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [openExternal, setOpenExternal] = useState(false);
  const [socialsModalVisible, setSocialsModalVisible] = useState(false);
  const [languageModalVisible, setLanguageModalVisible] = useState(false);
  const [starCount, setStarCount] = useState<string | null>(null);
  const { currency, setCurrency } = useCurrency();
  const [currencyModalVisible, setCurrencyModalVisible] = useState(false);

  const activeCurrencyMeta =
    SUPPORTED_CURRENCIES.find((c) => c.code === currency) || SUPPORTED_CURRENCIES[0];

  const handleSelectCurrency = async (code: CurrencyCode) => {
    await setCurrency(code);
    setCurrencyModalVisible(false);
  };

  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(DEFAULT_NOTIFICATION_PREFS);
  const [notifPrefsModalVisible, setNotifPrefsModalVisible] = useState(false);

  useEffect(() => {
    loadNotificationPrefs().then(setNotifPrefs);
  }, []);

  const toggleNotifGiveawayPlatform = (platformId: string) => {
    setNotifPrefs((prev) => ({
      ...prev,
      giveawayPlatforms: prev.giveawayPlatforms.includes(platformId)
        ? prev.giveawayPlatforms.filter((id) => id !== platformId)
        : [...prev.giveawayPlatforms, platformId],
    }));
  };

  const toggleNotifDealStore = (storeId: string) => {
    setNotifPrefs((prev) => ({
      ...prev,
      dealStoreIds: prev.dealStoreIds.includes(storeId)
        ? prev.dealStoreIds.filter((id) => id !== storeId)
        : [...prev.dealStoreIds, storeId],
    }));
  };

  const handleSaveNotifPrefs = async () => {
    await saveNotificationPrefs(notifPrefs);
    setNotifPrefsModalVisible(false);
    if (notificationsEnabled) {
      await scheduleAllGiveawayTimers();
    }
  };
  const [alertRules, setAlertRules] = useState<AlertRules>(DEFAULT_ALERT_RULES);
  const [alertRulesModalVisible, setAlertRulesModalVisible] = useState(false);
  const [keywordInput, setKeywordInput] = useState('');

  useEffect(() => {
    loadAlertRules().then(setAlertRules);
  }, []);

  const handleStepQuietHour = (field: 'startHour' | 'endHour', delta: 1 | -1) => {
    setAlertRules((prev) => ({
      ...prev,
      quietHours: {
        ...prev.quietHours,
        [field]: (prev.quietHours[field] + delta + 24) % 24,
      },
    }));
  };

  const handleAddWatchlistKeyword = (overrideTerm?: string) => {
    const raw = (overrideTerm ?? keywordInput).trim();
    if (!raw) return;

    const incoming = raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);

    if (incoming.length === 0) return;

    setAlertRules((prev) => {
      const existingLower = new Set(prev.keywords.map((k) => k.toLowerCase()));
      const merged = [...prev.keywords];
      for (const word of incoming) {
        if (!existingLower.has(word.toLowerCase()) && merged.length < MAX_WATCHLIST_KEYWORDS) {
          existingLower.add(word.toLowerCase());
          merged.push(word);
        }
      }
      return { ...prev, keywords: merged };
    });

    if (!overrideTerm) setKeywordInput('');
  };

  const handleRemoveWatchlistKeyword = (keyword: string) => {
    setAlertRules((prev) => ({
      ...prev,
      keywords: prev.keywords.filter((k) => k !== keyword),
    }));
  };

  const handleSaveAlertRules = async () => {
    const saved = await saveAlertRules(alertRules);
    setAlertRules(saved);
    setAlertRulesModalVisible(false);
    if (notificationsEnabled) {
      await scheduleAllGiveawayTimers();
    }
  };

  const [modalVisible, setModalVisible] = useState(false);
  const [modalConfig, setModalConfig] = useState<{
    title: string;
    message: string;
    type: 'success' | 'update' | 'error';
    actionText?: string;
    onAction?: () => void;
  }>({ title: '', message: '', type: 'success' });

  const backgroundColor = useThemeColor({}, 'background');
  const {
    themeMode,
    toggleTheme,
    amoledEnabled,
    toggleAmoled,
    accentColor,
    accent,
    setAccentColor,
  } = useCustomTheme();

  const isDark = themeMode === 'dark';
  const cardBgColor = isDark ? (amoledEnabled ? '#111114' : '#2c2c35') : '#f1f2f6';
  const modalBgColor = isDark ? (amoledEnabled ? '#0e0e11' : '#1e1e24') : '#ffffff';
  const adaptiveBorderColor = isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0, 0, 0, 0.07)';
  const monochromeIconColor = isDark ? '#ffffff' : '#000000';
  const iconWrapperBg = 'bg-zinc-500/10 dark:bg-zinc-400/10';

  const currentLanguageCode = i18n?.language || 'en';
  const shortLangCode = currentLanguageCode.split('-')[0];
  const activeLanguageName = LANGUAGE_NAMES[shortLangCode] || 'English';

  const {
    prefs: feedPrefs,
    setDefaultGiveawayPlatforms,
    setDefaultDealsStore,
    setHideDlcs,
  } = useFeedPrefs();
  const [defaultFiltersModalVisible, setDefaultFiltersModalVisible] = useState(false);

  const [backupModalVisible, setBackupModalVisible] = useState(false);
  const [restoreInput, setRestoreInput] = useState('');
  const [backupStatus, setBackupStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleExportBackup = async () => {
    setBackupStatus(null);
    try {
      const { json, summary } = await buildFrappBackupJson();
      await RNShare.share({
        title: `frapp-backup-${new Date().toISOString().slice(0, 10)}.json`,
        message: json,
      });
      setBackupStatus({
        type: 'success',
        text: `Exported ${summary.savedCount} saved, ${summary.claimedCount} claimed & ${summary.alertsCount} alerts.`,
      });
    } catch (err: any) {
      setBackupStatus({
        type: 'error',
        text: err?.message || 'Could not export backup.',
      });
    }
  };

  const handleRestoreBackup = async () => {
    setBackupStatus(null);
    try {
      const summary = await restoreFrappBackupJson(restoreInput);
      setRestoreInput('');
      setBackupStatus({
        type: 'success',
        text: `Restored ${summary.savedCount} saved, ${summary.claimedCount} claimed & ${summary.alertsCount} alerts! Restart app to apply theme/language.`,
      });
    } catch (err: any) {
      setBackupStatus({
        type: 'error',
        text: err?.message || 'Restore failed.',
      });
    }
  };

  const activeDealsDefaultLabel =
    DEALS_STORE_OPTIONS.find((s) => s.id === feedPrefs.defaultDealsStore)?.label || 'All Stores';

  const toggleDefaultGiveawayPlatform = (platformId: string) => {
    const current = feedPrefs.defaultGiveawayPlatforms;
    const next = current.includes(platformId)
      ? current.filter((id) => id !== platformId)
      : [...current, platformId];
    setDefaultGiveawayPlatforms(next);
  };

  // Load saved external browser preference
  useEffect(() => {
    getOpenExternalPref().then(setOpenExternal);
  }, []);

  const handleToggleExternalBrowser = async (value: boolean) => {
    setOpenExternal(value);
    await setOpenExternalPref(value);
  };

  const handleSelectLanguage = async (
    langCode: 'en' | 'fr' | 'es' | 'zh' | 'sw' | 'hi' | 'pt' | 'jp' | 'de'
  ) => {
    try {
      await AsyncStorage.setItem(LANGUAGE_KEY, langCode);
      try {
        await i18n.changeLanguage(langCode);
      } catch (e) {
        await i18nInstanceSource.changeLanguage(langCode);
      }
    } catch (e) {
      console.error('Failed to save language to AsyncStorage:', e);
    } finally {
      setLanguageModalVisible(false);
    }
  };

  useEffect(() => {
    const fetchGithubStars = async () => {
      try {
        const response = await fetch(
          'https://img.shields.io/github/stars/brianali-codes/frapp.json'
        );
        if (response.ok) {
          const data = await response.json();
          if (data?.value) {
            setStarCount(data.value);
          }
        }
      } catch (error) {
        console.warn('Failed to fetch GitHub stars:', error);
      }
    };

    fetchGithubStars();
  }, []);

  const formattedStars = starCount ? `${starCount} stars` : 'fetching star count...';

  useEffect(() => {
    async function syncNotificationState() {
      try {
        const savedPref = await AsyncStorage.getItem(NOTIFICATIONS_KEY);
        const isGranted = await getNotificationPermissionGranted();

        if (savedPref !== null) {
          const userChoice = JSON.parse(savedPref);
          setNotificationsEnabled(userChoice && isGranted);
        } else {
          setNotificationsEnabled(isGranted);
        }
      } catch (e) {
        console.error('Error loading notification preference:', e);
      }
    }

    syncNotificationState();
  }, []);

  const cleanVersion = (versionStr: string) => {
    return versionStr.replace(/[^0-9.]/g, '');
  };

  const handleNotificationToggle = async (newValue: boolean) => {
    try {
      if (newValue) {
        const isGranted = await requestNotificationPermission();

        if (!isGranted) {
          Alert.alert(
            t('notifications.permissionDeniedTitle', 'Permissions Required'),
            t(
              'notifications.permissionDeniedMsg',
              'Please enable notifications in system settings to receive giveaway alerts.'
            ),
            [
              { text: t('common.cancel', 'Cancel'), style: 'cancel' },
              {
                text: t('common.settings', 'Open Settings'),
                onPress: () => Linking.openSettings(),
              },
            ]
          );
          setNotificationsEnabled(false);
          await AsyncStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(false));
          return;
        }

        await AsyncStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(true));
        setNotificationsEnabled(true);
        await scheduleAllGiveawayTimers();
      } else {
        await cancelAllScheduledNotifications();
        await AsyncStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(false));
        setNotificationsEnabled(false);
      }
    } catch (error) {
      console.error('Failed to toggle notifications:', error);
    }
  };

  const handleCheckVersion = async () => {
    setIsCheckingUpdate(true);
    try {
      const response = await fetch(
        'https://api.github.com/repos/Brianali-codes/FRAPP/releases/latest'
      );
      if (!response.ok) throw new Error();

      const data = await response.json();
      const rawLatestVersion = data.tag_name;

      const localClean = cleanVersion(CURRENT_VERSION);
      const remoteClean = cleanVersion(rawLatestVersion);

      if (remoteClean && remoteClean !== localClean) {
        setModalConfig({
          title: t('updateModal.title', 'Update Available'),
          message: t(
            'updateModal.description',
            'A newer version of the app ({{latest}}) is out. Upgrade from your current build ({{current}}) to get access to the latest changes.',
            { latest: rawLatestVersion, current: CURRENT_VERSION }
          ),
          type: 'update',
          actionText: t('updateModal.updateNow', 'Update Now'),
          onAction: () => Linking.openURL(data.html_url || APP_REPO_URL),
        });
      } else {
        setModalConfig({
          title: t('modals.upToDateTitle', 'Up to Date'),
          message: t(
            'modals.upToDateMessage',
            'You are already running our latest version ({{version}}). No updates needed.',
            { version: CURRENT_VERSION }
          ),
          type: 'success',
          actionText: t('modals.upToDateAction', 'Awesome'),
          onAction: () => setModalVisible(false),
        });
      }
      setModalVisible(true);
    } catch (error) {
      setModalConfig({
        title: t('modals.checkFailedTitle', 'Check Failed'),
        message: t(
          'modals.checkFailedMessage',
          'Could not complete version cross-reference check at this time. Please check your network connection and try again.'
        ),
        type: 'error',
        actionText: t('modals.failedAction', 'Close'),
        onAction: () => setModalVisible(false),
      });
      setModalVisible(true);
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor }}>
      <ScrollView
        style={{ backgroundColor }}
        className="flex-1 px-4 pt-10"
        contentContainerStyle={{ paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}
      >
        {/* --- BRAND HEADER ROW --- */}
        <View className="flex-row items-center justify-between w-full mb-6">
          <Pressable className="flex-row items-center gap-2 flex-1 pr-2 active:opacity-90">
            <View
              style={{ backgroundColor: accent.primary }}
              className="w-9 h-9 rounded-xl overflow-hidden items-center justify-center shadow-sm shrink-0"
            >
              <Image
                source={require('../../assets/images/FRAPP_ICON1.png')}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />
            </View>
            <ThemedText
              numberOfLines={1}
              className="text-lg font-montBlack tracking-tight flex-shrink"
            >
              {t('header.title', 'Settings.')}
            </ThemedText>
          </Pressable>

          <View className="flex-row items-center gap-2">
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

        <ThemedText className="text-zinc-500 dark:text-zinc-400 text-sm leading-relaxed mb-6 font-mont">
          {t(
            'header.subtitle',
            'Customize your application behavior, fine-tune notifications, toggle display settings, or read open source credentials.'
          )}
        </ThemedText>

        {/* SECTION: PREFERENCES */}
        <ThemedText className="text-[11px] uppercase font-montBold tracking-widest text-zinc-400 mb-2.5 ml-1">
          {t('sections.preferences', 'Preferences.')}
        </ThemedText>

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
                shadowOffset: { width: 0, height: isDark ? 4 : 8 },
                shadowOpacity: isDark ? 0.35 : 0.1,
                shadowRadius: isDark ? 10 : 16,
              },
              android: { elevation: isDark ? 4 : 5 },
            }),
          ]}
          className="rounded-2xl p-2 mb-6"
        >
          {/* THEME APPEARANCE ROW */}
          <Pressable
            onPress={toggleTheme}
            className="flex-row items-center justify-between p-3 active:opacity-60"
          >
            <View className="flex-row items-center gap-3">
              <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                {isDark ? (
                  <Sun1 size="18" color={monochromeIconColor} variant="Broken" />
                ) : (
                  <Moon size="18" color={monochromeIconColor} variant="Broken" />
                )}
              </View>
              <ThemedText className="font-montBold text-sm">
                {t('preferences.themeAppearance', 'Theme Appearance')}
              </ThemedText>
            </View>
            <View className="flex-row items-center gap-1.5">
              <ThemedText className="text-xs text-zinc-400 font-montBold capitalize">
                {themeMode === 'dark'
                  ? t('preferences.themeDark', 'Dark Mode')
                  : t('preferences.themeLight', 'Light Mode')}
              </ThemedText>
              <ArrowRight2 size="14" color="#a1a1aa" />
            </View>
          </Pressable>

          <Divider className="opacity-10 bg-zinc-400 dark:bg-zinc-500 mx-3" />

          {/* AMOLED TRUE-BLACK ROW */}
          <View className="flex-row items-center justify-between p-3">
            <View className="flex-row items-center gap-3 flex-1 pr-4">
              <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                <Moon size="18" color={monochromeIconColor} variant="Bold" />
              </View>
              <View className="flex-1">
                <ThemedText className="font-montBold text-sm">
                  {t('preferences.amoledTitle', 'AMOLED True-Black')}
                </ThemedText>
                <ThemedText
                  className="text-[11px] text-zinc-400 mt-0.5 font-mont"
                  numberOfLines={2}
                >
                  {t('preferences.amoledSub', 'Pitch-black backgrounds for OLED displays')}
                </ThemedText>
              </View>
            </View>
            <Pressable
              onPress={toggleAmoled}
              className="active:opacity-60"
              hitSlop={10}
            >
              {amoledEnabled && isDark ? (
                <ToggleOnCircle size="42" color={accent.soft} variant="Bold" />
              ) : (
                <ToggleOffCircle
                  size="42"
                  color={isDark ? '#52525b' : '#a1a1aa'}
                  variant="Outline"
                />
              )}
            </Pressable>
          </View>

          <Divider className="opacity-10 bg-zinc-400 dark:bg-zinc-500 mx-3" />

          {/* ACCENT COLOR PICKER ROW */}
          <View className="p-3">
            <View className="flex-row items-center justify-between mb-3">
              <View className="flex-row items-center gap-3 flex-1 pr-3">
                <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                  <ColorSwatch size="18" color={accent.soft} variant="Bold" />
                </View>
                <View className="flex-1">
                  <ThemedText className="font-montBold text-sm">
                    {t('preferences.accentTitle', 'Accent Color')}
                  </ThemedText>
                  <ThemedText
                    className="text-[11px] text-zinc-400 mt-0.5 font-mont"
                    numberOfLines={1}
                  >
                    {t('preferences.accentSub', 'Personalize buttons, badges & active tabs')}
                  </ThemedText>
                </View>
              </View>
              <ThemedText
                style={{ color: accent.soft }}
                className="text-xs font-montBold capitalize"
              >
                {accent.label}
              </ThemedText>
            </View>

            <View className="flex-row items-center justify-between px-1">
              {ACCENT_OPTIONS.map((option) => {
                const isSelected = accentColor === option.id;
                return (
                  <Pressable
                    key={option.id}
                    onPress={() => setAccentColor(option.id as AccentColorId)}
                    hitSlop={6}
                    style={{
                      backgroundColor: option.primary,
                      borderWidth: isSelected ? 3 : 2,
                      borderColor: isSelected
                        ? isDark
                          ? '#ffffff'
                          : '#18181b'
                        : 'transparent',
                    }}
                    className="w-10 h-10 rounded-full items-center justify-center active:opacity-75 shadow-sm"
                  >
                    {isSelected && (
                      <TickCircle size="18" color="#ffffff" variant="Bold" />
                    )}
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Divider className="opacity-10 bg-zinc-400 dark:bg-zinc-500 mx-3" />

          {/* APP LANGUAGE SELECTION CELL */}
          <Pressable
            onPress={() => setLanguageModalVisible(true)}
            className="flex-row items-center justify-between p-3 active:opacity-60"
          >
            <View className="flex-row items-center gap-3">
              <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                <Global size="18" color={monochromeIconColor} variant="Broken" />
              </View>
              <View>
                <ThemedText className="font-montBold text-sm">
                  {t('preferences.appLanguage', 'App Language')}
                </ThemedText>
                <ThemedText className="text-[11px] text-zinc-400 mt-0.5 font-mont">
                  {t('preferences.appLanguageSub', 'Switch translation layers')}
                </ThemedText>
              </View>
            </View>
            <View className="flex-row items-center gap-1.5">
              <ThemedText style={{ color: accent.soft }} className="text-xs font-montBold">
                {activeLanguageName}
              </ThemedText>
              <ArrowRight2 size="14" color="#a1a1aa" />
            </View>
          </Pressable>

          <Divider className="opacity-10 bg-zinc-400 dark:bg-zinc-500 mx-3" />

          {/* LOCAL CURRENCY ROW */}
          <Pressable
            onPress={() => setCurrencyModalVisible(true)}
            className="flex-row items-center justify-between p-3 active:opacity-60"
          >
            <View className="flex-row items-center gap-3 flex-1 pr-4">
              <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                <DollarCircle size="18" color={monochromeIconColor} variant="Broken" />
              </View>
              <View className="flex-1">
                <ThemedText className="font-montBold text-sm">
                  {t('preferences.currencyTitle', 'Display Currency')}
                </ThemedText>
                <ThemedText
                  className="text-[11px] text-zinc-400 mt-0.5 font-mont"
                  numberOfLines={1}
                >
                  {currency === 'USD'
                    ? t('preferences.currencyUsdOnly', 'USD only ($)')
                    : `${activeCurrencyMeta.code} (${activeCurrencyMeta.symbol.trim()}) alongside USD`}
                </ThemedText>
              </View>
            </View>
            <View className="flex-row items-center gap-1.5">
              <ThemedText style={{ color: accent.soft }} className="text-xs font-montBold">
                {currency}
              </ThemedText>
              <ArrowRight2 size="16" color={isDark ? '#71717a' : '#a1a1aa'} variant="Linear" />
            </View>
          </Pressable>

          <Divider className="opacity-10 bg-zinc-400 dark:bg-zinc-500 mx-3" />

          {/* DEFAULT STARTUP FILTERS ROW */}
          <Pressable
            onPress={() => setDefaultFiltersModalVisible(true)}
            className="flex-row items-center justify-between p-3 active:opacity-60"
          >
            <View className="flex-row items-center gap-3 flex-1 pr-4">
              <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                <Filter size="18" color={monochromeIconColor} variant="Broken" />
              </View>
              <View className="flex-1">
                <ThemedText className="font-montBold text-sm">
                  {t('preferences.defaultFiltersTitle', 'Default Startup Filters')}
                </ThemedText>
                <ThemedText
                  className="text-[11px] text-zinc-400 mt-0.5 font-mont"
                  numberOfLines={1}
                >
                  {formatGiveawayDefaultLabel(feedPrefs.defaultGiveawayPlatforms)} • {activeDealsDefaultLabel}
                </ThemedText>
              </View>
            </View>
            <ArrowRight2 size="14" color="#a1a1aa" />
          </Pressable>

          <Divider className="opacity-10 bg-zinc-400 dark:bg-zinc-500 mx-3" />

          {/* HIDE DLCS & IN-GAME LOOT ROW */}
          <View className="flex-row items-center justify-between p-3">
            <View className="flex-row items-center gap-3 flex-1 pr-4">
              <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                <Game size="18" color={monochromeIconColor} variant="Broken" />
              </View>
              <View className="flex-1">
                <ThemedText className="font-montBold text-sm">
                  {t('preferences.hideDlcsTitle', 'Hide DLCs & Loot')}
                </ThemedText>
                <ThemedText
                  className="text-[11px] text-zinc-400 mt-0.5 font-mont"
                  numberOfLines={2}
                >
                  {t(
                    'preferences.hideDlcsSub',
                    'Show only full games and playtests in the Giveaways feed'
                  )}
                </ThemedText>
              </View>
            </View>
            <Pressable
              onPress={() => setHideDlcs(!feedPrefs.hideDlcs)}
              className="active:opacity-60"
              hitSlop={10}
            >
              {feedPrefs.hideDlcs ? (
                <ToggleOnCircle size="42" color={accent.soft} variant="Bold" />
              ) : (
                <ToggleOffCircle
                  size="42"
                  color={isDark ? '#52525b' : '#a1a1aa'}
                  variant="Outline"
                />
              )}
            </Pressable>
          </View>

          <Divider className="opacity-10 bg-zinc-400 dark:bg-zinc-500 mx-3" />

          {/* NOTIFICATION SETTINGS ROW */}
          <View className="flex-row items-center justify-between p-3">
            <View className="flex-row items-center gap-3 flex-1 pr-4">
              <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                <Notification size="18" color={monochromeIconColor} variant="Broken" />
              </View>
              <View className="flex-1">
                <ThemedText className="font-montBold text-sm">
                  {t('preferences.notificationSettings', 'Notification Settings')}
                </ThemedText>
                <ThemedText
                  className="text-[11px] text-zinc-400 mt-0.5 font-mont"
                  numberOfLines={2}
                >
                  {t('preferences.notificationSettingsSub', 'Turn Notifications On or Off')}
                </ThemedText>
              </View>
            </View>
            <Pressable
              onPress={() => handleNotificationToggle(!notificationsEnabled)}
              className="active:opacity-60"
              hitSlop={10}
            >
              {notificationsEnabled ? (
                <ToggleOnCircle size="42" color={accent.soft} variant="Bold" />
              ) : (
                <ToggleOffCircle
                  size="42"
                  color={isDark ? '#52525b' : '#a1a1aa'}
                  variant="Outline"
                />
              )}
            </Pressable>
          </View>

          <Divider className="opacity-10 bg-zinc-400 dark:bg-zinc-500 mx-3" />

          {/* ALERT SOURCES & STORES ROW */}
          <Pressable
            onPress={() => setNotifPrefsModalVisible(true)}
            className="flex-row items-center justify-between p-3 active:opacity-60"
          >
            <View className="flex-row items-center gap-3 flex-1 pr-4">
              <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                <Filter size="18" color={monochromeIconColor} variant="Broken" />
              </View>
              <View className="flex-1">
                <ThemedText className="font-montBold text-sm">
                  {t('preferences.alertSourcesTitle', 'Alert Sources & Stores')}
                </ThemedText>
                <ThemedText
                  className="text-[11px] text-zinc-400 mt-0.5 font-mont"
                  numberOfLines={1}
                >
                  {formatNotificationPrefsSummary(notifPrefs)}
                </ThemedText>
              </View>
            </View>
            <ArrowRight2 size="14" color="#a1a1aa" />
          </Pressable>

              <Divider className="opacity-10 bg-zinc-400 dark:bg-zinc-500 mx-3" />

          {/* QUIET HOURS & KEYWORD WATCHLIST ROW */}
          <Pressable
            onPress={() => setAlertRulesModalVisible(true)}
            className="flex-row items-center justify-between p-3 active:opacity-60"
          >
            <View className="flex-row items-center gap-3 flex-1 pr-4">
              <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                <TimerStart size="18" color={monochromeIconColor} variant="Broken" />
              </View>
              <View className="flex-1">
                <ThemedText className="font-montBold text-sm">
                  {t('preferences.alertRulesTitle', 'Quiet Hours & Watchlist')}
                </ThemedText>
                <ThemedText
                  className="text-[11px] text-zinc-400 mt-0.5 font-mont"
                  numberOfLines={1}
                >
                  {formatAlertRulesSummary(alertRules)}
                </ThemedText>
              </View>
            </View>
            <ArrowRight2 size="14" color="#a1a1aa" />
          </Pressable>

          <Divider className="opacity-10 bg-zinc-400 dark:bg-zinc-500 mx-3" />

          {/* OPEN IN EXTERNAL BROWSER ROW */}
          <View className="flex-row items-center justify-between p-3">
            <View className="flex-row items-center gap-3 flex-1 pr-4">
              <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                <ExportSquare size="18" color={monochromeIconColor} variant="Broken" />
              </View>
              <View className="flex-1">
                <ThemedText className="font-montBold text-sm">
                  {t('preferences.externalBrowserTitle', 'Open in External Browser')}
                </ThemedText>
                <ThemedText
                  className="text-[11px] text-zinc-400 mt-0.5 font-mont"
                  numberOfLines={2}
                >
                  {t(
                    'preferences.externalBrowserSub',
                    'Launch Steam, Epic, or your default browser to stay signed in'
                  )}
                </ThemedText>
              </View>
            </View>
            <Pressable
              onPress={() => handleToggleExternalBrowser(!openExternal)}
              className="active:opacity-60"
              hitSlop={10}
            >
              {openExternal ? (
                <ToggleOnCircle size="42" color={accent.soft} variant="Bold" />
              ) : (
                <ToggleOffCircle
                  size="42"
                  color={isDark ? '#52525b' : '#a1a1aa'}
                  variant="Outline"
                />
              )}
            </Pressable>
          </View>

          <Divider className="opacity-10 bg-zinc-400 dark:bg-zinc-500 mx-3" />

          {/* JSON BACKUP & RESTORE ROW */}
          <Pressable
            onPress={() => {
              setBackupStatus(null);
              setBackupModalVisible(true);
            }}
            className="flex-row items-center justify-between p-3 active:opacity-60"
          >
            <View className="flex-row items-center gap-3 flex-1 pr-4">
              <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                <ArchiveAdd size="18" color={monochromeIconColor} variant="Broken" />
              </View>
              <View className="flex-1">
                <ThemedText className="font-montBold text-sm">
                  {t('preferences.backupTitle', 'Backup & Restore')}
                </ThemedText>
                <ThemedText
                  className="text-[11px] text-zinc-400 mt-0.5 font-mont"
                  numberOfLines={1}
                >
                  {t('preferences.backupSub', 'Export or import your library & settings as JSON')}
                </ThemedText>
              </View>
            </View>
            <ArrowRight2 size="14" color="#a1a1aa" />
          </Pressable>

          <Divider className="opacity-10 bg-zinc-400 dark:bg-zinc-500 mx-3" />

          {/* APP INTRODUCTION ONBOARDING */}
          <Pressable
            onPress={() => router.push('/onboarding')}
            className="flex-row items-center justify-between p-3 active:opacity-60"
          >
            <View className="flex-row items-center gap-3">
              <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                <InfoCircle size="18" color={monochromeIconColor} variant="Broken" />
              </View>
              <View>
                <ThemedText className="font-montBold text-sm">
                  {t('preferences.appIntroduction', 'App Introduction')}
                </ThemedText>
                <ThemedText className="text-[11px] text-zinc-400 mt-0.5 font-mont">
                  {t('preferences.appIntroductionSub', 'Revisit Onboarding')}
                </ThemedText>
              </View>
            </View>
            <ArrowRight2 size="14" color="#a1a1aa" />
          </Pressable>

          <Divider className="opacity-10 bg-zinc-400 dark:bg-zinc-500 mx-3" />

          {/* REPORT BUG */}
          <Pressable
            onPress={() => router.push('/report')}
            className="flex-row items-center justify-between p-3 active:opacity-60"
          >
            <View className="flex-row items-center gap-3">
              <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                <Warning2 size="18" color={monochromeIconColor} variant="Broken" />
              </View>
              <View>
                <ThemedText className="font-montBold text-sm">
                  {t('preferences.Report', 'Report Bug')}
                </ThemedText>
                <ThemedText className="text-[11px] text-zinc-400 mt-0.5 font-mont">
                  {t('preferences.ReportSub', 'Report Bugs or Issues')}
                </ThemedText>
              </View>
            </View>
            <ArrowRight2 size="14" color="#a1a1aa" />
          </Pressable>

          <Divider className="opacity-10 bg-zinc-400 dark:bg-zinc-500 mx-3" />

          {/* CHECK FOR UPDATES ACTION CELL */}
          <Pressable
            onPress={handleCheckVersion}
            disabled={isCheckingUpdate}
            className="flex-row items-center justify-between p-3 active:opacity-60 disabled:opacity-50"
          >
            <View className="flex-row items-center gap-3">
              <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                <Refresh2 size="18" color={monochromeIconColor} variant="Broken" />
              </View>
              <View>
                <ThemedText className="font-montBold text-sm">
                  {t('preferences.checkForUpdates', 'Check for Updates')}
                </ThemedText>
                <ThemedText className="text-[11px] text-zinc-400 mt-0.5 font-mont">
                  {t('preferences.checkForUpdatesSub', 'Verify server-side app builds')}
                </ThemedText>
              </View>
            </View>
            <View className="flex-row items-center gap-1.5">
              <ThemedText style={{ color: accent.soft }} className="text-xs font-montBold">
                {CURRENT_VERSION}
              </ThemedText>
              <ArrowRight2 size="14" color="#a1a1aa" />
            </View>
          </Pressable>
        </View>

        {/* SECTION: ABOUT */}
        <ThemedText className="text-[11px] uppercase font-montBold tracking-widest text-zinc-400 mb-2.5 ml-1">
          {t('sections.about', 'About.')}
        </ThemedText>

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
                shadowOffset: { width: 0, height: isDark ? 4 : 8 },
                shadowOpacity: isDark ? 0.35 : 0.1,
                shadowRadius: isDark ? 10 : 16,
              },
              android: { elevation: isDark ? 4 : 5 },
            }),
          ]}
          className="rounded-2xl p-2 mb-6"
        >
          {/* ABOUT DEVELOPER */}
          <Pressable
            onPress={() => Linking.openURL('https://brian-ali.netlify.app')}
            className="flex-row items-center justify-between p-3 active:opacity-60"
          >
            <View className="flex-row items-center gap-3">
              <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                <User size="18" color={monochromeIconColor} variant="Broken" />
              </View>
              <View>
                <ThemedText className="font-montBold text-sm">
                  {t('about.developer', 'About Developer')}
                </ThemedText>
                <ThemedText className="text-[11px] text-zinc-400 mt-0.5 font-mont">
                  {t('about.developerSub', 'Visit personal portfolio')}
                </ThemedText>
              </View>
            </View>
            <ArrowRight2 size="14" color="#a1a1aa" />
          </Pressable>

          <Divider className="opacity-10 bg-zinc-400 dark:bg-zinc-500 mx-3" />

          {/* MORE APPS */}
          <Pressable
            onPress={() => Linking.openURL('https://github.com/brianali-codes')}
            className="flex-row items-center justify-between p-3 active:opacity-60"
          >
            <View className="flex-row items-center gap-3">
              <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                <Mobile size="18" color={monochromeIconColor} variant="Broken" />
              </View>
              <View>
                <ThemedText className="font-montBold text-sm">
                  {t('about.moreApps', 'More Apps')}
                </ThemedText>
                <ThemedText className="text-[11px] text-zinc-400 mt-0.5 font-mont">
                  {t('about.moreAppsSub', 'Explore GitHub projects')}
                </ThemedText>
              </View>
            </View>
            <ArrowRight2 size="14" color="#a1a1aa" />
          </Pressable>

          <Divider className="opacity-10 bg-zinc-400 dark:bg-zinc-500 mx-3" />

          {/* SOCIALS */}
          <Pressable
            onPress={() => setSocialsModalVisible(true)}
            className="flex-row items-center justify-between p-3 active:opacity-60"
          >
            <View className="flex-row items-center gap-3">
              <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                <Share size="18" color={monochromeIconColor} variant="Broken" />
              </View>
              <View>
                <ThemedText className="font-montBold text-sm">
                  {t('about.socials', 'Socials')}
                </ThemedText>
                <ThemedText className="text-[11px] text-zinc-400 mt-0.5 font-mont">
                  {t('about.socialsSub', 'Connect across networks')}
                </ThemedText>
              </View>
            </View>
            <ArrowRight2 size="14" color="#a1a1aa" />
          </Pressable>

          <Divider className="opacity-10 bg-zinc-400 dark:bg-zinc-500 mx-3" />

          {/* Privacy Policy */}
          <Pressable
            onPress={() => Linking.openURL('https://frappgiveaways.vercel.app/privacy-policy')}
            className="flex-row items-center justify-between p-3 active:opacity-60"
          >
            <View className="flex-row items-center gap-3">
              <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                <Lock1 size="18" color={monochromeIconColor} variant="Broken" />
              </View>
              <View>
                <ThemedText className="font-montBold text-sm">
                  {t('about.privacy', 'Privacy Policy')}
                </ThemedText>
                <ThemedText className="text-[11px] text-zinc-400 mt-0.5 font-mont">
                  {t('about.privacySub', "View Frapp's Policies")}
                </ThemedText>
              </View>
            </View>
            <ArrowRight2 size="14" color="#a1a1aa" />
          </Pressable>
        </View>

        {/* SECTION: COMMUNITY & SUPPORT */}
        <ThemedText className="text-[11px] uppercase font-montBold tracking-widest text-zinc-400 mb-2.5 ml-1">
          {t('sections.community', 'Community & Support.')}
        </ThemedText>

        <View className="w-full mb-6">
          <Pressable
            onPress={() => Linking.openURL(APP_REPO_URL)}
            style={[
              {
                backgroundColor: cardBgColor,
                borderWidth: 1,
                borderColor: adaptiveBorderColor,
              },
              Platform.select({
                ios: {
                  shadowColor: '#000000',
                  shadowOffset: { width: 0, height: isDark ? 2 : 4 },
                  shadowOpacity: isDark ? 0.25 : 0.06,
                  shadowRadius: 8,
                },
                android: { elevation: 2 },
              }),
            ]}
            className="rounded-2xl p-4 mb-3 active:opacity-85"
          >
            <ThemedText className="font-montBlack text-base tracking-tight mb-1">
              {t('community.supportOpenSource', '100% Free & Transparent')}
            </ThemedText>

            <ThemedText className="text-zinc-500 dark:text-zinc-400 text-xs leading-relaxed font-mont mb-4">
              {t(
                'community.supportOpenSourceSub',
                'No ads, no tracking. If Frapp helped you grab game deals, consider dropping a star on GitHub!'
              )}
            </ThemedText>

            <View
              style={{
                borderColor: adaptiveBorderColor,
                backgroundColor: isDark
                  ? 'rgba(255, 255, 255, 0.03)'
                  : 'rgba(0, 0, 0, 0.02)',
              }}
              className="flex-row items-center justify-between px-3.5 py-2.5 rounded-xl border"
            >
              <View
                style={{
                  backgroundColor: accent.primary,
                }}
                className="p-3 rounded-lg"
              >
                <ThemedText className="font-montBlack text-xs text-white">
                  {t('community.starGithub', 'Star Us')}
                </ThemedText>
              </View>

              <View className="flex-row items-center gap-2">
                <Star1 size="16" color={accent.primary} variant="Bold" />
                <ThemedText className="font-montBold text-xs text-zinc-700 dark:text-zinc-200">
                  {formattedStars}
                </ThemedText>
              </View>
            </View>
          </Pressable>

          {/* 2. KO-FI & PATREON SUPPORT CARD */}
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
                  shadowOffset: { width: 0, height: isDark ? 2 : 4 },
                  shadowOpacity: isDark ? 0.25 : 0.06,
                  shadowRadius: 8,
                },
                android: { elevation: 2 },
              }),
            ]}
            className="rounded-2xl p-4"
          >
            <View className="flex-row items-center gap-2 mb-1.5">
              <ThemedText className="font-montBlack text-sm tracking-tight">
                {t('community.buyCoffee', 'Buy me a Coffee')}
              </ThemedText>
            </View>

            <ThemedText className="text-zinc-500 dark:text-zinc-400 text-xs leading-relaxed mb-4 font-mont">
              {t(
                'community.buyCoffeeSub',
                'Help keep the servers running and the coffee flowing! A small donation helps us maintain the project and add new features.'
              )}
            </ThemedText>

            <View className="flex-row items-center gap-3 w-full">
              <Pressable
                onPress={() => Linking.openURL('https://ko-fi.com/brianalicodes')}
                style={{
                  borderColor: adaptiveBorderColor,
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.03)'
                    : 'rgba(0, 0, 0, 0.02)',
                }}
                className="flex-1 flex-row items-center justify-center gap-2 py-3 px-2 rounded-xl border active:opacity-70"
              >
                <Coffee size="16" color={isDark ? '#e4e4e7' : '#27272a'} variant="Broken" />
                <ThemedText className="font-montBold text-xs">
                  {t('community.donateKofi', 'Ko-fi')}
                </ThemedText>
              </Pressable>

              <Pressable
                onPress={() => Linking.openURL('https://www.patreon.com/c/brianali_codes')}
                style={{
                  borderColor: adaptiveBorderColor,
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.03)'
                    : 'rgba(0, 0, 0, 0.02)',
                }}
                className="flex-1 flex-row items-center justify-center gap-2 py-3 px-2 rounded-xl border active:opacity-70"
              >
                <Heart size="16" color={isDark ? '#e4e4e7' : '#27272a'} variant="Broken" />
                <ThemedText className="font-montBold text-xs">
                  {t('community.donatePatreon', 'Patreon')}
                </ThemedText>
              </Pressable>
            </View>
          </View>
        </View>

        {/* SECTION: DATA PROVIDERS */}
        <ThemedText className="text-[11px] uppercase font-montBold tracking-widest text-zinc-400 mb-2.5 ml-1">
          {t('sections.providers', 'Data Providers.')}
        </ThemedText>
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
                shadowOffset: { width: 0, height: isDark ? 4 : 8 },
                shadowOpacity: isDark ? 0.35 : 0.1,
                shadowRadius: isDark ? 10 : 16,
              },
              android: { elevation: isDark ? 4 : 5 },
            }),
          ]}
          className="rounded-2xl p-2"
        >
          <Pressable
            onPress={() => Linking.openURL(APP_URLS.GAME_POWER_URL)}
            className="flex-row items-center justify-between p-3 active:opacity-60"
          >
            <View className="flex-row items-center gap-3">
              <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                <Global size="18" color={monochromeIconColor} variant="Broken" />
              </View>
              <View>
                <ThemedText className="font-montBold text-sm">
                  {t('providers.gamepower', 'Gamepower Site')}
                </ThemedText>
                <ThemedText className="text-[11px] text-zinc-400 mt-0.5 font-mont">
                  {t('providers.gamepowerSub', 'Primary giveaways API')}
                </ThemedText>
              </View>
            </View>
            <ArrowRight2 size="14" color="#a1a1aa" />
          </Pressable>
          <Divider className="opacity-10 bg-zinc-400 dark:bg-zinc-500 mx-3" />
          <Pressable
            onPress={() => Linking.openURL(APP_URLS.CHEAP_SHARK_URL)}
            className="flex-row items-center justify-between p-3 active:opacity-60"
          >
            <View className="flex-row items-center gap-3">
              <View className={`w-8 h-8 rounded-xl items-center justify-center ${iconWrapperBg}`}>
                <Global size="18" color={monochromeIconColor} variant="Broken" />
              </View>
              <View>
                <ThemedText className="font-montBold text-sm">
                  {t('providers.cheapshark', 'CheapShark API')}
                </ThemedText>
                <ThemedText className="text-[11px] text-zinc-400 mt-0.5 font-mont">
                  {t('providers.cheapsharkSub', 'Video Game Deals API')}
                </ThemedText>
              </View>
            </View>
            <ArrowRight2 size="14" color="#a1a1aa" />
          </Pressable>
        </View>
      </ScrollView>

      {/* --- SERVER CROSS-REFERENCE STATUS MODAL --- */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/60 px-6">
          <View
            style={{
              backgroundColor: modalBgColor,
              borderColor: adaptiveBorderColor,
              borderWidth: 1,
            }}
            className="w-full rounded-3xl p-6 items-center shadow-2xl max-w-sm"
          >
            <Pressable
              onPress={() => setModalVisible(false)}
              className="absolute top-4 right-4 active:opacity-60"
            >
              <CloseCircle size="22" color={isDark ? '#a1a1aa' : '#71717a'} variant="Broken" />
            </Pressable>

            <ThemedText className="font-montBlack text-lg text-center mt-2 mb-3 tracking-tight">
              {modalConfig.title}
            </ThemedText>

            <ThemedText className="font-mont text-zinc-500 dark:text-zinc-400 text-sm text-center leading-relaxed mb-6 px-1">
              {modalConfig.message}
            </ThemedText>

            <View className="flex-row items-center gap-3 w-full">
              {modalConfig.type === 'update' && (
                <Button
                  type="dark"
                  text={t('updateModal.later', 'Later')}
                  onPress={() => modalVisible && setModalVisible(false)}
                  className="flex-1 font-montBold"
                />
              )}
              <Button
                type={modalConfig.type === 'error' ? 'dark' : 'primary'}
                text={modalConfig.actionText || t('modals.ok', 'OK')}
                onPress={() => {
                  if (modalConfig.onAction) modalConfig.onAction();
                  setModalVisible(false);
                }}
                className="flex-1 font-montBold"
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* JSON BACKUP & RESTORE MODAL */}
      <Modal
        visible={backupModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setBackupModalVisible(false)}
      >
        <View className="flex-1 bg-black/60 justify-center items-center px-5">
          <Pressable
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
            onPress={() => setBackupModalVisible(false)}
          />
          <View
            style={{
              backgroundColor: modalBgColor,
              borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
              borderWidth: 1,
            }}
            className="w-full rounded-3xl p-5 shadow-2xl"
          >
            <View className="flex-row items-center justify-between mb-1">
              <ThemedText className="font-montBlack text-base tracking-tight">
                {t('preferences.backupModalTitle', 'Local JSON Backup')}
              </ThemedText>
              <Pressable
                onPress={() => setBackupModalVisible(false)}
                hitSlop={10}
                className="active:opacity-60"
              >
                <CloseCircle size="22" color={isDark ? '#a1a1aa' : '#71717a'} variant="Broken" />
              </Pressable>
            </View>

            <ThemedText className="font-mont text-[11px] text-zinc-400 mb-4">
              Export your saved games, claimed archive, price alerts, and preferences—no cloud or account needed.
            </ThemedText>

            <Button
              type="primary"
              text={t('preferences.exportJson', 'Export / Share Backup JSON')}
              onPress={handleExportBackup}
              className="w-full mb-4"
            />

            <ThemedText
              style={{ color: accent.soft }}
              className="text-[11px] font-montBold uppercase tracking-wider mb-2"
            >
              Restore from JSON
            </ThemedText>

            <TextInput
              value={restoreInput}
              onChangeText={setRestoreInput}
              placeholder='Paste your {"app":"FRAPP", ...} backup JSON here'
              placeholderTextColor={isDark ? '#71717a' : '#a1a1aa'}
              multiline
              textAlignVertical="top"
              autoCapitalize="none"
              autoCorrect={false}
              style={{
                backgroundColor: cardBgColor,
                borderColor: adaptiveBorderColor,
                color: isDark ? '#ffffff' : '#18181b',
                height: 110,
              }}
              className="rounded-2xl p-3 border font-mont text-xs mb-3"
            />

            {backupStatus && (
              <View
                className={`rounded-xl px-3 py-2 mb-3 ${
                  backupStatus.type === 'error' ? 'bg-red-500/15' : 'bg-emerald-500/15'
                }`}
              >
                <ThemedText
                  style={{
                    color: backupStatus.type === 'error' ? '#f87171' : '#34d399',
                  }}
                  className="text-[11px] font-montBold"
                >
                  {backupStatus.text}
                </ThemedText>
              </View>
            )}

            <Button
              type="dark"
              text={t('preferences.restoreJson', 'Restore Backup')}
              onPress={handleRestoreBackup}
              className="w-full"
            />
          </View>
        </View>
      </Modal>

      {/* --- SOCIALS CONNECT SELECTION MODAL --- */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={socialsModalVisible}
        onRequestClose={() => setSocialsModalVisible(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/60 px-6">
          <View
            style={{
              backgroundColor: modalBgColor,
              borderColor: adaptiveBorderColor,
              borderWidth: 1,
            }}
            className="w-full rounded-3xl p-6 shadow-2xl max-w-sm"
          >
            <Pressable
              onPress={() => setSocialsModalVisible(false)}
              className="absolute top-4 right-4 active:opacity-60 z-10"
            >
              <CloseCircle size="22" color={isDark ? '#a1a1aa' : '#71717a'} variant="Broken" />
            </Pressable>

            <ThemedText className="font-montBlack text-lg text-center mt-2 mb-5 tracking-tight">
              {t('modals.socialsTitle', 'Connect with Me')}
            </ThemedText>

            <View className="gap-2 w-full mb-2">
              <Button
                type="primary"
                text="Twitter / X"
                onPress={() => {
                  Linking.openURL('https://x.com/brianali427');
                  setSocialsModalVisible(false);
                }}
                className="w-full font-montBold"
              />
              <Button
                type="dark"
                text="Instagram"
                onPress={() => {
                  Linking.openURL('https://instagram.com/brianali_codes');
                  setSocialsModalVisible(false);
                }}
                className="w-full font-montBold"
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* CURRENCY PICKER MODAL */}
      <Modal
        visible={currencyModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCurrencyModalVisible(false)}
      >
        <View className="flex-1 bg-black/60 justify-center items-center px-5">
          <Pressable
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
            onPress={() => setCurrencyModalVisible(false)}
          />
          <View
            style={{
              backgroundColor: modalBgColor,
              borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
              borderWidth: 1,
            }}
            className="w-full rounded-3xl p-5 shadow-2xl"
          >
            <View className="flex-row items-center justify-between mb-1">
              <ThemedText className="font-montBlack text-base tracking-tight">
                {t('preferences.currencyModalTitle', 'Display Currency')}
              </ThemedText>
              <Pressable
                onPress={() => setCurrencyModalVisible(false)}
                hitSlop={10}
                className="active:opacity-60"
              >
                <CloseCircle size="22" color={isDark ? '#a1a1aa' : '#71717a'} variant="Broken" />
              </Pressable>
            </View>

            <ThemedText className="font-mont text-[11px] text-zinc-400 mb-4">
              {t(
                'preferences.currencyModalSub',
                'Shows approximate local prices alongside USD using daily cached rates.'
              )}
            </ThemedText>

            <View className="gap-2">
              {SUPPORTED_CURRENCIES.map((item) => {
                const isSelected = currency === item.code;
                return (
                  <Pressable
                    key={item.code}
                    onPress={() => handleSelectCurrency(item.code)}
                    style={{
                      backgroundColor: isSelected ? accent.tintBg : cardBgColor,
                      borderColor: isSelected
                        ? accent.primary
                        : isDark
                          ? 'rgba(255,255,255,0.06)'
                          : 'rgba(0,0,0,0.05)',
                      borderWidth: 1,
                    }}
                    className="flex-row items-center justify-between px-3.5 py-3 rounded-2xl active:opacity-75"
                  >
                    <View className="flex-row items-center gap-3">
                      <View
                        style={{ backgroundColor: accent.tintBg }}
                        className="w-9 h-9 rounded-xl items-center justify-center"
                      >
                        <ThemedText
                          style={{ color: accent.soft }}
                          className="font-montBlack text-xs"
                        >
                          {item.symbol.trim()}
                        </ThemedText>
                      </View>
                      <View>
                        <ThemedText className="font-montBold text-sm">
                          {item.code}
                        </ThemedText>
                        <ThemedText className="font-mont text-[11px] text-zinc-400">
                          {item.label}
                        </ThemedText>
                      </View>
                    </View>

                    {isSelected && (
                      <TickCircle size="20" color={accent.primary} variant="Bold" />
                    )}
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>

      {/* DEFAULT STARTUP FILTERS MODAL */}
      <Modal
        visible={defaultFiltersModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDefaultFiltersModalVisible(false)}
      >
        <View className="flex-1 bg-black/60 justify-center items-center px-5">
          <Pressable
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
            onPress={() => setDefaultFiltersModalVisible(false)}
          />
          <View
            style={{
              backgroundColor: modalBgColor,
              borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
              borderWidth: 1,
              maxHeight: '80%',
            }}
            className="w-full rounded-3xl p-5 shadow-2xl"
          >
            <View className="flex-row items-center justify-between mb-1">
              <ThemedText className="font-montBlack text-base tracking-tight">
                {t('preferences.defaultFiltersModalTitle', 'Default Startup Filters')}
              </ThemedText>
              <Pressable
                onPress={() => setDefaultFiltersModalVisible(false)}
                hitSlop={10}
                className="active:opacity-60"
              >
                <CloseCircle size="22" color={isDark ? '#a1a1aa' : '#71717a'} variant="Broken" />
              </Pressable>
            </View>

            <ThemedText className="font-mont text-[11px] text-zinc-400 mb-4">
              {t(
                'preferences.defaultFiltersModalSub',
                'Choose which platforms load automatically when you open FRAPP.'
              )}
            </ThemedText>

            <ScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator={false}>
              {/* Giveaways Multi-Platform Defaults */}
              <ThemedText
                style={{ color: accent.soft }}
                className="text-[11px] font-montBold uppercase tracking-wider mb-2"
              >
                Giveaways Platforms (Multi-select)
              </ThemedText>
              <View className="flex-row flex-wrap gap-2 mb-5">
                <Pressable
                  onPress={() => setDefaultGiveawayPlatforms([])}
                  style={{
                    backgroundColor:
                      feedPrefs.defaultGiveawayPlatforms.length === 0 ? accent.primary : cardBgColor,
                    borderColor:
                      feedPrefs.defaultGiveawayPlatforms.length === 0
                        ? accent.primary
                        : adaptiveBorderColor,
                    borderWidth: 1,
                  }}
                  className="px-3 py-1.5 rounded-full active:opacity-75"
                >
                  <ThemedText
                    style={{
                      color:
                        feedPrefs.defaultGiveawayPlatforms.length === 0
                          ? '#ffffff'
                          : isDark
                            ? '#d4d4d8'
                            : '#3f3f46',
                    }}
                    className="text-xs font-montBold"
                  >
                    All
                  </ThemedText>
                </Pressable>

                {GIVEAWAY_PLATFORM_OPTIONS.map((opt) => {
                  const selected = feedPrefs.defaultGiveawayPlatforms.includes(opt.id);
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => toggleDefaultGiveawayPlatform(opt.id)}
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
                        className="text-xs font-montBold"
                      >
                        {opt.label}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>

              {/* Deals Single-Store Default */}
              <ThemedText
                style={{ color: accent.soft }}
                className="text-[11px] font-montBold uppercase tracking-wider mb-2"
              >
                Game Deals Store
              </ThemedText>
              <View className="flex-row flex-wrap gap-2 mb-4">
                {DEALS_STORE_OPTIONS.map((store) => {
                  const selected = feedPrefs.defaultDealsStore === store.id;
                  return (
                    <Pressable
                      key={store.id}
                      onPress={() => setDefaultDealsStore(store.id)}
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
                        className="text-xs font-montBold"
                      >
                        {store.label}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <Button
              type="primary"
              text={t('common.done', 'Done')}
              onPress={() => setDefaultFiltersModalVisible(false)}
              className="w-full mt-2"
            />
          </View>
        </View>
      </Modal>

      {/* NOTIFICATION ALERT SOURCES MODAL */}
      <Modal
        visible={notifPrefsModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setNotifPrefsModalVisible(false)}
      >
        <View className="flex-1 bg-black/60 justify-center items-center px-5">
          <Pressable
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
            onPress={() => setNotifPrefsModalVisible(false)}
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
                Alert Sources & Stores
              </ThemedText>
              <Pressable
                onPress={() => setNotifPrefsModalVisible(false)}
                hitSlop={10}
                className="active:opacity-60"
              >
                <CloseCircle size="22" color={isDark ? '#a1a1aa' : '#71717a'} variant="Broken" />
              </Pressable>
            </View>

            <ThemedText className="font-mont text-[11px] text-zinc-400 mb-4">
              Pick what FRAPP notifies you about and filter by your favorite storefronts.
            </ThemedText>

            <ScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator={false}>
              {/* Alert Types */}
              <ThemedText
                style={{ color: accent.soft }}
                className="text-[11px] font-montBold uppercase tracking-wider mb-2"
              >
                Alert Types
              </ThemedText>
              <View className="flex-row gap-2 mb-4">
                <Pressable
                  onPress={() =>
                    setNotifPrefs((p) => ({ ...p, includeGiveaways: !p.includeGiveaways }))
                  }
                  style={{
                    backgroundColor: notifPrefs.includeGiveaways ? accent.primary : cardBgColor,
                    borderColor: notifPrefs.includeGiveaways ? accent.primary : adaptiveBorderColor,
                    borderWidth: 1,
                  }}
                  className="flex-1 py-2.5 rounded-xl items-center active:opacity-75"
                >
                  <ThemedText
                    style={{
                      color: notifPrefs.includeGiveaways
                        ? '#ffffff'
                        : isDark
                          ? '#d4d4d8'
                          : '#3f3f46',
                    }}
                    className="text-xs font-montBold"
                  >
                    Free Giveaways
                  </ThemedText>
                </Pressable>

                <Pressable
                  onPress={() =>
                    setNotifPrefs((p) => ({ ...p, includeDeals: !p.includeDeals }))
                  }
                  style={{
                    backgroundColor: notifPrefs.includeDeals ? accent.primary : cardBgColor,
                    borderColor: notifPrefs.includeDeals ? accent.primary : adaptiveBorderColor,
                    borderWidth: 1,
                  }}
                  className="flex-1 py-2.5 rounded-xl items-center active:opacity-75"
                >
                  <ThemedText
                    style={{
                      color: notifPrefs.includeDeals
                        ? '#ffffff'
                        : isDark
                          ? '#d4d4d8'
                          : '#3f3f46',
                    }}
                    className="text-xs font-montBold"
                  >
                    Crazy Deals
                  </ThemedText>
                </Pressable>
              </View>

              {/* Min Discount for Crazy Deals */}
              {notifPrefs.includeDeals && (
                <>
                  <ThemedText
                    style={{ color: accent.soft }}
                    className="text-[11px] font-montBold uppercase tracking-wider mb-2"
                  >
                    Minimum Deal Discount
                  </ThemedText>
                  <View className="flex-row flex-wrap gap-2 mb-5">
                    {[50, 70, 80, 90].map((pct) => {
                      const selected = notifPrefs.minDealDiscount === pct;
                      return (
                        <Pressable
                          key={pct}
                          onPress={() =>
                            setNotifPrefs((p) => ({ ...p, minDealDiscount: pct }))
                          }
                          style={{
                            backgroundColor: selected ? '#22c55e' : cardBgColor,
                            borderColor: selected ? '#22c55e' : adaptiveBorderColor,
                            borderWidth: 1,
                          }}
                          className="px-3.5 py-1.5 rounded-full active:opacity-75"
                        >
                          <ThemedText
                            style={{
                              color: selected ? '#ffffff' : isDark ? '#d4d4d8' : '#3f3f46',
                            }}
                            className="text-xs font-montBold"
                          >
                            {pct}%+ Off
                          </ThemedText>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )}

              {/* Giveaway Stores (Multi-select) */}
              {notifPrefs.includeGiveaways && (
                <>
                  <ThemedText
                    style={{ color: accent.soft }}
                    className="text-[11px] font-montBold uppercase tracking-wider mb-2"
                  >
                    Giveaway Stores (Multi-select)
                  </ThemedText>
                  <View className="flex-row flex-wrap gap-2 mb-5">
                    <Pressable
                      onPress={() =>
                        setNotifPrefs((p) => ({ ...p, giveawayPlatforms: [] }))
                      }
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
                        className="text-xs font-montBold"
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
                            className="text-xs font-montBold"
                          >
                            {opt.label}
                          </ThemedText>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )}

              {/* Deal Stores (Multi-select) */}
              {notifPrefs.includeDeals && (
                <>
                  <ThemedText
                    style={{ color: accent.soft }}
                    className="text-[11px] font-montBold uppercase tracking-wider mb-2"
                  >
                    Deal Stores (Multi-select)
                  </ThemedText>
                  <View className="flex-row flex-wrap gap-2 mb-4">
                    <Pressable
                      onPress={() => setNotifPrefs((p) => ({ ...p, dealStoreIds: [] }))}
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
                        className="text-xs font-montBold"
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
                            className="text-xs font-montBold"
                          >
                            {store.label}
                          </ThemedText>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )}
            </ScrollView>

            <Button
              type="primary"
              text="Save & Reschedule Alerts"
              onPress={handleSaveNotifPrefs}
              className="w-full mt-2"
            />
            {__DEV__ && (
              <Button
                type="dark"
                text="Test Alerts Now (Log + Preview)"
                onPress={async () => {
                  await saveNotificationPrefs(notifPrefs);
                  await testNotificationPrefsNow();
                }}
                className="w-full mt-2"
              />
            )}
          </View>
        </View>
      </Modal>

      {/* QUIET HOURS & KEYWORD WATCHLIST MODAL */}
      <Modal
        visible={alertRulesModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAlertRulesModalVisible(false)}
      >
        <View className="flex-1 bg-black/60 justify-center items-center px-5">
          <Pressable
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
            onPress={() => setAlertRulesModalVisible(false)}
          />
          <View
            style={{
              backgroundColor: modalBgColor,
              borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
              borderWidth: 1,
              maxHeight: '84%',
            }}
            className="w-full rounded-3xl p-5 shadow-2xl"
          >
            <View className="flex-row items-center justify-between mb-1">
              <ThemedText className="font-montBlack text-base tracking-tight">
                Quiet Hours & Watchlist
              </ThemedText>
              <Pressable
                onPress={() => setAlertRulesModalVisible(false)}
                hitSlop={10}
                className="active:opacity-60"
              >
                <CloseCircle size="22" color={isDark ? '#a1a1aa' : '#71717a'} variant="Broken" />
              </Pressable>
            </View>

            <ThemedText className="font-mont text-[11px] text-zinc-400 mb-4">
              Mute alerts while you sleep and prioritize drops matching your favorite genres or titles.
            </ThemedText>

            <ScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator={false}>
              {/* QUIET HOURS SECTION */}
              <View
                style={{
                  backgroundColor: cardBgColor,
                  borderColor: adaptiveBorderColor,
                  borderWidth: 1,
                }}
                className="rounded-2xl p-3.5 mb-4"
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-1 pr-3">
                    <ThemedText className="font-montBold text-sm">
                      Quiet Hours
                    </ThemedText>
                    <ThemedText className="font-mont text-[11px] text-zinc-400 mt-0.5">
                      Shift night alerts to when you wake up
                    </ThemedText>
                  </View>
                  <Pressable
                    onPress={() =>
                      setAlertRules((prev) => ({
                        ...prev,
                        quietHours: {
                          ...prev.quietHours,
                          enabled: !prev.quietHours.enabled,
                        },
                      }))
                    }
                    hitSlop={10}
                    className="active:opacity-60"
                  >
                    {alertRules.quietHours.enabled ? (
                      <ToggleOnCircle size="40" color={accent.soft} variant="Bold" />
                    ) : (
                      <ToggleOffCircle
                        size="40"
                        color={isDark ? '#52525b' : '#a1a1aa'}
                        variant="Outline"
                      />
                    )}
                  </Pressable>
                </View>

                {alertRules.quietHours.enabled && (
                  <View className="mt-3 pt-3 border-t border-zinc-500/15">
                    <View className="flex-row gap-2.5">
                      {/* Start Hour Stepper */}
                      <View
                        style={{
                          backgroundColor: modalBgColor,
                          borderColor: adaptiveBorderColor,
                          borderWidth: 1,
                        }}
                        className="flex-1 rounded-xl p-2.5"
                      >
                        <ThemedText className="text-[10px] font-montBold uppercase tracking-wider text-zinc-400 text-center mb-1.5">
                          Starts
                        </ThemedText>
                        <View className="flex-row items-center justify-between">
                          <Pressable
                            onPress={() => handleStepQuietHour('startHour', -1)}
                            hitSlop={8}
                            style={{ backgroundColor: cardBgColor }}
                            className="w-7 h-7 rounded-lg items-center justify-center active:opacity-60"
                          >
                            <ThemedText className="font-montBlack text-sm">-</ThemedText>
                          </Pressable>
                          <ThemedText className="font-montBlack text-xs">
                            {formatHourLabel(alertRules.quietHours.startHour)}
                          </ThemedText>
                          <Pressable
                            onPress={() => handleStepQuietHour('startHour', 1)}
                            hitSlop={8}
                            style={{ backgroundColor: cardBgColor }}
                            className="w-7 h-7 rounded-lg items-center justify-center active:opacity-60"
                          >
                            <ThemedText className="font-montBlack text-sm">+</ThemedText>
                          </Pressable>
                        </View>
                      </View>

                      {/* End Hour Stepper */}
                      <View
                        style={{
                          backgroundColor: modalBgColor,
                          borderColor: adaptiveBorderColor,
                          borderWidth: 1,
                        }}
                        className="flex-1 rounded-xl p-2.5"
                      >
                        <ThemedText className="text-[10px] font-montBold uppercase tracking-wider text-zinc-400 text-center mb-1.5">
                          Ends
                        </ThemedText>
                        <View className="flex-row items-center justify-between">
                          <Pressable
                            onPress={() => handleStepQuietHour('endHour', -1)}
                            hitSlop={8}
                            style={{ backgroundColor: cardBgColor }}
                            className="w-7 h-7 rounded-lg items-center justify-center active:opacity-60"
                          >
                            <ThemedText className="font-montBlack text-sm">-</ThemedText>
                          </Pressable>
                          <ThemedText className="font-montBlack text-xs">
                            {formatHourLabel(alertRules.quietHours.endHour)}
                          </ThemedText>
                          <Pressable
                            onPress={() => handleStepQuietHour('endHour', 1)}
                            hitSlop={8}
                            style={{ backgroundColor: cardBgColor }}
                            className="w-7 h-7 rounded-lg items-center justify-center active:opacity-60"
                          >
                            <ThemedText className="font-montBlack text-sm">+</ThemedText>
                          </Pressable>
                        </View>
                      </View>
                    </View>

                    {/* Quick Presets */}
                    <View className="flex-row flex-wrap gap-1.5 mt-2.5">
                      {[
                        { label: '10 PM – 7 AM', start: 22, end: 7 },
                        { label: '11 PM – 8 AM', start: 23, end: 8 },
                        { label: '12 AM – 7 AM', start: 0, end: 7 },
                      ].map((preset) => {
                        const isMatch =
                          alertRules.quietHours.startHour === preset.start &&
                          alertRules.quietHours.endHour === preset.end;
                        return (
                          <Pressable
                            key={preset.label}
                            onPress={() =>
                              setAlertRules((prev) => ({
                                ...prev,
                                quietHours: {
                                  ...prev.quietHours,
                                  startHour: preset.start,
                                  endHour: preset.end,
                                },
                              }))
                            }
                            style={{
                              backgroundColor: isMatch ? accent.primary : modalBgColor,
                              borderColor: isMatch ? accent.primary : adaptiveBorderColor,
                              borderWidth: 1,
                            }}
                            className="px-2.5 py-1 rounded-full active:opacity-75"
                          >
                            <ThemedText
                              style={{
                                color: isMatch ? '#ffffff' : isDark ? '#d4d4d8' : '#3f3f46',
                              }}
                              className="text-[10px] font-montBold"
                            >
                              {preset.label}
                            </ThemedText>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                )}
              </View>

              {/* KEYWORD WATCHLIST SECTION */}
              <View className="flex-row items-center justify-between mb-1.5">
                <ThemedText
                  style={{ color: accent.soft }}
                  className="text-[11px] font-montBold uppercase tracking-wider"
                >
                  Keyword Watchlist
                </ThemedText>
                <ThemedText className="text-[10px] font-montBold text-zinc-400">
                  {alertRules.keywords.length}/{MAX_WATCHLIST_KEYWORDS}
                </ThemedText>
              </View>

              <ThemedText className="font-mont text-[11px] text-zinc-400 mb-2.5">
                Drops matching these words get prioritized in your daily alerts.
              </ThemedText>

              <View className="flex-row items-center gap-2 mb-3">
                <TextInput
                  value={keywordInput}
                  onChangeText={setKeywordInput}
                  onSubmitEditing={() => handleAddWatchlistKeyword()}
                  placeholder="e.g. Co-op, RPG, Souls, Warhammer"
                  placeholderTextColor={isDark ? '#71717a' : '#a1a1aa'}
                  returnKeyType="done"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={{
                    backgroundColor: cardBgColor,
                    borderColor: adaptiveBorderColor,
                    color: isDark ? '#ffffff' : '#18181b',
                  }}
                  className="flex-1 rounded-xl px-3.5 py-2.5 border font-mont text-xs"
                />
                <Pressable
                  onPress={() => handleAddWatchlistKeyword()}
                  style={{ backgroundColor: accent.primary }}
                  className="px-4 py-2.5 rounded-xl active:opacity-80"
                >
                  <ThemedText style={{ color: '#ffffff' }} className="font-montBlack text-xs">
                    Add
                  </ThemedText>
                </Pressable>
              </View>

              {alertRules.keywords.length > 0 ? (
                <View className="flex-row flex-wrap gap-1.5 mb-4">
                  {alertRules.keywords.map((kw) => (
                    <View
                      key={kw}
                      style={{
                        backgroundColor: accent.tintBg,
                        borderColor: accent.primary,
                        borderWidth: 1,
                      }}
                      className="flex-row items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-full"
                    >
                      <ThemedText
                        style={{ color: isDark ? accent.iconDark : accent.iconLight }}
                        className="text-xs font-montBold"
                      >
                        {kw}
                      </ThemedText>
                      <Pressable
                        onPress={() => handleRemoveWatchlistKeyword(kw)}
                        hitSlop={8}
                        className="active:opacity-60"
                      >
                        <CloseCircle
                          size="14"
                          color={isDark ? accent.iconDark : accent.iconLight}
                          variant="Bold"
                        />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : (
                <View className="mb-4">
                  <ThemedText className="text-[10px] font-montBold text-zinc-400 mb-2">
                    Quick add:
                  </ThemedText>
                  <View className="flex-row flex-wrap gap-1.5">
                    {['Co-op', 'RPG', 'Indie', 'Horror', 'Strategy'].map((suggestion) => (
                      <Pressable
                        key={suggestion}
                        onPress={() => handleAddWatchlistKeyword(suggestion)}
                        style={{
                          backgroundColor: cardBgColor,
                          borderColor: adaptiveBorderColor,
                          borderWidth: 1,
                        }}
                        className="px-3 py-1.5 rounded-full active:opacity-70"
                      >
                        <ThemedText className="text-[11px] font-montBold opacity-80">
                          + {suggestion}
                        </ThemedText>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}
            </ScrollView>

            <Button
              type="primary"
              text="Save & Reschedule Alerts"
              onPress={handleSaveAlertRules}
              className="w-full mt-2"
            />
          </View>
        </View>
      </Modal>

      {/* --- LANGUAGE MODAL SELECTION LAYER --- */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={languageModalVisible}
        onRequestClose={() => setLanguageModalVisible(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/60 px-6">
          <View
            style={{
              backgroundColor: modalBgColor,
              borderColor: adaptiveBorderColor,
              borderWidth: 1,
            }}
            className="w-full rounded-3xl p-6 shadow-2xl max-w-sm"
          >
            <Pressable
              onPress={() => setLanguageModalVisible(false)}
              className="absolute top-4 right-4 active:opacity-60 z-10"
            >
              <CloseCircle size="22" color={isDark ? '#a1a1aa' : '#71717a'} variant="Broken" />
            </Pressable>

            <ThemedText className="font-montBlack text-lg text-center mt-2 mb-5 tracking-tight">
              {t('modals.languageTitle', 'Select Language')}
            </ThemedText>

            <View className="gap-3 w-full mb-2">
              {(
                [
                  ['en', 'English'],
                  ['es', 'Español'],
                  ['jp', '日本語'],
                  ['sw', 'Kiswahili'],
                  ['pt', 'Português'],
                  ['hi', 'हिन्दी'],
                  ['zh', '中文'],
                  ['fr', 'Français'],
                  ['de', 'Deutsch'],
                ] as const
              ).map(([code, label]) => (
                <Pressable
                  key={code}
                  onPress={() => handleSelectLanguage(code)}
                  style={{ backgroundColor: cardBgColor }}
                  className="flex-row items-center justify-between p-4 rounded-xl active:opacity-70"
                >
                  <ThemedText className="font-montBold text-sm">{label}</ThemedText>
                  {currentLanguageCode.startsWith(code) && (
                    <TickCircle size="20" color={accent.soft} variant="Bold" />
                  )}
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}