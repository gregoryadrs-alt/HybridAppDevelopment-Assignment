import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { signOut } from 'firebase/auth';

import { auth } from '../../firebaseConfig';

const LAST_ACTIVE_KEY = '@smartbudget_last_active_at';

// Durasi timeout sesi jika tidak ada aktivitas 
export const SESSION_TIMEOUT_MS = 5 * 1000;

let lastRecordedInMemory = 0;

/**
 * Mencatat waktu aktivitas terakhir ke AsyncStorage
 * Menggunakan throttle 5 detik agar tidak terlalu sering menulis ke storage saat user menyentuh layar.
 */
export async function recordActivity(force = false): Promise<void> {
  const now = Date.now();
  if (!force && now - lastRecordedInMemory < 5000) {
    return;
  }

  lastRecordedInMemory = now;
  try {
    await AsyncStorage.setItem(LAST_ACTIVE_KEY, String(now));
  } catch {
    // Abaikan error storage agar tidak mengganggu UX
  }
}

/**
 * Mengecek apakah sesi sudah melewati batas SESSION_TIMEOUT_MS.
 */
export async function isSessionExpired(): Promise<boolean> {
  try {
    const stored = await AsyncStorage.getItem(LAST_ACTIVE_KEY);
    if (!stored) {
      return false;
    }

    const lastActive = Number(stored);
    if (!Number.isFinite(lastActive)) {
      return false;
    }

    return Date.now() - lastActive > SESSION_TIMEOUT_MS;
  } catch {
    return false;
  }
}

/**
 * Menghapus catatan waktu aktivitas dari AsyncStorage.
 */
export async function clearSessionActivity(): Promise<void> {
  lastRecordedInMemory = 0;
  try {
    await AsyncStorage.removeItem(LAST_ACTIVE_KEY);
  } catch {
    // Abaikan error storage
  }
}

/**
 * Keluar dari Firebase Auth, menghapus timestamp sesi, dan kembali ke layar login.
 */
export async function logoutFromFirebase(reason?: 'expired'): Promise<void> {
  await clearSessionActivity();
  try {
    await signOut(auth);
  } catch {
    // Tetap arahkan ke login meskipun signOut gagal
  }

  if (reason === 'expired') {
    router.replace('/?expired=1' as any);
  } else {
    router.replace('/' as any);
  }
}
