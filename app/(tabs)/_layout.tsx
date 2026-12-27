import { Tabs } from 'expo-router';
import React, { useCallback } from 'react';
import { Platform, View, useWindowDimensions, Pressable } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useCustomTheme } from '@/context/ThemeContext';
import { ThemedText } from '@/components/ThemedText';
import { ChatAssistantModal } from '@/components/ChatAssistantModal';
import DollarCircle from 'iconsax-react-nativejs/dist/cjs/DollarCircle';
import Gift from 'iconsax-react-nativejs/dist/cjs/Gift';
import HeartCircle from 'iconsax-react-nativejs/dist/cjs/HeartCircle';
import Setting from 'iconsax-react-nativejs/dist/cjs/Setting';

const TABS = [
  { name: 'index', title: 'Get', icon: Gift },
  { name: 'deals', title: 'Deals', icon: DollarCircle },
  { name: 'saved', title: 'Saved', icon: HeartCircle },
  { name: 'settings', title: 'Set', icon: Setting },
] as const;

const TAB_BAR_WIDTH = 280;

const FloatingTabBar = React.memo(function FloatingTabBar({
  state,
  navigation,
}: BottomTabBarProps) {
  const { themeMode, amoledEnabled, accent } = useCustomTheme();
  const { width: screenWidth } = useWindowDimensions();

  const isDark = themeMode === 'dark';
  const activeRouteName = state.routes[state.index]?.name;

  const glassBgColor = isDark
    ? amoledEnabled
      ? 'rgba(17, 17, 20, 0.96)'
      : 'rgba(44, 44, 53, 0.95)'
    : 'rgba(241, 242, 246, 0.95)';
  const glassBorderColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';
  const activeCapsuleColor = accent.primary;
  const inactiveTintColor = isDark ? '#a1a1aa' : '#71717a';

  return (
    <View
      style={[
        {
          position: 'absolute',
          bottom: Platform.OS === 'ios' ? 30 : 20,
          width: TAB_BAR_WIDTH,
          left: (screenWidth - TAB_BAR_WIDTH) / 2,
          height: 56,
          borderRadius: 9999,
          backgroundColor: glassBgColor,
          borderWidth: 1.5,
          borderColor: glassBorderColor,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-around',
          overflow: 'hidden',
        },
        Platform.select({
          ios: {
            backdropFilter: 'blur(20px)',
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: isDark ? 0.4 : 0.15,
            shadowRadius: 20,
          },
          android: {
            elevation: 8,
          },
        }),
      ]}
    >
      {TABS.map((tab) => {
        const focused = activeRouteName === tab.name;
        const color = focused ? '#ffffff' : inactiveTintColor;

        return (
          <Pressable
            key={tab.name}
            onPress={() => {
              if (!focused) {
                navigation.navigate(tab.name);
              }
            }}
            hitSlop={6}
            style={{
              paddingHorizontal: focused ? 14 : 0,
              paddingVertical: 8,
              borderRadius: 100,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 3,
              backgroundColor: focused ? activeCapsuleColor : 'transparent',
              minWidth: focused ? 75 : 40,
            }}
            className="active:opacity-80"
          >
            <tab.icon variant={focused ? 'Bold' : 'Broken'} color={color} size={22} />
            {focused && (
              <ThemedText
                style={{ color: '#ffffff' }}
                className="font-montBlack text-xs tracking-tight"
                numberOfLines={1}
              >
                {tab.title}
              </ThemedText>
            )}
          </Pressable>
        );
      })}
    </View>
  );
});

export default function TabLayout() {
  const renderTabBar = useCallback((props: BottomTabBarProps) => {
    return <FloatingTabBar {...props} />;
  }, []);

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        tabBar={renderTabBar}
        screenOptions={{
          headerShown: false,
          lazy: true,
          freezeOnBlur: true,
        }}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="deals" />
        <Tabs.Screen name="report" />
        <Tabs.Screen name="saved" options={{ href: null }} />
        <Tabs.Screen name="settings" options={{ href: null }} />
      </Tabs>

      <ChatAssistantModal />
    </View>
  );
}