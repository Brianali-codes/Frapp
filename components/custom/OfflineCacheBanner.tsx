import React from 'react';
import { View, Pressable, Text } from 'react-native';
import Refresh2 from 'iconsax-react-nativejs/dist/cjs/Refresh2';
import WifiSquare from 'iconsax-react-nativejs/dist/cjs/WifiSquare';
import { ThemedText } from '@/components/ThemedText';
import { formatCacheAge } from '@/lib/feedCache';

interface OfflineCacheBannerProps {
  updatedAt: number | null;
  onRetry: () => void;
  isDark: boolean;
}

export default function OfflineCacheBanner({
  updatedAt,
  onRetry,
  isDark,
}: OfflineCacheBannerProps) {
  return (
    <View
      style={{
        backgroundColor: isDark ? 'rgba(245, 158, 11, 0.12)' : 'rgba(245, 158, 11, 0.10)',
        borderColor: 'rgba(245, 158, 11, 0.30)',
        borderWidth: 1,
      }}
      className="flex-row items-center justify-between rounded-2xl px-3.5 py-2.5 mb-4"
    >
      <View className="flex-row items-center gap-2 flex-1 pr-2">
        <WifiSquare size="16" color="#f59e0b" variant="Bold" />
        <ThemedText className="text-[11px] font-montBold text-amber-500 flex-shrink" numberOfLines={1}>
          Offline • Cached ({formatCacheAge(updatedAt)})
        </ThemedText>
      </View>

      <Pressable
        onPress={onRetry}
        className="bg-amber-500/20 border border-amber-500/40 px-2.5 py-1 rounded-full flex-row items-center gap-1 active:opacity-70"
      >
        <Refresh2 size="11" color="#f59e0b" variant="Bold" />
        <Text className="text-[10px] font-montBlack text-amber-500 uppercase">
          Retry
        </Text>
      </Pressable>
    </View>
  );
}