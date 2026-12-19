import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AuthProvider, useAuth } from '@/contexts/auth-context';
import { ShopProvider } from '@/contexts/shop-context';
import { ToastProvider } from '@/contexts/toast-context';
import { useTheme } from '@/hooks/use-theme';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { isHydrating, isAuthenticated, isStaffOrAdmin } = useAuth();
  const { colors, isDark } = useTheme();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (!isHydrating) {
      void SplashScreen.hideAsync();
    }
  }, [isHydrating]);

  useEffect(() => {
    if (isHydrating) return;

    const rootSegment = segments[0];
    const inAuthGroup = rootSegment === '(auth)';
    const inAdminGroup = rootSegment === 'admin';
    const inShopGroup = rootSegment === '(shop)';

    if (!isAuthenticated) {
      if (inAdminGroup) {
        router.replace('/(auth)/admin-login');
      } else if (!inAuthGroup && !inShopGroup) {
        router.replace('/(shop)');
      }
      return;
    }

    if (inAuthGroup) {
      router.replace(isStaffOrAdmin ? '/admin' : '/(shop)');
      return;
    }

    if (inAdminGroup && !isStaffOrAdmin) {
      router.replace('/(shop)');
      return;
    }

    if (!inAdminGroup && !inShopGroup) {
      router.replace(isStaffOrAdmin ? '/admin' : '/(shop)');
    }
  }, [isHydrating, isAuthenticated, isStaffOrAdmin, segments, router]);

  if (isHydrating) {
    return (
      <View style={[styles.loadingScreen, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(shop)" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="admin" />
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <ShopProvider>
        <ToastProvider>
          <RootNavigator />
        </ToastProvider>
      </ShopProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
