import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, View, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import LoginScreen from './src/screens/LoginScreen';
import HomeScreen from './src/screens/HomeScreen';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ReminderProvider,
  STORAGE_KEY as REMINDERS_STORAGE_KEY,
} from './src/context/ReminderContext';
import {
  ConnectionsProvider,
  STORAGE_KEY as CONNECTIONS_STORAGE_KEY,
} from './src/context/ConnectionsContext';
import { NotificationsProvider } from './src/context/NotificationsContext';
import { SharedInboxProvider } from './src/context/SharedInboxContext';
import { UserProfile } from './src/types/reminder';
import AlarmOverlay from './src/components/AlarmOverlay';
import { clearSession, loadSession, toUserProfile } from './src/api/auth';
import { onSessionEnded } from './src/api/client';
import { clearAllReminderNotifications } from './src/notifications/reminders';

const NOTIFICATIONS_READ_KEY = '@lifeos_notifications_read_v1';

/** Removes everything this account left on the device, so the next person to sign in starts clean. */
async function clearLocalAccountData() {
  await Promise.all([
    clearSession(),
    clearAllReminderNotifications(),
    AsyncStorage.multiRemove([
      REMINDERS_STORAGE_KEY,
      CONNECTIONS_STORAGE_KEY,
      NOTIFICATIONS_READ_KEY,
    ]),
  ]).catch((e) => console.warn('Could not clear local account data', e));
}

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [ready, setReady] = useState(false);
  // If a font fails to load, the app still starts with the system font.
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  const fontsReady = fontsLoaded || !!fontError;
  // Bumped on account deletion so providers remount with fresh state.
  const [dataVersion, setDataVersion] = useState(0);

  useEffect(() => {
    loadSession()
      .then((session) => {
        if (session) setUser(toUserProfile(session.user));
      })
      .finally(() => setReady(true));
  }, []);

  const handleSignOut = useCallback(() => {
    clearLocalAccountData().catch(() => undefined);
    setUser(null);
    setDataVersion((v) => v + 1);
  }, []);

  // Called after the server has deleted the account (see ProfileScreen).
  const handleDeleteAccount = useCallback(async () => {
    await clearLocalAccountData();
    setUser(null);
    setDataVersion((v) => v + 1);
  }, []);

  // Several requests can fail at once; only react to the first.
  const userRef = useRef(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // The API rejected the token: it expired, the password changed elsewhere, or the account was suspended.
  useEffect(
    () =>
      onSessionEnded((reason) => {
        if (!userRef.current) return;
        userRef.current = null;
        handleSignOut();
        Alert.alert(
          reason === 'suspended' ? 'Account suspended' : 'Signed out',
          reason === 'suspended'
            ? 'This account has been suspended. Contact support@yaad.app if you think this is a mistake.'
            : 'Your session has ended. Please sign in again.'
        );
      }),
    [handleSignOut]
  );

  return (
    <SafeAreaProvider style={styles.safeAreaProvider}>
      <StatusBar style="dark" />
      <ReminderProvider key={`reminders-${dataVersion}`} userId={user?.id ?? null}>
        <ConnectionsProvider
          key={`connections-${dataVersion}`}
          currentUsername={user?.username}
        >
          <NotificationsProvider key={`notifications-${dataVersion}`} enabled={!!user}>
          <SharedInboxProvider key={`shared-${dataVersion}`} enabled={!!user}>
          <View style={styles.appRoot}>
            <View style={styles.screenWrapper}>
              {!ready || !fontsReady ? null : !user ? (
                <LoginScreen
                  onLoginSuccess={async (userData: UserProfile) => {
                    // Alarms left by a previous account on this phone must not fire for this one.
                    await clearAllReminderNotifications().catch(() => undefined);
                    setUser(userData);
                  }}
                />
              ) : (
                <HomeScreen
                  user={user}
                  onSignOut={handleSignOut}
                  onUpdateUser={setUser}
                  onDeleteAccount={handleDeleteAccount}
                />
              )}
            </View>
          </View>
          </SharedInboxProvider>
          </NotificationsProvider>
        </ConnectionsProvider>
        <AlarmOverlay />
      </ReminderProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeAreaProvider: {
    flex: 1,
    width: '100%',
    height: Platform.OS === 'web' ? '100vh' : '100%',
  },
  appRoot: {
    flex: 1,
    width: '100%',
    height: Platform.OS === 'web' ? '100vh' : '100%',
    backgroundColor: Platform.OS === 'web' ? '#F5F3FF' : '#F5F3FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenWrapper: {
    flex: 1,
    width: '100%',
    height: Platform.OS === 'web' ? '100vh' : '100%',
    maxWidth: Platform.OS === 'web' ? 480 : '100%',
    backgroundColor: '#F5F3FF',
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? {
          boxShadow: '0 20px 50px rgba(99, 102, 241, 0.22)',
          borderWidth: 1.5,
          borderColor: 'rgba(255, 255, 255, 0.9)',
        }
      : {}),
  },
});
