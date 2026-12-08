import { Stack } from 'expo-router';
import { onAuthStateChanged, User } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { auth } from '../../firebaseConfig';
import '../global.css';
import {
  isSessionExpired,
  logoutFromFirebase,
  recordActivity,
} from '../utils/session';

export default function RootLayout() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Pantau status login Firebase secara global
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });
    return unsubscribe;
  }, []);

  // Pantau idle timeout & AppState selama user sedang login
  useEffect(() => {
    if (!currentUser) {
      return;
    }

    const checkTimeout = async () => {
      const expired = await isSessionExpired();
      if (expired) {
        await logoutFromFirebase('expired');
      }
    };

    // Cek setiap 10 detik saat aplikasi terbuka
    const intervalId = setInterval(() => {
      void checkTimeout();
    }, 10000);

    // Catat waktu saat app masuk background, dan cek timeout saat kembali aktif
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void checkTimeout();
      } else if (nextState === 'background' || nextState === 'inactive') {
        void recordActivity(true);
      }
    });

    // Di Web, pantau klik/keyboard agar aktivitas desktop juga tercatat
    let cleanupWebListeners: (() => void) | undefined;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handleWebActivity = () => {
        void recordActivity();
      };
      window.addEventListener('pointerdown', handleWebActivity);
      window.addEventListener('keydown', handleWebActivity);
      cleanupWebListeners = () => {
        window.removeEventListener('pointerdown', handleWebActivity);
        window.removeEventListener('keydown', handleWebActivity);
      };
    }

    return () => {
      clearInterval(intervalId);
      appStateSub.remove();
      cleanupWebListeners?.();
    };
  }, [currentUser]);

  return (
    <SafeAreaProvider>
      <View
        className="flex-1"
        onTouchStart={() => {
          if (currentUser) {
            void recordActivity();
          }
        }}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="profile" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="transaction-detail" />
        </Stack>
      </View>
    </SafeAreaProvider>
  );
}
