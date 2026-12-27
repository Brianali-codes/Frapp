import { cn } from '@/lib/utils';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  PressableProps,
  StyleProp,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { ThemedText } from '../ThemedText';
import { useCustomTheme } from '@/context/ThemeContext';

export type ButtonVariant = 'primary' | 'destructive' | 'outline' | 'muted' | 'dark';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends Omit<PressableProps, 'style'> {
  text?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  loading?: boolean;
  type?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  haptic?: boolean;
  className?: string;
}

const SIZE_CONFIG: Record<ButtonSize, { height: number; paddingHorizontal: number; fontSize: number }> = {
  sm: { height: 40, paddingHorizontal: 16, fontSize: 12 },
  md: { height: 48, paddingHorizontal: 22, fontSize: 13 },
  lg: { height: 54, paddingHorizontal: 26, fontSize: 14 },
};

export default function Button(props: ButtonProps) {
  const {
    loading = false,
    disabled = false,
    type = 'primary',
    size = 'md',
    text = '',
    leftIcon,
    rightIcon,
    haptic = true,
    children,
    style,
    textStyle,
    className,
    onPress = () => {},
    onPressIn,
    onPressOut,
    ...rest
  } = props;

  const { themeMode, amoledEnabled, accent } = useCustomTheme();
  const isDark = themeMode === 'dark';
  const isDisabled = loading || disabled;

  const [isPressed, setIsPressed] = useState(false);
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const sizeMetrics = SIZE_CONFIG[size];

  // Explicit, high-contrast palettes that never blend into cards or modals
  const getVariantTheme = () => {
    switch (type) {
      case 'primary':
        return {
          bg: accent.primary,
          pressedBg: accent.soft,
          borderColor: 'rgba(255, 255, 255, 0.22)',
          borderWidth: 1,
          textColor: '#ffffff',
          shadowColor: accent.primary,
          elevated: true,
        };

      case 'destructive':
        return {
          bg: isDark ? '#dc2626' : '#ef4444',
          pressedBg: isDark ? '#b91c1c' : '#dc2626',
          borderColor: 'rgba(255, 255, 255, 0.18)',
          borderWidth: 1,
          textColor: '#ffffff',
          shadowColor: '#ef4444',
          elevated: true,
        };

      case 'dark':
        return {
          bg: isDark ? (amoledEnabled ? '#1f1f26' : '#343440') : '#e4e4ea',
          pressedBg: isDark ? (amoledEnabled ? '#282832' : '#3e3e4d') : '#d4d4dc',
          borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.09)',
          borderWidth: 1,
          textColor: isDark ? '#f4f4f5' : '#18181b',
          shadowColor: '#000000',
          elevated: false,
        };

      case 'muted':
        return {
          bg: accent.tintBg,
          pressedBg: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)',
          borderColor: isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(0, 0, 0, 0.07)',
          borderWidth: 1,
          textColor: isDark ? accent.iconDark : accent.iconLight,
          shadowColor: '#000000',
          elevated: false,
        };

      case 'outline':
      default:
        return {
          bg: 'transparent',
          pressedBg: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.05)',
          borderColor: isDark ? 'rgba(255, 255, 255, 0.30)' : 'rgba(24, 24, 27, 0.25)',
          borderWidth: 1.5,
          textColor: isDark ? '#f4f4f5' : '#18181b',
          shadowColor: 'transparent',
          elevated: false,
        };
    }
  };

  const variant = getVariantTheme();

  const handlePressIn = (e: any) => {
    setIsPressed(true);
    Animated.spring(scaleAnim, {
      toValue: 0.96,
      useNativeDriver: true,
      speed: 50,
      bounciness: 4,
    }).start();
    onPressIn?.(e);
  };

  const handlePressOut = (e: any) => {
    setIsPressed(false);
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 28,
      bounciness: 7,
    }).start();
    onPressOut?.(e);
  };

  const handlePress = (e: any) => {
    if (haptic) {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {
        // No-op on web/unsupported devices
      }
    }
    onPress?.(e);
  };

  const shadowStyle =
    !isDisabled && variant.elevated
      ? Platform.select({
          ios: {
            shadowColor: variant.shadowColor,
            shadowOffset: { width: 0, height: isPressed ? 2 : 6 },
            shadowOpacity: isDark ? 0.35 : 0.24,
            shadowRadius: isPressed ? 4 : 10,
          },
          android: {
            elevation: isPressed ? 1 : 4,
          },
        })
      : undefined;

  return (
    <Animated.View
      className={cn(className)}
      style={[
        { transform: [{ scale: scaleAnim }] },
        style,
      ]}
    >
      <Pressable
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={isDisabled}
        style={[
          {
            height: sizeMetrics.height,
            paddingHorizontal: sizeMetrics.paddingHorizontal,
            borderRadius: 9999,
            backgroundColor: isPressed ? variant.pressedBg : variant.bg,
            borderColor: variant.borderColor,
            borderWidth: variant.borderWidth,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            opacity: isDisabled ? 0.5 : 1,
          },
          shadowStyle,
        ]}
        {...rest}
      >
        {loading ? (
          <ActivityIndicator size="small" color={variant.textColor} />
        ) : text ? (
          <>
            {leftIcon ? <View>{leftIcon}</View> : null}
            <ThemedText
              numberOfLines={1}
              className="font-montBlack tracking-tight"
              style={[
                {
                  color: variant.textColor,
                  fontSize: sizeMetrics.fontSize,
                },
                textStyle,
              ]}
            >
              {text}
            </ThemedText>
            {rightIcon ? <View>{rightIcon}</View> : null}
          </>
        ) : (
          children
        )}
      </Pressable>
    </Animated.View>
  );
}