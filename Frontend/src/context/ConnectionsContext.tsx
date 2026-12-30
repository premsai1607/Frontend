import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppUser, ConnectionStatus } from '../types/reminder';
import { resolveAvatarUrl } from '../api/auth';
import {
  acceptFriendRequest,
  cancelFriendRequest,
  declineFriendRequest,
  FriendRequestItem,
  listFriendRequests,
  listFriends,
  PublicUser,
  removeFriend,
  searchPeople,
  sendFriendRequest,
} from '../api/connections';
import { normalizeUsername } from '../utils/username';

import { COLORS } from '../theme';
export const STORAGE_KEY = '@lifeos_connections_v1';

const PALETTE = [
  { color: '#0284C7', bg: '#E0F2FE' },
  { color: COLORS.violet, bg: COLORS.background },
  { color: '#EC4899', bg: '#FCE7F3' },
  { color: COLORS.warning, bg: COLORS.warningSoft },
  { color: '#0F766E', bg: '#CCFBF1' },
  { color: '#15803D', bg: COLORS.successSoft },
  { color: '#BE185D', bg: '#FCE7F3' },
  { color: COLORS.brand, bg: COLORS.brandSoft },
  { color: '#6D28D9', bg: '#EDE9FE' },
  { color: COLORS.danger, bg: COLORS.dangerSoft },
];

const colorsFor = (username: string) => {
  let hash = 0;
  for (const char of username) hash = (hash + char.charCodeAt(0)) % PALETTE.length;
  return PALETTE[hash];
};

export const toAppUser = (user: PublicUser, requestId?: string): AppUser => ({
  id: user.id,
  username: user.username,
  name: user.name,
  ...colorsFor(user.username),
  avatarUri: resolveAvatarUrl(user.avatarUrl),
  requestId,
});

const fromRequest = (request: FriendRequestItem) => toAppUser(request.user, request.id);

interface ConnectionsContextType {
  connections: AppUser[];
  incomingRequests: AppUser[];
  outgoingRequests: AppUser[];
  loaded: boolean;
  loadError: string | null;
  refresh: () => Promise<void>;
  getUser: (username: string) => AppUser | undefined;
  getStatus: (username: string) => ConnectionStatus;
  searchUsers: (query: string) => Promise<AppUser[]>;
  searchConnections: (query: string) => AppUser[];
  sendRequest: (username: string) => Promise<void>;
  cancelRequest: (username: string) => Promise<void>;
  acceptRequest: (username: string) => Promise<void>;
  declineRequest: (username: string) => Promise<void>;
  removeConnection: (username: string) => Promise<void>;
}

const ConnectionsContext = createContext<ConnectionsContextType | null>(null);

const matchesQuery = (user: AppUser, query: string) => {
  const q = normalizeUsername(query);
  if (!q) return true;
  return (
    user.username.includes(q) || user.name.toLowerCase().includes(query.trim().toLowerCase())
  );
};

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : 'Could not update friends';

export const ConnectionsProvider: React.FC<{
  currentUsername?: string;
  children: React.ReactNode;
}> = ({ currentUsername, children }) => {
  const [connections, setConnections] = useState<AppUser[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<AppUser[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<AppUser[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const incomingRef = useRef(incomingRequests);
  const outgoingRef = useRef(outgoingRequests);
  incomingRef.current = incomingRequests;
  outgoingRef.current = outgoingRequests;

  const refresh = useCallback(async () => {
    if (!currentUsername) {
      setConnections([]);
      setIncomingRequests([]);
      setOutgoingRequests([]);
      setLoadError(null);
      setLoaded(true);
      return;
    }

    try {
      const [friends, requests] = await Promise.all([listFriends(), listFriendRequests()]);
      setConnections(friends.map((user) => toAppUser(user)));
      setIncomingRequests(requests.incoming.map(fromRequest));
      setOutgoingRequests(requests.outgoing.map(fromRequest));
      setLoadError(null);
    } catch (error) {
      setLoadError(messageOf(error));
    } finally {
      setLoaded(true);
    }
  }, [currentUsername]);

  useEffect(() => {
    setLoaded(false);
    refresh().catch(() => undefined);
  }, [refresh]);

  const getUser = (username: string) =>
    [...connections, ...incomingRequests, ...outgoingRequests].find(
      (user) => user.username === username
    );

  const getStatus = (username: string): ConnectionStatus => {
    if (username === currentUsername) return 'self';
    if (connections.some((user) => user.username === username)) return 'connected';
    if (outgoingRequests.some((user) => user.username === username)) return 'outgoing';
    if (incomingRequests.some((user) => user.username === username)) return 'incoming';
    return 'none';
  };

  const searchUsers = useCallback(async (query: string) => {
    const users = await searchPeople(query);
    return users.map((user) => toAppUser(user));
  }, []);

  const searchConnections = (query: string) => connections.filter((user) => matchesQuery(user, query));

  const requestFor = (list: AppUser[], username: string) => {
    const person = list.find((user) => user.username === username);
    if (!person?.requestId) throw new Error('Friend request not found');
    return person;
  };

  const sendRequest = async (username: string) => {
    const created = await sendFriendRequest(username);
    const person = fromRequest(created);
    setOutgoingRequests((prev) => [
      person,
      ...prev.filter((user) => user.username !== person.username),
    ]);
  };

  const cancelRequest = async (username: string) => {
    const person = requestFor(outgoingRef.current, username);
    await cancelFriendRequest(person.requestId!);
    setOutgoingRequests((prev) => prev.filter((user) => user.username !== username));
  };

  const acceptRequest = async (username: string) => {
    const person = requestFor(incomingRef.current, username);
    const friend = await acceptFriendRequest(person.requestId!);
    const accepted = toAppUser(friend);
    setIncomingRequests((prev) => prev.filter((user) => user.username !== username));
    setOutgoingRequests((prev) => prev.filter((user) => user.username !== username));
    setConnections((prev) => [
      accepted,
      ...prev.filter((user) => user.username !== accepted.username),
    ]);
  };

  const declineRequest = async (username: string) => {
    const person = requestFor(incomingRef.current, username);
    await declineFriendRequest(person.requestId!);
    setIncomingRequests((prev) => prev.filter((user) => user.username !== username));
  };

  const removeConnection = async (username: string) => {
    await removeFriend(username);
    setConnections((prev) => prev.filter((user) => user.username !== username));
  };

  return (
    <ConnectionsContext.Provider
      value={{
        connections,
        incomingRequests,
        outgoingRequests,
        loaded,
        loadError,
        refresh,
        getUser,
        getStatus,
        searchUsers,
        searchConnections,
        sendRequest,
        cancelRequest,
        acceptRequest,
        declineRequest,
        removeConnection,
      }}
    >
      {children}
    </ConnectionsContext.Provider>
  );
};

export const useConnections = () => {
  const ctx = useContext(ConnectionsContext);
  if (!ctx) {
    throw new Error('useConnections must be used within a ConnectionsProvider');
  }
  return ctx;
};
