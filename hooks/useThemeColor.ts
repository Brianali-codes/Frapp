import { Colors } from '@/constants/Colors';
import { useCustomTheme } from '@/context/ThemeContext';

export function useThemeColor(
  props: { light?: string; dark?: string },
  colorName: keyof typeof Colors.light & keyof typeof Colors.dark
) {
  const { themeMode, amoledEnabled } = useCustomTheme();

  if (themeMode === 'dark' && amoledEnabled && colorName === 'background') {
    return '#000000';
  }

  const colorFromProps = props[themeMode];

  if (colorFromProps) {
    return colorFromProps;
  } else {
    return Colors[themeMode][colorName];
  }
}