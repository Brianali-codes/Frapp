import React, { useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  Image,
  Pressable,
  ActivityIndicator,
  Platform,
  Share,
} from 'react-native';
import CloseCircle from 'iconsax-react-nativejs/dist/cjs/CloseCircle';
import ShareIcon from 'iconsax-react-nativejs/dist/cjs/Share';
import Gift from 'iconsax-react-nativejs/dist/cjs/Gift';
import { ThemedText } from '@/components/ThemedText';
import { useCustomTheme } from '@/context/ThemeContext';

export interface ShareCardModalProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  imageUri?: string;
  shareMessage: string;
}

export default function ShareCardModal({
  visible,
  onClose,
  title,
  subtitle,
  imageUri,
  shareMessage,
}: ShareCardModalProps) {
  const { themeMode, amoledEnabled, accent } = useCustomTheme();
  const isDark = themeMode === 'dark';

  const cardRef = useRef<View>(null);
  const [capturing, setCapturing] = useState(false);

  const modalBg = isDark ? (amoledEnabled ? '#0e0e11' : '#1e1e24') : '#ffffff';
  const borderCol = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';

  // Split "Platform • Price" subtitle into two clean badges when available
  const parts = (subtitle || '').split('•').map((s) => s.trim()).filter(Boolean);
  const platformLabel = parts[0] || 'FRAPP DEAL';
  const priceLabel = parts[1] || 'HOT OFFER';
  const isFree = priceLabel.toUpperCase().includes('FREE');

  const handleShareImage = async () => {
    setCapturing(true);
    try {
      if (Platform.OS === 'web') {
        await Share.share({ message: shareMessage, title });
        onClose();
        return;
      }

      const { captureRef } = require('react-native-view-shot');
      const Sharing = require('expo-sharing');

      const uri: string = await captureRef(cardRef, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
      });

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: `Share ${title}`,
        });
      } else {
        await Share.share({ message: shareMessage, title });
      }
      onClose();
    } catch (error) {
      console.error('Failed to capture/share visual deal card:', error);
      try {
        await Share.share({ message: shareMessage, title });
      } catch {
        // User cancelled
      }
    } finally {
      setCapturing(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/75 items-center justify-center px-5">
        <Pressable
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
          onPress={onClose}
        />

        <View
          style={{
            backgroundColor: modalBg,
            borderColor: borderCol,
            borderWidth: 1,
          }}
          className="w-full max-w-sm rounded-3xl p-4 shadow-2xl"
        >
          {/* Header */}
          <View className="flex-row items-center justify-between mb-3 px-1">
            <ThemedText className="font-montBlack text-sm tracking-tight">
              Share Deal Card
            </ThemedText>
            <Pressable onPress={onClose} hitSlop={10} className="active:opacity-60">
              <CloseCircle size="22" color={isDark ? '#a1a1aa' : '#71717a'} variant="Broken" />
            </Pressable>
          </View>

          {/* CAPTURED GRAPHIC CARD */}
          <View
            ref={cardRef}
            collapsable={false}
            style={{
              backgroundColor: '#121218',
              borderColor: accent.primary,
              borderWidth: 1.5,
            }}
            className="w-full rounded-2xl overflow-hidden mb-4"
          >
            {/* Cover Banner */}
            <View className="w-full h-44 bg-zinc-900 relative">
              {imageUri ? (
                <Image
                  source={{ uri: imageUri }}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="cover"
                />
              ) : (
                <View className="w-full h-full items-center justify-center bg-zinc-900">
                  <Gift size="40" color={accent.primary} variant="Bold" />
                </View>
              )}
              <View className="absolute inset-0 bg-black/25" />

              {/* Platform Pill */}
              <View className="absolute top-3 left-3 bg-black/80 px-2.5 py-1 rounded-lg border border-white/15">
                <Text className="text-[10px] font-montBlack text-white uppercase tracking-wider">
                  {platformLabel}
                </Text>
              </View>

              {/* Price / FREE Pill */}
              <View
                style={{ backgroundColor: isFree ? '#10b981' : accent.primary }}
                className="absolute bottom-3 right-3 px-3 py-1 rounded-lg shadow-sm"
              >
                <Text className="text-xs font-montBlack text-white uppercase tracking-wider">
                  {priceLabel}
                </Text>
              </View>
            </View>

            {/* Card Body & Branding Footer */}
            <View className="p-4">
              <Text
                numberOfLines={2}
                className="text-white font-montBlack text-base leading-snug mb-3"
              >
                {title}
              </Text>

              <View
                style={{ borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.08)' }}
                className="flex-row items-center justify-between pt-3"
              >
                <View className="flex-row items-center gap-2">
                  <Image
                    source={require('@/assets/images/FRAPP_ICON1.png')}
                    style={{ width: 22, height: 22, borderRadius: 6 }}
                    resizeMode="cover"
                  />
                  <View>
                    <Text className="text-white font-montBlack text-[11px] tracking-tight">
                      FRAPP
                    </Text>
                    <Text className="text-zinc-400 font-mont text-[9px]">
                      Freebie Radar App
                    </Text>
                  </View>
                </View>

                <View
                  style={{ backgroundColor: accent.tintBg }}
                  className="px-2.5 py-1 rounded-full"
                >
                  <Text
                    style={{ color: accent.iconDark }}
                    className="text-[9px] font-montBold"
                  >
                    frappgiveaways.vercel.app
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Action Button */}
          <Pressable
            onPress={handleShareImage}
            disabled={capturing}
            style={{ backgroundColor: accent.primary }}
            className="w-full py-3.5 rounded-2xl flex-row items-center justify-center gap-2 active:opacity-85"
          >
            {capturing ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <ShareIcon size="18" color="#ffffff" variant="Broken" />
                <Text className="font-montBlack text-xs text-white uppercase tracking-wider">
                  Share Card Image
                </Text>
              </>
            )}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}