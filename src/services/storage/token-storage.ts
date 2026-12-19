import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEYS = {
  ACCESS_TOKEN: 'einvoice_access_token',
  REFRESH_TOKEN: 'einvoice_refresh_token',
  REMEMBERED_USERNAME: 'einvoice_remembered_username',
} as const;

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export const tokenStorage = {
  async saveTokens(accessToken: string, refreshToken: string): Promise<void> {
    await Promise.all([
      setItem(KEYS.ACCESS_TOKEN, accessToken),
      setItem(KEYS.REFRESH_TOKEN, refreshToken),
    ]);
  },

  async getAccessToken(): Promise<string | null> {
    return getItem(KEYS.ACCESS_TOKEN);
  },

  async getRefreshToken(): Promise<string | null> {
    return getItem(KEYS.REFRESH_TOKEN);
  },

  async clearTokens(): Promise<void> {
    await Promise.all([deleteItem(KEYS.ACCESS_TOKEN), deleteItem(KEYS.REFRESH_TOKEN)]);
  },

  async saveRememberedUsername(username: string): Promise<void> {
    await setItem(KEYS.REMEMBERED_USERNAME, username);
  },

  async getRememberedUsername(): Promise<string | null> {
    return getItem(KEYS.REMEMBERED_USERNAME);
  },

  async clearRememberedUsername(): Promise<void> {
    await deleteItem(KEYS.REMEMBERED_USERNAME);
  },
};
