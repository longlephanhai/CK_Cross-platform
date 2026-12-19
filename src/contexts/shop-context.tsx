import * as SecureStore from 'expo-secure-store';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { Product, ProductVariant } from '@/types/product.types';
import { getDefaultVariant, getProductThumbnail } from '@/utils/product-format';

export interface CartItem {
  productId: number;
  variantId: number;
  productName: string;
  variantName: string;
  sku: string;
  price: number;
  compareAtPrice?: number | null;
  currency: string;
  imageUrl?: string | null;
  quantity: number;
}

export interface ShopNotification {
  id: string;
  title: string;
  message: string;
  timeLabel: string;
  read: boolean;
}

interface ShopContextValue {
  cartItems: CartItem[];
  favoriteIds: number[];
  notifications: ShopNotification[];
  cartCount: number;
  cartSubtotal: number;
  unreadNotificationsCount: number;
  addToCart: (product: Product, variant?: ProductVariant | null, quantity?: number) => boolean;
  updateCartQuantity: (variantId: number, delta: number) => void;
  removeFromCart: (variantId: number) => void;
  clearCart: () => void;
  toggleFavorite: (productId: number) => void;
  isFavorite: (productId: number) => boolean;
  markAllNotificationsRead: () => void;
}

const STORAGE_KEYS = {
  CART: 'eshop_mobile_cart_v1',
  FAVORITES: 'eshop_mobile_favorites_v1',
} as const;

const DEFAULT_NOTIFICATIONS: ShopNotification[] = [
  {
    id: 'flash-sale',
    title: 'Flash Sale hôm nay',
    message: 'Nhiều sản phẩm đang giảm giá nổi bật. Khám phá ngay tại trang chủ!',
    timeLabel: 'Vừa xong',
    read: false,
  },
  {
    id: 'free-ship',
    title: 'Trải nghiệm mua sắm mới',
    message: 'Giao diện di động đã được tối ưu thao tác một tay và tìm kiếm nhanh.',
    timeLabel: 'Hôm nay',
    read: false,
  },
];

async function readPersistedValue(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    }
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function writePersistedValue(key: string, value: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value);
      }
      return;
    }
    await SecureStore.setItemAsync(key, value);
  } catch {
    // Ignore storage quota/serialization errors so UI stays responsive
  }
}

const ShopContext = createContext<ShopContextValue | null>(null);

export function ShopProvider({ children }: { children: React.ReactNode }) {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [notifications, setNotifications] = useState<ShopNotification[]>(DEFAULT_NOTIFICATIONS);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;

    async function hydrate() {
      const [rawCart, rawFavorites] = await Promise.all([
        readPersistedValue(STORAGE_KEYS.CART),
        readPersistedValue(STORAGE_KEYS.FAVORITES),
      ]);
      if (!active) return;

      if (rawCart) {
        try {
          const parsed = JSON.parse(rawCart);
          if (Array.isArray(parsed)) {
            setCartItems(parsed);
          }
        } catch {
          // ignore malformed cached data
        }
      }

      if (rawFavorites) {
        try {
          const parsed = JSON.parse(rawFavorites);
          if (Array.isArray(parsed)) {
            setFavoriteIds(parsed.filter((id) => typeof id === 'number'));
          }
        } catch {
          // ignore malformed cached data
        }
      }

      setHydrated(true);
    }

    void hydrate();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void writePersistedValue(STORAGE_KEYS.CART, JSON.stringify(cartItems));
  }, [cartItems, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    void writePersistedValue(STORAGE_KEYS.FAVORITES, JSON.stringify(favoriteIds));
  }, [favoriteIds, hydrated]);

  const addToCart = useCallback(
    (product: Product, explicitVariant?: ProductVariant | null, quantity = 1): boolean => {
      const variant = explicitVariant ?? getDefaultVariant(product.variants ?? []);
      if (!variant) return false;

      const safeQty = Math.max(1, quantity);
      const imageUrl = getProductThumbnail(product, variant);

      setCartItems((prev) => {
        const existingIndex = prev.findIndex((item) => item.variantId === variant.id);
        if (existingIndex >= 0) {
          return prev.map((item, idx) =>
            idx === existingIndex ? { ...item, quantity: item.quantity + safeQty } : item,
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            variantId: variant.id,
            productName: product.name,
            variantName: variant.name,
            sku: variant.sku,
            price: variant.price,
            compareAtPrice: variant.compareAtPrice ?? null,
            currency: variant.currency || 'vnd',
            imageUrl,
            quantity: safeQty,
          },
        ];
      });
      return true;
    },
    [],
  );

  const updateCartQuantity = useCallback((variantId: number, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.variantId === variantId
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  }, []);

  const removeFromCart = useCallback((variantId: number) => {
    setCartItems((prev) => prev.filter((item) => item.variantId !== variantId));
  }, []);

  const clearCart = useCallback(() => {
    setCartItems([]);
  }, []);

  const toggleFavorite = useCallback((productId: number) => {
    setFavoriteIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId],
    );
  }, []);

  const isFavorite = useCallback(
    (productId: number) => favoriteIds.includes(productId),
    [favoriteIds],
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems],
  );

  const cartSubtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cartItems],
  );

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const value = useMemo<ShopContextValue>(
    () => ({
      cartItems,
      favoriteIds,
      notifications,
      cartCount,
      cartSubtotal,
      unreadNotificationsCount,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      toggleFavorite,
      isFavorite,
      markAllNotificationsRead,
    }),
    [
      cartItems,
      favoriteIds,
      notifications,
      cartCount,
      cartSubtotal,
      unreadNotificationsCount,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      toggleFavorite,
      isFavorite,
      markAllNotificationsRead,
    ],
  );

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop(): ShopContextValue {
  const ctx = useContext(ShopContext);
  if (!ctx) {
    throw new Error('useShop must be used inside ShopProvider');
  }
  return ctx;
}
