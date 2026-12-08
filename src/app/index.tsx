import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { auth } from '../../firebaseConfig';
import {
  clearSessionActivity,
  isSessionExpired,
  recordActivity,
} from '../utils/session';

type AuthMode = 'signin' | 'signup';

const activeTabShadow = {
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.1,
  shadowRadius: 2,
  elevation: 2,
};

function getFirebaseErrorMessage(code?: string, fallback?: string): string {
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection.';
    default:
      return fallback || 'Authentication failed. Please try again.';
  }
}

export default function AuthScreen() {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const params = useLocalSearchParams<{ expired?: string }>();
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState<string | null>(() =>
    params.expired === '1'
      ? 'Sesi Anda telah berakhir karena lama tidak digunakan. Silakan masuk kembali.'
      : null
  );
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const isSigningUpRef = useRef(false);
  const router = useRouter();

  // Cek sesi login tersimpan saat layar pertama kali dibuka
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (isSigningUpRef.current) {
        return;
      }

      if (user) {
        const expired = await isSessionExpired();
        if (expired) {
          await clearSessionActivity();
          await signOut(auth);
          setError('Sesi Anda telah berakhir karena lama tidak digunakan. Silakan masuk kembali.');
          setCheckingSession(false);
          return;
        }

        await recordActivity(true);
        router.replace('/(tabs)/home' as any);
        return;
      }

      setCheckingSession(false);
    });

    return unsubscribe;
  }, [router]);

  const resetFormState = (newMode: AuthMode) => {
    setMode(newMode);
    setError(null);
    setSuccessMessage(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleAuth = async () => {
    setError(null);
    setSuccessMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }

    if (!trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    if (!password) {
      setError('Please enter your password.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'signup' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      if (mode === 'signup') {
        isSigningUpRef.current = true;
        await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await signOut(auth);
        isSigningUpRef.current = false;
        setSuccessMessage('Account created successfully! You can now sign in.');
        setMode('signin');
        setPassword('');
        setConfirmPassword('');
      } else {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
        await recordActivity(true);
        router.replace('/(tabs)/home' as any);
      }
    } catch (err: any) {
      isSigningUpRef.current = false;
      setError(getFirebaseErrorMessage(err?.code, err?.message));
    } finally {
      setLoading(false);
    }
  };

  if (checkingSession) {
    return (
      <View className="flex-1 bg-slate-50 dark:bg-slate-900 justify-center items-center">
        <ActivityIndicator size="large" color="#4f46e5" />
        <Text className="text-sm text-slate-500 mt-3">Memeriksa sesi login...</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-slate-50 dark:bg-slate-900">
      <SafeAreaView className="flex-1">
        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            contentContainerClassName="grow justify-center items-center px-4 pt-4 pb-20"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View className="w-full max-w-[400px] gap-3">
              
              {/* Header */}
              <View className="gap-1 mb-2">
                <Text className="text-3xl font-bold text-slate-900 dark:text-white">
                  {mode === 'signin' ? 'Sign In' : 'Create Account'}
                </Text>
                <Text className="text-slate-500 dark:text-slate-400 text-sm">
                  {mode === 'signin'
                    ? 'Enter your credentials to access your account'
                    : 'Sign up with your email and password to get started'}
                </Text>
              </View>

              {/* Mode Toggle Tabs */}
              <View className="flex-row rounded-xl bg-slate-200 dark:bg-slate-800 p-1 mb-2">
                <Pressable
                  key="signin-tab"
                  onPress={() => resetFormState('signin')}
                  style={mode === 'signin' ? activeTabShadow : undefined}
                  className={`flex-1 py-2 items-center justify-center rounded-lg ${
                    mode === 'signin' ? 'bg-white dark:bg-slate-700' : ''
                  }`}>
                  <Text className={`text-sm ${mode === 'signin' ? 'font-bold text-slate-900 dark:text-white' : 'text-slate-500'}`}>
                    Sign In
                  </Text>
                </Pressable>
                <Pressable
                  key="signup-tab"
                  onPress={() => resetFormState('signup')}
                  style={mode === 'signup' ? activeTabShadow : undefined}
                  className={`flex-1 py-2 items-center justify-center rounded-lg ${
                    mode === 'signup' ? 'bg-white dark:bg-slate-700' : ''
                  }`}>
                  <Text className={`text-sm ${mode === 'signup' ? 'font-bold text-slate-900 dark:text-white' : 'text-slate-500'}`}>
                    Sign Up
                  </Text>
                </Pressable>
              </View>

              {/* Success Message */}
              {successMessage ? (
                <View key="success-msg" className="bg-emerald-500/15 border border-emerald-500/40 rounded-xl py-2 px-3">
                  <Text className="text-emerald-600 dark:text-emerald-400 text-sm">{successMessage}</Text>
                </View>
              ) : null}

              {/* Error Message */}
              {error ? (
                <View key="error-msg" className="bg-red-500/15 border border-red-500/40 rounded-xl py-2 px-3">
                  <Text className="text-red-600 dark:text-red-400 text-sm">{error}</Text>
                </View>
              ) : null}

              {/* Email Input */}
              <View className="gap-1">
                <Text className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Email
                </Text>
                <TextInput
                  value={email}
                  onChangeText={(text) => {
                    setEmail(text);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. johndoe@email.com"
                  placeholderTextColor="#94a3b8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  className="h-12 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-base text-slate-900 dark:text-white"
                />
              </View>

              {/* Password Input */}
              <View className="gap-1">
                <Text className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Password
                </Text>
                <View className="h-12 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-3 pr-2 flex-row items-center">
                  <TextInput
                    value={password}
                    onChangeText={(text) => {
                      setPassword(text);
                      if (error) setError(null);
                    }}
                    placeholder="At least 6 characters"
                    placeholderTextColor="#94a3b8"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    className="flex-1 h-full text-base text-slate-900 dark:text-white"
                  />
                  <Pressable
                    onPress={() => setShowPassword((prev) => !prev)}
                    hitSlop={8}
                    className="px-2 py-1 justify-center items-center">
                    <Text className="text-sm text-slate-500">
                      {showPassword ? 'Hide' : 'Show'}
                    </Text>
                  </Pressable>
                </View>
              </View>

              {/* Confirm Password */}
              {mode === 'signup' ? (
                <View key="confirm-password-field" className="gap-1">
                  <Text className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Confirm Password
                  </Text>
                  <View className="h-12 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-3 pr-2 flex-row items-center">
                    <TextInput
                      value={confirmPassword}
                      onChangeText={(text) => {
                        setConfirmPassword(text);
                        if (error) setError(null);
                      }}
                      placeholder="Repeat your password"
                      placeholderTextColor="#94a3b8"
                      secureTextEntry={!showConfirmPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      className="flex-1 h-full text-base text-slate-900 dark:text-white"
                    />
                    <Pressable
                      onPress={() => setShowConfirmPassword((prev) => !prev)}
                      hitSlop={8}
                      className="px-2 py-1 justify-center items-center">
                      <Text className="text-sm text-slate-500">
                        {showConfirmPassword ? 'Hide' : 'Show'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}

              {/* Submit Button */}
              <Pressable
                onPress={handleAuth}
                disabled={loading}
                style={loading ? { opacity: 0.7 } : undefined}
                className="h-12 rounded-xl justify-center items-center mt-2 bg-indigo-600 active:bg-indigo-700">
                {loading ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text className="text-base font-semibold text-white">
                    {mode === 'signin' ? 'Sign In' : 'Create Account'}
                  </Text>
                )}
              </Pressable>

              {/* Switch Mode Link */}
              <View className="flex-row justify-center items-center gap-1 mt-1">
                <Text className="text-sm text-slate-500">
                  {mode === 'signin' ? "Don't have an account?" : 'Already have an account?'}
                </Text>
                <Pressable
                  onPress={() => resetFormState(mode === 'signin' ? 'signup' : 'signin')}
                  hitSlop={6}>
                  <Text className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
                    {mode === 'signin' ? 'Sign Up' : 'Sign In'}
                  </Text>
                </Pressable>
              </View>

              {/* Firebase Info Hint */}
              <View className="py-2 px-3 rounded-xl bg-slate-200/60 dark:bg-slate-800/60 items-center mt-2">
                <Text className="text-xs text-slate-500 text-center">
                  Sign up with a valid email & password
                </Text>
              </View>

            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}
