import React from 'react';
import {
  Platform,
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from 'react-native';

interface TactilePressableProps extends Omit<PressableProps, 'style'> {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  pressScale?: number;
  pressOpacity?: number;
  minTapTarget?: boolean;
}

const WEB_TRANSITION =
  Platform.OS === 'web'
    ? ({
        transitionProperty: 'transform, opacity',
        transitionDuration: '120ms',
        transitionTimingFunction: 'ease-out',
        cursor: 'pointer',
      } as unknown as ViewStyle)
    : undefined;

export function TactilePressable({
  children,
  style,
  pressScale = 0.97,
  pressOpacity = 0.86,
  minTapTarget = false,
  disabled,
  ...rest
}: TactilePressableProps) {
  return (
    <Pressable
      disabled={disabled}
      style={({ pressed }) => [
        WEB_TRANSITION,
        minTapTarget && styles.minTapTarget,
        style,
        !disabled &&
          pressed && {
            transform: [{ scale: pressScale }],
            opacity: pressOpacity,
          },
      ]}
      {...rest}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  minTapTarget: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
