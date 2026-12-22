import { useMemo } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getThemeColors, Radius, Spacing } from '../constants/theme';

export type BottomNavTab = 'home' | 'review' | 'capsule';

interface BottomNavProps {
  activeTab: BottomNavTab;
}

interface TabItem {
  key: BottomNavTab;
  label: string;
  href: '/' | '/review' | '/capsule';
}

const TAB_ITEMS: readonly TabItem[] = [
  { key: 'home', label: 'Home', href: '/' },
  { key: 'review', label: 'Evaluasi', href: '/review' },
  { key: 'capsule', label: 'Kapsul', href: '/capsule' },
];

export function BottomNav({ activeTab }: BottomNavProps) {
  const colorScheme = useColorScheme();
  const colors = useMemo(() => getThemeColors(colorScheme), [colorScheme]);
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 10);

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingBottom: bottomPadding,
        },
      ]}
    >
      {TAB_ITEMS.map((item) => {
        const isActive = activeTab === item.key;

        return (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            onPress={() => {
              if (!isActive) {
                router.replace(item.href);
              }
            }}
            style={({ pressed }) => [
              styles.tabButton,
              { opacity: pressed ? 0.72 : 1 },
            ]}
          >
            <View
              style={[
                styles.indicator,
                {
                  backgroundColor: isActive ? colors.accent : 'transparent',
                },
              ]}
            />
            <Text
              style={[
                styles.tabLabel,
                {
                  color: isActive ? colors.text : colors.textMuted,
                  fontWeight: isActive ? '700' : '500',
                },
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  indicator: {
    width: 22,
    height: 3,
    borderRadius: Radius.pill,
  },
  tabLabel: {
    fontSize: 12,
    letterSpacing: 0.1,
  },
});