import * as SecureStore from 'expo-secure-store';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Platform } from 'react-native';

import { useAuth } from '@/contexts/auth-context';
import { cartApi } from '@/services/api/cart.api';
import { extractApiErrorMessage } from '@/services/api/client';
import { guestStorage } from '@/services/storage/guest-storage';
import { CartItem, CartSummary } from '@/types/cart.types';
import { Product, ProductVariant } from '@/types/product.types';
import { getDefaultVariant } from '@/utils/product-format';

export interface ShopNotification {
  id: string;
  title: string;
  message: string;
  timeLabel: string;
  read: boolean;
}

export interface CartActionResult {
  ok: boolean;
  error?: string;
}

interface ShopContextValue {
  cart: CartSummary;
  cartItems: CartItem[];
  favoriteIds: number[];
  notifications: ShopNotification[];
  cartCount: number;
  cartSubtotal: number;
  cartVatAmount: number;
  cartGrandTotal: number;
  cartCurrency: string;
  cartHasIssues: boolean;
  cartLoading: boolean;
  cartMutating: boolean;
  cartError: string | null;
  unreadNotificationsCount: number;
  refreshCart: () => Promise<void>;
  addToCart: (
    product: Product,
    variant?: ProductVariant | null,
    quantity?: number,
  ) => Promise<CartActionResult>;
  updateCartQuantity: (sku: string, nextQuantity: number) => Promise<CartActionResult>;
  removeFromCart: (sku: string) => Promise<CartActionResult>;
  clearCart: () => Promise<CartActionResult>;
  toggleFavorite: (productId: number) => void;
  isFavorite: (productId: number) => boolean;
  markAllNotificationsRead: () => void;
}

const STORAGE_KEYS = {
  FAVORITES: 'eshop_mobile_favorites_v1',
} as const;

const EMPTY_CART: CartSummary = {
  ownerType: 'guest',
  ownerId: '',
  items: [],
  totalCount: 0,
  subtotal: 0,
  vatAmount: 0,
  grandTotal: 0,
  currency: 'vnd',
  hasIssues: false,
};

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
    title: 'Giỏ hàng đồng bộ & Tồn kho thực tế',
    message: 'Giỏ hàng đã kết nối trực tiếp hệ thống tồn kho và tự đồng bộ khi đăng nhập.',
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
  const { isHydrating, isAuthenticated } = useAuth();

  const [cart, setCart] = useState<CartSummary>(EMPTY_CART);
  const [cartLoading, setCartLoading] = useState(true);
  const [cartMutating, setCartMutating] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);
  const prevAuthRef = useRef<boolean | null>(null);

  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [notifications, setNotifications] = useState<ShopNotification[]>(DEFAULT_NOTIFICATIONS);
  const [favoritesHydrated, setFavoritesHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    async function hydrateFavorites() {
      const rawFavorites = await readPersistedValue(STORAGE_KEYS.FAVORITES);
      if (!active) return;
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
      setFavoritesHydrated(true);
    }
    void hydrateFavorites();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!favoritesHydrated) return;
    void writePersistedValue(STORAGE_KEYS.FAVORITES, JSON.stringify(favoriteIds));
  }, [favoriteIds, favoritesHydrated]);

  const refreshCart = useCallback(async () => {
    setCartLoading(true);
    setCartError(null);
    try {
      const summary = await cartApi.getCart();
      setCart(summary);
    } catch (error) {
      setCartError(extractApiErrorMessage(error));
    } finally {
      setCartLoading(false);
    }
  }, []);

  // Sync cart on auth hydration & auto-merge guest cart when user signs in
  useEffect(() => {
    if (isHydrating) return;

    let active = true;
    const justLoggedIn = prevAuthRef.current === false && isAuthenticated === true;
    prevAuthRef.current = isAuthenticated;

    async function syncCartForAuthState() {
      setCartLoading(true);
      setCartError(null);
      try {
        if (justLoggedIn) {
          const guestId = await guestStorage.getGuestId();
          if (guestId) {
            const merged = await cartApi.mergeCart(guestId);
            if (active) setCart(merged);
            return;
          }
        }
        const summary = await cartApi.getCart();
        if (active) setCart(summary);
      } catch (error) {
        if (active) setCartError(extractApiErrorMessage(error));
      } finally {
        if (active) setCartLoading(false);
      }
    }

    void syncCartForAuthState();
    return () => {
      active = false;
    };
  }, [isHydrating, isAuthenticated]);

  useEffect(() => {
    if (isHydrating || Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void cartApi
          .getCart()
          .then((summary) => setCart(summary))
          .catch(() => undefined);
      }
    });
    return () => sub.remove();
  }, [isHydrating]);

  const addToCart = useCallback(
    async (
      product: Product,
      explicitVariant?: ProductVariant | null,
      quantity = 1,
    ): Promise<CartActionResult> => {
      const variant = explicitVariant ?? getDefaultVariant(product.variants ?? []);
      if (!variant?.sku) {
        return { ok: false, error: 'Sản phẩm chưa có phiên bản SKU khả dụng.' };
      }

      const safeQty = Math.max(1, quantity);
      setCartMutating(true);
      setCartError(null);
      try {
        const updated = await cartApi.addItem(variant.sku, safeQty);
        setCart(updated);
        return { ok: true };
      } catch (error) {
        const msg = extractApiErrorMessage(error);
        setCartError(msg);
        return { ok: false, error: msg };
      } finally {
        setCartMutating(false);
      }
    },
    [],
  );

  const updateCartQuantity = useCallback(
    async (sku: string, nextQuantity: number): Promise<CartActionResult> => {
      setCartMutating(true);
      setCartError(null);
      try {
        const updated =
          nextQuantity <= 0
            ? await cartApi.removeItem(sku)
            : await cartApi.updateItem(sku, nextQuantity);
        setCart(updated);
        return { ok: true };
      } catch (error) {
        const msg = extractApiErrorMessage(error);
        setCartError(msg);
        return { ok: false, error: msg };
      } finally {
        setCartMutating(false);
      }
    },
    [],
  );

  const removeFromCart = useCallback(async (sku: string): Promise<CartActionResult> => {
    setCartMutating(true);
    setCartError(null);
    try {
      const updated = await cartApi.removeItem(sku);
      setCart(updated);
      return { ok: true };
    } catch (error) {
      const msg = extractApiErrorMessage(error);
      setCartError(msg);
      return { ok: false, error: msg };
    } finally {
      setCartMutating(false);
    }
  }, []);

  const clearCart = useCallback(async (): Promise<CartActionResult> => {
    setCartMutating(true);
    setCartError(null);
    try {
      const updated = await cartApi.clearCart();
      setCart(updated);
      return { ok: true };
    } catch (error) {
      const msg = extractApiErrorMessage(error);
      setCartError(msg);
      return { ok: false, error: msg };
    } finally {
      setCartMutating(false);
    }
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

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const value = useMemo<ShopContextValue>(
    () => ({
      cart,
      cartItems: cart.items,
      favoriteIds,
      notifications,
      cartCount: cart.totalCount,
      cartSubtotal: cart.subtotal,
      cartVatAmount: cart.vatAmount,
      cartGrandTotal: cart.grandTotal,
      cartCurrency: cart.currency || cart.items[0]?.currency || 'vnd',
      cartHasIssues: cart.hasIssues,
      cartLoading,
      cartMutating,
      cartError,
      unreadNotificationsCount,
      refreshCart,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      toggleFavorite,
      isFavorite,
      markAllNotificationsRead,
    }),
    [
      cart,
      favoriteIds,
      notifications,
      cartLoading,
      cartMutating,
      cartError,
      unreadNotificationsCount,
      refreshCart,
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
