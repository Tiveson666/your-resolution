import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo } from 'react';
import { StatusBar, useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getThemeColors } from '../constants/theme';
import { getDatabase } from '../db/database';

SplashScreen.setOptions({
  duration: 250,
  fade: true,
});

void SplashScreen.preventAutoHideAsync().catch(() => {
  // Ignore if splash screen was already hidden or unsupported on web
});

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const colors = useMemo(() => getThemeColors(colorScheme), [colorScheme]);
  const isDark = colorScheme === 'dark';

  useEffect(() => {
    let active = true;

    const timer = setTimeout(() => {
      if (active) {
        void SplashScreen.hideAsync().catch(() => {});
      }
    }, 2500);

    void getDatabase()
      .catch((error) => {
        if (__DEV__) {
          console.warn('Database warm-up failed:', error);
        }
      })
      .finally(() => {
        clearTimeout(timer);
        if (active) {
          void SplashScreen.hideAsync().catch(() => {});
        }
      });

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="index" options={{ animation: 'none' }} />
        <Stack.Screen name="review" options={{ animation: 'none' }} />
        <Stack.Screen name="capsule" options={{ animation: 'none' }} />
        <Stack.Screen
          name="resolution/[id]"
          options={{ animation: 'slide_from_right' }}
        />
      </Stack>
    </SafeAreaProvider>
  );
}
