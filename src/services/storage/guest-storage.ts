import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const GUEST_ID_KEY = 'eshop_guest_id_v1';
let memoryGuestId: string | null = null;

function generateGuestId(): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  const timePart = Date.now().toString(36);
  return `guest-${timePart}-${randomPart}`;
}

async function readGuestId(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(GUEST_ID_KEY) : null;
    }
    return await SecureStore.getItemAsync(GUEST_ID_KEY);
  } catch {
    return null;
  }
}

async function writeGuestId(value: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(GUEST_ID_KEY, value);
      }
      return;
    }
    await SecureStore.setItemAsync(GUEST_ID_KEY, value);
  } catch {
    // Fallback to in-memory guest ID if storage fails
  }
}

export const guestStorage = {
  async getGuestId(): Promise<string | null> {
    if (memoryGuestId) return memoryGuestId;
    const stored = await readGuestId();
    if (stored) {
      memoryGuestId = stored;
      return stored;
    }
    return null;
  },

  async getOrCreateGuestId(): Promise<string> {
    const existing = await this.getGuestId();
    if (existing) return existing;
    const created = generateGuestId();
    memoryGuestId = created;
    await writeGuestId(created);
    return created;
  },
};
