import React from 'react';
import { ScrollView, View, Pressable, Text } from 'react-native';
import TimerStart from 'iconsax-react-nativejs/dist/cjs/TimerStart';
import CloseCircle from 'iconsax-react-nativejs/dist/cjs/CloseCircle';
import { ThemedText } from '@/components/ThemedText';

interface RecentSearchChipsProps {
  items: string[];
  isDark: boolean;
  onSelect: (query: string) => void;
  onRemove: (query: string) => void;
  onClearAll: () => void;
}

export default function RecentSearchChips({
  items,
  isDark,
  onSelect,
  onRemove,
  onClearAll,
}: RecentSearchChipsProps) {
  if (!items.length) return null;

  const chipBg = isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.05)';
  const chipBorder = isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)';
  const iconColor = isDark ? '#a1a1aa' : '#71717a';

  return (
    <View className="mt-2.5">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ alignItems: 'center', gap: 6, paddingRight: 8 }}
      >
        <View className="flex-row items-center gap-1 mr-0.5">
          <TimerStart size="13" color={iconColor} variant="Broken" />
          <ThemedText className="text-[10px] font-montBold uppercase tracking-wider opacity-55">
            Recent
          </ThemedText>
        </View>

        {items.map((term) => (
          <View
            key={term}
            style={{ backgroundColor: chipBg, borderColor: chipBorder, borderWidth: 1 }}
            className="flex-row items-center rounded-full pl-3 pr-1.5 py-1.5 gap-1.5"
          >
            <Pressable
              onPress={() => onSelect(term)}
              hitSlop={6}
              className="active:opacity-60"
            >
              <ThemedText className="text-[11px] font-montBold" numberOfLines={1}>
                {term}
              </ThemedText>
            </Pressable>

            <Pressable
              onPress={() => onRemove(term)}
              hitSlop={8}
              className="active:opacity-60"
            >
              <CloseCircle size="14" color={iconColor} variant="Bold" />
            </Pressable>
          </View>
        ))}

        {items.length > 1 && (
          <Pressable onPress={onClearAll} hitSlop={8} className="px-2 py-1 active:opacity-60">
            <Text className="text-[10px] font-montBold text-purple-500">Clear</Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}