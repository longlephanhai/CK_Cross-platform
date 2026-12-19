import Constants from 'expo-constants';
import { Platform } from 'react-native';

const BFF_PORT = 3300;
const BFF_PREFIX = '/api/v1';
const DEFAULT_VN_PROVINCES_API_URL = 'https://provinces.open-api.vn/api/v1';

/**
 * Resolves the Vietnam Administrative Divisions API base URL.
 */
export function getVnProvincesBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_VN_PROVINCES_API_URL?.trim();
  return (envUrl || DEFAULT_VN_PROVINCES_API_URL).replace(/\/+$/, '');
}

/**
 * Resolves the default BFF base URL for Expo Go (physical device via LAN hostUri),
 * Android Emulator (10.0.2.2), iOS Simulator / Web (localhost), or explicit env var.
 */
export function getDefaultApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }

  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } })
      .manifest2?.extra?.expoGo?.debuggerHost;

  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host) {
      return `http://${host}:${BFF_PORT}${BFF_PREFIX}`;
    }
  }

  if (Platform.OS === 'android') {
    return `http://10.0.2.2:${BFF_PORT}${BFF_PREFIX}`;
  }

  return `http://localhost:${BFF_PORT}${BFF_PREFIX}`;
}
