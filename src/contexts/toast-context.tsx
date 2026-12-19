import { Ionicons } from '@expo/vector-icons';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Radii, Shadows, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ToastTone = 'success' | 'error' | 'info';

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone, durationMs?: number) => void;
  hideToast: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-16)).current;
  const counterRef = useRef(0);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const hideToast = useCallback(() => {
    clearTimer();
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: 160,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(translateY, {
        toValue: -16,
        duration: 160,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start(() => {
      setToast(null);
    });
  }, [opacity, translateY]);

  const showToast = useCallback(
    (message: string, tone: ToastTone = 'success', durationMs = 2600) => {
      if (!message.trim()) return;
      clearTimer();
      counterRef.current += 1;
      setToast({ id: counterRef.current, message, tone });

      opacity.setValue(0);
      translateY.setValue(-16);
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 200,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();

      timerRef.current = setTimeout(() => {
        hideToast();
      }, durationMs);
    },
    [hideToast, opacity, translateY],
  );

  useEffect(() => clearTimer, []);

  return (
    <ToastContext.Provider value={{ showToast, hideToast }}>
      {children}
      <ToastViewport toast={toast} opacity={opacity} translateY={translateY} onDismiss={hideToast} />
    </ToastContext.Provider>
  );
}

function ToastViewport({
  toast,
  opacity,
  translateY,
  onDismiss,
}: {
  toast: ToastState | null;
  opacity: Animated.Value;
  translateY: Animated.Value;
  onDismiss: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  if (!toast) return null;

  const palette =
    toast.tone === 'success'
      ? {
          bg: colors.successSoft,
          fg: colors.success,
          border: colors.success,
          icon: 'checkmark-circle' as const,
        }
      : toast.tone === 'info'
        ? {
            bg: colors.primarySoft,
            fg: colors.primary,
            border: colors.primary,
            icon: 'information-circle' as const,
          }
        : {
            bg: colors.errorSoft,
            fg: colors.error,
            border: colors.error,
            icon: 'alert-circle' as const,
          };

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.viewport,
        {
          top: Math.max(insets.top, 12) + 8,
        },
      ]}>
      <Animated.View
        style={[
          styles.toastCard,
          Shadows.md,
          {
            backgroundColor: palette.bg,
            borderColor: palette.border,
            opacity,
            transform: [{ translateY }],
          },
        ]}>
        <Ionicons name={palette.icon} size={20} color={palette.fg} style={styles.icon} />
        <Text style={[styles.message, { color: palette.fg }]} numberOfLines={3}>
          {toast.message}
        </Text>
        <Pressable
          onPress={onDismiss}
          hitSlop={8}
          style={styles.closeBtn}
          accessibilityRole="button"
          accessibilityLabel="Đóng thông báo">
          <Ionicons name="close" size={16} color={palette.fg} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}

const styles = StyleSheet.create({
  viewport: {
    position: 'absolute',
    left: Spacing.md,
    right: Spacing.md,
    alignItems: 'center',
    zIndex: 9999,
    elevation: 9999,
  },
  toastCard: {
    width: '100%',
    maxWidth: 460,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    gap: Spacing.sm,
  },
  icon: {
    flexShrink: 0,
  },
  message: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
  },
  closeBtn: {
    padding: 2,
    flexShrink: 0,
  },
});
