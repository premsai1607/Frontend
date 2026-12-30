import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import {
  ApiSharedReminder,
  listSharedReminders,
  updateSharedReminderStatus,
} from '../api/sharedReminders';
import {
  dismissSharedReminderNotification,
  presentSharedReminderNotification,
  readSharedAction,
} from '../notifications/incoming';

interface SharedInboxContextType {
  sent: ApiSharedReminder[];
  received: ApiSharedReminder[];
  incoming: ApiSharedReminder[];
  loaded: boolean;
  loadError: string | null;
  refresh: () => Promise<void>;
  resumeTick: number;
  accept: (id: string) => Promise<void>;
  decline: (id: string) => Promise<void>;
  markDone: (id: string) => Promise<void>;
}

const SharedInboxContext = createContext<SharedInboxContextType | null>(null);

const replaceItem = (items: ApiSharedReminder[], updated: ApiSharedReminder) =>
  items.map((item) => (item.id === updated.id ? updated : item));

export function SharedInboxProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: React.ReactNode;
}) {
  const [sent, setSent] = useState<ApiSharedReminder[]>([]);
  const [received, setReceived] = useState<ApiSharedReminder[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [resumeTick, setResumeTick] = useState(0);

  const refresh = useCallback(async () => {
    if (!enabled) {
      setSent([]);
      setReceived([]);
      setLoadError(null);
      setLoaded(true);
      return;
    }
    try {
      const [sentItems, receivedItems] = await Promise.all([
        listSharedReminders('sent'),
        listSharedReminders('received'),
      ]);
      setSent(sentItems);
      setReceived(receivedItems);
      setLoadError(null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load shared reminders');
    } finally {
      setLoaded(true);
    }
  }, [enabled]);

  useEffect(() => {
    refresh().catch(() => undefined);
    if (!enabled) return;
    const timer = setInterval(() => {
      refresh().catch(() => undefined);
    }, 12000);
    return () => clearInterval(timer);
  }, [enabled, refresh]);

  const apply = (updated: ApiSharedReminder) => {
    setSent((items) => replaceItem(items, updated));
    setReceived((items) => replaceItem(items, updated));
  };

  const accept = async (id: string) => {
    apply(await updateSharedReminderStatus(id, 'Accepted'));
  };

  const decline = async (id: string) => {
    apply(await updateSharedReminderStatus(id, 'Declined'));
  };

  const markDone = async (id: string) => {
    apply(await updateSharedReminderStatus(id, 'Done'));
  };

  const incoming = received.filter((item) => item.status === 'Sent');
  const incomingRef = useRef(incoming);
  incomingRef.current = incoming;
  const acceptRef = useRef(accept);
  const declineRef = useRef(decline);
  acceptRef.current = accept;
  declineRef.current = decline;

  const incomingKey = incoming.map((item) => item.id).join(',');
  const announcedRef = useRef(new Set<string>());

  useEffect(() => {
    if (!enabled || Platform.OS === 'web') return;

    const showOutside = (items: ApiSharedReminder[]) => {
      if (AppState.currentState === 'active') return;
      items.forEach((item) => {
        if (announcedRef.current.has(item.id)) return;
        announcedRef.current.add(item.id);
        presentSharedReminderNotification(item).catch(() => undefined);
      });
    };

    const hideInside = () => {
      announcedRef.current.clear();
      incomingRef.current.forEach((item) => {
        dismissSharedReminderNotification(item.id).catch(() => undefined);
      });
    };

    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        hideInside();
        setResumeTick((tick) => tick + 1);
        refresh().catch(() => undefined);
        return;
      }
      showOutside(incomingRef.current);
    });

    const response = Notifications.addNotificationResponseReceivedListener((event) => {
      const action = readSharedAction(event);
      if (!action) return;
      const run = action.action === 'accept' ? acceptRef.current : declineRef.current;
      run(action.id)
        .then(() => dismissSharedReminderNotification(action.id))
        .catch(() => undefined);
    });

    if (AppState.currentState !== 'active') showOutside(incomingRef.current);

    return () => {
      appState.remove();
      response.remove();
    };
  }, [enabled, incomingKey, refresh]);

  return (
    <SharedInboxContext.Provider
      value={{
        sent,
        received,
        incoming,
        loaded,
        loadError,
        refresh,
        resumeTick,
        accept,
        decline,
        markDone,
      }}
    >
      {children}
    </SharedInboxContext.Provider>
  );
}

export function useSharedInbox() {
  const context = useContext(SharedInboxContext);
  if (!context) throw new Error('useSharedInbox must be used within a SharedInboxProvider');
  return context;
}
