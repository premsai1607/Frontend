import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { AppNotification, listNotifications } from '../api/notifications';

import { COLORS, FONTS } from '../theme';
const READ_KEY = '@lifeos_notifications_read_v1';

type NotificationKind = AppNotification['kind'];

const ICONS: Record<NotificationKind, keyof typeof Ionicons.glyphMap> = {
  friend_request: 'person-add',
  shared_reminder: 'paper-plane',
  remind: 'notifications',
  reminder: 'alarm',
};

const formatWhen = (value: string) => {
  const date = new Date(value);
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const tomorrow = new Date(start);
  tomorrow.setDate(start.getDate() + 1);
  if (date >= start && date < tomorrow) return `Today, ${time}`;
  const next = new Date(tomorrow);
  next.setDate(tomorrow.getDate() + 1);
  if (date >= tomorrow && date < next) return `Tomorrow, ${time}`;
  return `${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${time}`;
};

interface NotificationsContextType {
  items: AppNotification[];
  unread: number;
  refresh: () => Promise<void>;
  open: () => void;
}

const NotificationsContext = createContext<NotificationsContextType | null>(null);

export function NotificationsProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: React.ReactNode;
}) {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const visibleRef = useRef(false);

  const rememberRead = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    setReadIds((current) => {
      const next = new Set(current);
      ids.forEach((id) => next.add(id));
      const stored = [...next].slice(-300);
      AsyncStorage.setItem(READ_KEY, JSON.stringify(stored)).catch(() => undefined);
      return new Set(stored);
    });
  }, []);

  const refresh = useCallback(async () => {
    if (!enabled) {
      setItems([]);
      setError(null);
      return;
    }
    try {
      const result = await listNotifications();
      setItems(result.items);
      setError(null);
      if (visibleRef.current) rememberRead(result.items.map((item) => item.id));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load notifications');
    }
  }, [enabled, rememberRead]);

  useEffect(() => {
    if (!enabled) return;
    AsyncStorage.getItem(READ_KEY)
      .then((raw) => {
        if (!raw) return;
        const ids = JSON.parse(raw) as string[];
        if (Array.isArray(ids)) setReadIds(new Set(ids));
      })
      .catch(() => undefined);
  }, [enabled]);

  useEffect(() => {
    refresh().catch(() => undefined);
  }, [refresh]);

  const open = () => {
    visibleRef.current = true;
    setVisible(true);
    rememberRead(items.map((item) => item.id));
    refresh().catch(() => undefined);
  };

  const close = () => {
    visibleRef.current = false;
    setVisible(false);
    rememberRead(items.map((item) => item.id));
  };

  const unread = items.filter((item) => !readIds.has(item.id)).length;

  return (
    <NotificationsContext.Provider value={{ items, unread, refresh, open }}>
      {children}
      <Modal visible={visible} animationType="slide" transparent onRequestClose={close}>
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.handle} />
            <View style={styles.header}>
              <Text style={styles.title}>Notifications</Text>
              <TouchableOpacity onPress={close}>
                <Ionicons name="close-circle" size={24} color={COLORS.faint} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {error ? (
                <Text style={styles.empty}>{error}</Text>
              ) : items.length === 0 ? (
                <Text style={styles.empty}>
                  Friend requests, shared reminders, and reminders due today show up here.
                </Text>
              ) : (
                items.map((item) => (
                  <View key={item.id} style={styles.card}>
                    <View style={styles.iconBox}>
                      <Ionicons name={ICONS[item.kind]} size={18} color={COLORS.brand} />
                    </View>
                    <View style={styles.copy}>
                      <Text style={styles.cardTitle}>{item.title}</Text>
                      <Text style={styles.cardBody}>{item.body}</Text>
                      <Text style={styles.cardTime}>{formatWhen(item.at)}</Text>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </NotificationsContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationsContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationsProvider');
  }
  return context;
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '78%',
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.lineStrong,
    alignSelf: 'center',
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontFamily: FONTS.extrabold,
    color: COLORS.ink,
  },
  empty: {
    fontSize: 14,
    fontFamily: FONTS.semibold,
    color: COLORS.muted,
    lineHeight: 20,
    paddingVertical: 12,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    gap: 10,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 13,
    fontFamily: FONTS.extrabold,
    color: COLORS.ink,
  },
  cardBody: {
    fontSize: 13,
    fontFamily: FONTS.semibold,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  cardTime: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
});
