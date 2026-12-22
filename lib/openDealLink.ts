import { Linking } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const EXTERNAL_BROWSER_KEY = '@frapp_open_external_browser';

export async function getOpenExternalPref(): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(EXTERNAL_BROWSER_KEY);
    return val === 'true';
  } catch {
    return false;
  }
}

export async function setOpenExternalPref(enabled: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(EXTERNAL_BROWSER_KEY, enabled ? 'true' : 'false');
  } catch (error) {
    console.error('Failed to save browser preference:', error);
  }
}

export async function openDealLink(url?: string, isDark = true): Promise<void> {
  if (!url) return;

  try {
    const useExternal = await getOpenExternalPref();

    if (useExternal) {
      await Linking.openURL(url);
      return;
    }

    await WebBrowser.openBrowserAsync(url, {
      toolbarColor: isDark ? '#2c2c35' : '#f1f2f6',
      controlsColor: '#9333ea',
      secondaryToolbarColor: isDark ? '#1c1c1e' : '#ffffff',
      enableBarCollapsing: true,
      showTitle: true,
    });
  } catch (error) {
    console.error('Failed to open deal link, falling back to system browser:', error);
    Linking.openURL(url);
  }
}