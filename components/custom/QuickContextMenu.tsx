import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Pressable,
  Image,
  Share,
  Platform,
  Text,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import ShareCardModal from '@/components/custom/ShareCardModal';
import Heart from 'iconsax-react-nativejs/dist/cjs/Heart';
import ExportSquare from 'iconsax-react-nativejs/dist/cjs/ExportSquare';
import Copy from 'iconsax-react-nativejs/dist/cjs/Copy';
import ShareIcon from 'iconsax-react-nativejs/dist/cjs/Share';
import TickCircle from 'iconsax-react-nativejs/dist/cjs/TickCircle';
import CloseCircle from 'iconsax-react-nativejs/dist/cjs/CloseCircle';

import { ThemedText } from '@/components/ThemedText';
import { useCustomTheme } from '@/context/ThemeContext';
import { openDealLink } from '@/lib/openDealLink';

export interface QuickContextMenuProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  imageUri?: string;
  url?: string;
  isSaved: boolean;
  shareMessage: string;
  onToggleSave: () => void;
  onOpenLink?: () => void;
}

export default function QuickContextMenu({
  visible,
  onClose,
  title,
  subtitle,
  imageUri,
  url,
  isSaved,
  shareMessage,
  onToggleSave,
  onOpenLink,
}: QuickContextMenuProps) {
  const { themeMode, amoledEnabled, accent } = useCustomTheme();
  const isDark = themeMode === 'dark';

  const [copiedMode, setCopiedMode] = useState<'link' | 'md' | null>(null);
  const [shareCardVisible, setShareCardVisible] = useState(false);

  useEffect(() => {
    if (!visible) setCopiedMode(null);
  }, [visible]);

  const sheetBg = isDark ? (amoledEnabled ? '#0e0e11' : '#1e1e24') : '#ffffff';
  const rowBg = isDark ? (amoledEnabled ? '#17171c' : '#2c2c35') : '#f4f4f5';
  const borderCol = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.07)';
  const iconColor = isDark ? accent.iconDark : accent.iconLight;

  const fireLightHaptic = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // no-op on unsupported devices
    }
  };

  const handleSave = () => {
    fireLightHaptic();
    onToggleSave();
    onClose();
  };

  const handleOpen = async () => {
    fireLightHaptic();
    onClose();
    if (onOpenLink) {
      onOpenLink();
    } else if (url) {
      await openDealLink(url, isDark);
    }
  };

  const handleCopy = async (mode: 'link' | 'md') => {
    if (!url) return;
    fireLightHaptic();
    const safeTitle = title.replace(/[\[\]]/g, '');
    const payload = mode === 'md' ? `[${safeTitle}](${url})` : url;

    // Web supports native clipboard without any native module
    if (
      Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      navigator.clipboard?.writeText
    ) {
      try {
        await navigator.clipboard.writeText(payload);
        setCopiedMode(mode);
        setTimeout(() => onClose(), 550);
        return;
      } catch {
        // fall through to Share sheet
      }
    }

    // Native mobile: hand clean link / markdown straight to the OS Copy/Share sheet
    onClose();
    try {
      await Share.share({
        message: payload,
        title: mode === 'md' ? `${title} (Markdown)` : title,
      });
    } catch (error) {
      console.error('Error sharing link from context menu:', error);
    }
  };

  const handleShare = async () => {
    fireLightHaptic();
    onClose();
    try {
      await Share.share({
        message: shareMessage,
        title,
      });
    } catch (error) {
      console.error('Error sharing from context menu:', error);
    }
  };

  return (
    <>
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={onClose}
      >
        <View className="flex-1 justify-end bg-black/60">
          <Pressable
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
            onPress={onClose}
          />

          <View
            style={{
              backgroundColor: sheetBg,
              borderColor: borderCol,
              borderTopWidth: 1,
              borderLeftWidth: 1,
              borderRightWidth: 1,
              paddingBottom: Platform.OS === 'ios' ? 34 : 20,
            }}
            className="w-full rounded-t-3xl px-5 pt-3 shadow-2xl"
          >
            {/* Grab Handle */}
            <View className="items-center mb-4">
              <View
                style={{
                  backgroundColor: isDark
                    ? 'rgba(255,255,255,0.22)'
                    : 'rgba(0,0,0,0.16)',
                }}
                className="w-10 h-1 rounded-full"
              />
            </View>

            {/* Compact Card Header Preview */}
            <View className="flex-row items-center gap-3 mb-4">
              {imageUri ? (
                <Image
                  source={{ uri: imageUri }}
                  className="w-12 h-12 rounded-xl bg-zinc-800 shrink-0"
                  resizeMode="cover"
                />
              ) : null}
              <View className="flex-1 pr-2">
                <ThemedText numberOfLines={1} className="font-montBlack text-sm tracking-tight">
                  {title}
                </ThemedText>
                {subtitle ? (
                  <ThemedText
                    numberOfLines={1}
                    className="font-mont text-[11px] text-zinc-400 mt-0.5"
                  >
                    {subtitle}
                  </ThemedText>
                ) : null}
              </View>
              <Pressable onPress={onClose} hitSlop={10} className="active:opacity-60">
                <CloseCircle size="22" color={isDark ? '#a1a1aa' : '#71717a'} variant="Broken" />
              </Pressable>
            </View>

            {/* Actions List */}
            <View className="gap-2">
              {/* Save / Remove */}
              <Pressable
                onPress={handleSave}
                style={{ backgroundColor: rowBg, borderColor: borderCol, borderWidth: 1 }}
                className="flex-row items-center justify-between px-4 py-3.5 rounded-2xl active:opacity-75"
              >
                <View className="flex-row items-center gap-3">
                  <Heart
                    size="19"
                    color={isSaved ? '#22c55e' : iconColor}
                    variant={isSaved ? 'Bold' : 'Outline'}
                  />
                  <ThemedText className="font-montBold text-sm">
                    {isSaved ? 'Remove from Library' : 'Save to Library'}
                  </ThemedText>
                </View>
              </Pressable>

              {/* Open Link */}
              {Boolean(url) && (
                <Pressable
                  onPress={handleOpen}
                  style={{ backgroundColor: rowBg, borderColor: borderCol, borderWidth: 1 }}
                  className="flex-row items-center justify-between px-4 py-3.5 rounded-2xl active:opacity-75"
                >
                  <View className="flex-row items-center gap-3">
                    <ExportSquare size="19" color={iconColor} variant="Outline" />
                    <ThemedText className="font-montBold text-sm">
                      Open Offer Link
                    </ThemedText>
                  </View>
                </Pressable>
              )}

              {/* Raw Link & Markdown (side-by-side pills) */}
              {Boolean(url) && (
                <View className="flex-row gap-2">
                  <Pressable
                    onPress={() => handleCopy('link')}
                    style={{
                      backgroundColor: copiedMode === 'link' ? accent.tintBg : rowBg,
                      borderColor: copiedMode === 'link' ? accent.primary : borderCol,
                      borderWidth: 1,
                    }}
                    className="flex-1 flex-row items-center justify-center gap-2 py-3.5 rounded-2xl active:opacity-75"
                  >
                    {copiedMode === 'link' ? (
                      <TickCircle size="17" color={accent.soft} variant="Bold" />
                    ) : (
                      <Copy size="17" color={iconColor} variant="Outline" />
                    )}
                    <ThemedText className="font-montBold text-xs">
                      {copiedMode === 'link' ? 'Copied!' : 'Copy Link'}
                    </ThemedText>
                  </Pressable>

                  <Pressable
                    onPress={() => handleCopy('md')}
                    style={{
                      backgroundColor: copiedMode === 'md' ? accent.tintBg : rowBg,
                      borderColor: copiedMode === 'md' ? accent.primary : borderCol,
                      borderWidth: 1,
                    }}
                    className="flex-1 flex-row items-center justify-center gap-2 py-3.5 rounded-2xl active:opacity-75"
                  >
                    {copiedMode === 'md' ? (
                      <TickCircle size="17" color={accent.soft} variant="Bold" />
                    ) : (
                      <Copy size="17" color={iconColor} variant="Outline" />
                    )}
                    <ThemedText className="font-montBold text-xs">
                      {copiedMode === 'md' ? 'Copied!' : 'Copy Markdown'}
                    </ThemedText>
                  </Pressable>
                </View>
              )}

              {/* Share as Visual Deal Card */}
              <Pressable
                onPress={() => {
                  fireLightHaptic();
                  onClose();
                  setTimeout(() => setShareCardVisible(true), 180);
                }}
                style={{ backgroundColor: rowBg, borderColor: borderCol, borderWidth: 1 }}
                className="flex-row items-center justify-between px-4 py-3.5 rounded-2xl active:opacity-75"
              >
                <View className="flex-row items-center gap-3">
                  <ShareIcon size="19" color={iconColor} variant="Bold" />
                  <ThemedText className="font-montBold text-sm">
                    Share as Deal Card Image
                  </ThemedText>
                </View>
              </Pressable>

              {/* Share Full Deal Message */}
              <Pressable
                onPress={handleShare}
                style={{ backgroundColor: accent.primary }}
                className="flex-row items-center justify-center gap-2 py-3.5 rounded-2xl mt-1 active:opacity-85"
              >
                <ShareIcon size="18" color="#ffffff" variant="Broken" />
                <Text className="font-montBlack text-xs text-white uppercase tracking-wider">
                  Share Deal
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <ShareCardModal
        visible={shareCardVisible}
        onClose={() => setShareCardVisible(false)}
        title={title}
        subtitle={subtitle}
        imageUri={imageUri}
        shareMessage={shareMessage}
      />
    </>
  );
}