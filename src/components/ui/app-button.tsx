import React from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  ViewStyle,
} from 'react-native';

import { Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger';

interface AppButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
}: AppButtonProps) {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;

  const getBackgroundColor = (pressed: boolean) => {
    if (variant === 'primary') {
      return pressed ? colors.primaryPressed : colors.primary;
    }
    if (variant === 'secondary') {
      return pressed ? colors.border : colors.surfaceElevated;
    }
    if (variant === 'danger') {
      return pressed ? colors.errorSoft : colors.errorSoft;
    }
    return pressed ? colors.surfaceElevated : 'transparent';
  };

  const getTextColor = () => {
    if (variant === 'primary') return colors.primaryText;
    if (variant === 'danger') return colors.error;
    if (variant === 'outline') return colors.primary;
    return colors.text;
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        Platform.OS === 'web' &&
          ({
            transitionProperty: 'transform, opacity, background-color',
            transitionDuration: '120ms',
          } as unknown as ViewStyle),
        variant === 'primary' && Shadows.sm,
        {
          backgroundColor: getBackgroundColor(pressed),
          borderColor:
            variant === 'outline'
              ? colors.primary
              : variant === 'danger'
                ? colors.error
                : 'transparent',
          borderWidth: variant === 'outline' || variant === 'danger' ? 1 : 0,
          opacity: isDisabled ? 0.55 : pressed ? 0.9 : 1,
          transform: [{ scale: !isDisabled && pressed ? 0.98 : 1 }],
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color={getTextColor()} />
      ) : (
        <Text style={[styles.text, { color: getTextColor() }]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  text: {
    ...Typography.button,
  },
});
