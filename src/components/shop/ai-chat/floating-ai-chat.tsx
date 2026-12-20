import { Ionicons } from '@expo/vector-icons';
import { useSegments } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/hooks/use-theme';
import { AiChatModal } from './ai-chat-modal';
import { floatingAiChatStyles as styles } from './floating-ai-chat.styles';

export function FloatingAiChat() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const segments = useSegments();
  const [open, setOpen] = useState(false);

  const segmentList = segments as string[];
  const isProductDetail = segmentList.includes('product');
  const isOrdersOrAddresses =
    segmentList.includes('orders') || segmentList.includes('addresses');
  const isCart = segmentList.includes('cart');

  const bottomPadding = Math.max(insets.bottom, 8);
  const tabBarHeight = 58 + bottomPadding;

  let bottomOffset = tabBarHeight + 14;
  if (isProductDetail) {
    bottomOffset = bottomPadding + 78;
  } else if (isOrdersOrAddresses) {
    bottomOffset = bottomPadding + 16;
  } else if (isCart) {
    bottomOffset = tabBarHeight + 76;
  }

  return (
    <>
      <View pointerEvents="box-none" style={[styles.wrapper, { bottom: bottomOffset }]}>
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityLabel="Mở trợ lý AI"
          style={({ pressed }) => [
            styles.fab,
            {
              backgroundColor: colors.primary,
              borderColor: colors.primaryPressed,
              opacity: pressed ? 0.9 : 1,
            },
          ]}>
          <Ionicons name="sparkles" size={18} color={colors.primaryText} />
          <Text style={[styles.fabText, { color: colors.primaryText }]}>Hỏi AI</Text>
        </Pressable>
      </View>

      <AiChatModal visible={open} onClose={() => setOpen(false)} />
    </>
  );
}
