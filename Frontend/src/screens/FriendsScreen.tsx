import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  Platform,
  Image,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useConnections } from '../context/ConnectionsContext';
import { AppUser, UserProfile } from '../types/reminder';
import ProfileHeaderButton from '../components/ProfileHeaderButton';
import NotificationHeaderButton from '../components/NotificationHeaderButton';
import UserSafetySheet from '../components/UserSafetySheet';

import { COLORS, FONTS, GRADIENTS, TYPE, DECOR } from '../theme';
export default function FriendsScreen({
  user,
  onOpenProfile,
}: {
  user: UserProfile;
  onOpenProfile: () => void;
}) {
  const {
    connections,
    incomingRequests,
    outgoingRequests,
    getStatus,
    searchUsers,
    sendRequest,
    cancelRequest,
    acceptRequest,
    declineRequest,
    removeConnection,
    refresh,
    loaded,
    loadError,
  } = useConnections();

  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [results, setResults] = useState<AppUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [busyUser, setBusyUser] = useState<string | null>(null);
  // The person whose Report / Block / Remove options are open.
  const [safetyUser, setSafetyUser] = useState<{ user: AppUser; isFriend: boolean } | null>(null);

  const isSearching = query.trim().length > 0;

  useEffect(() => {
    refresh().catch(() => undefined);
  }, [refresh]);

  useEffect(() => {
    const q = query.trim();
    // The server needs at least 2 characters (after any leading @) to search.
    if (q.replace(/^@+/, '').length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);
    const handle = setTimeout(() => {
      searchUsers(q)
        .then((users) => {
          if (!cancelled) setResults(users);
        })
        .catch(() => {
          if (!cancelled) setResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [query, searchUsers]);

  const run = async (username: string, action: () => Promise<void>) => {
    if (busyUser) return;
    setBusyUser(username);
    try {
      await action();
    } catch (error) {
      Alert.alert(
        'Friends',
        error instanceof Error ? error.message : 'Could not update friends'
      );
    } finally {
      setBusyUser(null);
    }
  };

  const handleRemove = (user: AppUser) => {
    Alert.alert(
      'Remove friend?',
      `@${user.username} won't be able to receive reminders from you.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            run(user.username, () => removeConnection(user.username)).catch(() => undefined);
          },
        },
      ]
    );
  };

  const renderAvatar = (user: AppUser) =>
    user.avatarUri ? (
      <Image source={{ uri: user.avatarUri }} style={styles.avatar} />
    ) : (
      <View style={[styles.avatar, { backgroundColor: user.bg }]}>
        <Text style={[styles.avatarText, { color: user.color }]}>
          {user.name.charAt(0).toUpperCase()}
        </Text>
      </View>
    );

  const renderUserInfo = (user: AppUser) => (
    <View style={styles.userInfo}>
      <Text style={styles.userName} numberOfLines={1}>
        {user.name}
      </Text>
      <Text style={styles.userHandle} numberOfLines={1}>
        @{user.username}
      </Text>
    </View>
  );

  const renderSearchAction = (user: AppUser) => {
    const status = getStatus(user.username);

    if (status === 'connected') {
      return (
        <View style={[styles.actionPill, styles.actionPillMuted]}>
          <Ionicons name="checkmark" size={14} color={COLORS.success} />
          <Text style={[styles.actionPillText, { color: COLORS.success }]}>
            Friends
          </Text>
        </View>
      );
    }
    if (status === 'outgoing') {
      return (
        <TouchableOpacity
          style={[styles.actionPill, styles.actionPillMuted]}
          onPress={() => run(user.username, () => cancelRequest(user.username))}
          activeOpacity={0.8}
        >
          <Ionicons name="time-outline" size={14} color={COLORS.muted} />
          <Text style={[styles.actionPillText, { color: COLORS.muted }]}>
            Requested
          </Text>
        </TouchableOpacity>
      );
    }
    if (status === 'incoming') {
      return (
        <TouchableOpacity
          style={[styles.actionPill, styles.actionPillPrimary]}
          onPress={() => run(user.username, () => acceptRequest(user.username))}
          activeOpacity={0.8}
        >
          <Ionicons name="checkmark" size={14} color={COLORS.surface} />
          <Text style={[styles.actionPillText, { color: COLORS.surface }]}>
            Accept
          </Text>
        </TouchableOpacity>
      );
    }
    return (
      <TouchableOpacity
        style={[styles.actionPill, styles.actionPillPrimary]}
        onPress={() => run(user.username, () => sendRequest(user.username))}
        activeOpacity={0.8}
      >
        <Ionicons name="person-add" size={13} color={COLORS.surface} />
        <Text style={[styles.actionPillText, { color: COLORS.surface }]}>Add</Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <LinearGradient
        colors={GRADIENTS.backdrop}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.ambientCircleIndigo} pointerEvents="none" />
      <View style={styles.ambientCircleCyan} pointerEvents="none" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerRow}>
          <View style={styles.headerTextGroup}>
            <Text style={styles.headerTitle}>Friends</Text>
            <Text style={styles.headerSubtitle}>
              Add friends by @username to send them reminders
            </Text>
          </View>
          <View style={styles.headerActions}>
            <NotificationHeaderButton />
            <ProfileHeaderButton user={user} onPress={onOpenProfile} />
          </View>
        </View>

        <View
          style={[styles.searchBox, searchFocused && styles.searchBoxFocused]}
        >
          <Ionicons
            name="search"
            size={18}
            color={searchFocused ? COLORS.brand : COLORS.muted}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Search @username or name"
            placeholderTextColor={COLORS.faint}
            value={query}
            onChangeText={setQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {isSearching && (
            <TouchableOpacity onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={18} color={COLORS.faint} />
            </TouchableOpacity>
          )}
        </View>

        {isSearching ? (
          <>
            <Text style={styles.sectionTitle}>Search results</Text>
            {searching ? (
              <ActivityIndicator color={COLORS.brand} style={styles.loader} />
            ) : results.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="person-outline" size={28} color={COLORS.brandLight} />
                {query.trim().replace(/^@+/, '').length < 2 ? (
                  <Text style={styles.emptySub}>Type at least 2 characters to search.</Text>
                ) : (
                  <>
                    <Text style={styles.emptyTitle}>No users found</Text>
                    <Text style={styles.emptySub}>
                      Check the spelling of the @username.
                    </Text>
                  </>
                )}
              </View>
            ) : (
              <View style={styles.listCard}>
                {results.map((user, index) => (
                  <View
                    key={user.username}
                    style={[styles.row, index > 0 && styles.rowDivider]}
                  >
                    {renderAvatar(user)}
                    {renderUserInfo(user)}
                    {renderSearchAction(user)}
                  </View>
                ))}
              </View>
            )}
          </>
        ) : (
          <>
            {incomingRequests.length > 0 && (
              <>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Friend requests</Text>
                  <View style={styles.countBadge}>
                    <Text style={styles.countBadgeText}>
                      {incomingRequests.length}
                    </Text>
                  </View>
                </View>
                <View style={styles.listCard}>
                  {incomingRequests.map((user, index) => (
                    <View
                      key={user.username}
                      style={[styles.row, index > 0 && styles.rowDivider]}
                    >
                      {renderAvatar(user)}
                      {renderUserInfo(user)}
                      <TouchableOpacity
                        onPress={() => setSafetyUser({ user, isFriend: false })}
                        hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                        accessibilityLabel={`More options for @${user.username}`}
                        style={styles.moreBtn}
                      >
                        <Ionicons name="ellipsis-vertical" size={16} color={COLORS.faint} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.iconBtnDecline}
                        onPress={() => run(user.username, () => declineRequest(user.username))}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="close" size={18} color={COLORS.badge} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.actionPill, styles.actionPillPrimary]}
                        onPress={() => run(user.username, () => acceptRequest(user.username))}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="checkmark" size={14} color={COLORS.surface} />
                        <Text style={[styles.actionPillText, { color: COLORS.surface }]}>
                          Accept
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              </>
            )}

            {outgoingRequests.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Sent requests</Text>
                <View style={styles.listCard}>
                  {outgoingRequests.map((user, index) => (
                    <View
                      key={user.username}
                      style={[styles.row, index > 0 && styles.rowDivider]}
                    >
                      {renderAvatar(user)}
                      {renderUserInfo(user)}
                      <TouchableOpacity
                        style={[styles.actionPill, styles.actionPillMuted]}
                        onPress={() => run(user.username, () => cancelRequest(user.username))}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.actionPillText, { color: COLORS.muted }]}>
                          Cancel
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              </>
            )}

            {loadError ? (
              <View style={styles.emptyCard}>
                <Ionicons name="cloud-offline-outline" size={28} color={COLORS.brandLight} />
                <Text style={styles.emptyTitle}>Could not load friends</Text>
                <Text style={styles.emptySub}>{loadError}</Text>
              </View>
            ) : null}

            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>My friends</Text>
              <Text style={styles.sectionCount}>{connections.length}</Text>
            </View>
            {!loaded ? (
              <ActivityIndicator color={COLORS.brand} style={styles.loader} />
            ) : connections.length === 0 && !loadError ? (
              <View style={styles.emptyCard}>
                <Ionicons name="people-outline" size={28} color={COLORS.brandLight} />
                <Text style={styles.emptyTitle}>No friends yet</Text>
                <Text style={styles.emptySub}>
                  Search a @username above and send an add request.
                </Text>
              </View>
            ) : (
              <View style={styles.listCard}>
                {connections.map((user, index) => (
                  <View
                    key={user.username}
                    style={[styles.row, index > 0 && styles.rowDivider]}
                  >
                    {renderAvatar(user)}
                    {renderUserInfo(user)}
                    <TouchableOpacity
                      onPress={() => setSafetyUser({ user, isFriend: true })}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      accessibilityLabel={`More options for @${user.username}`}
                    >
                      <Ionicons
                        name="ellipsis-horizontal"
                        size={18}
                        color={COLORS.faint}
                      />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>

      <UserSafetySheet
        person={safetyUser?.user ?? null}
        onRemoveFriend={safetyUser?.isFriend ? handleRemove : undefined}
        onClose={() => setSafetyUser(null)}
        onChanged={() => {
          refresh().catch(() => undefined);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  moreBtn: {
    paddingHorizontal: 4,
    marginRight: 4,
  },
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.brandSoft,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 110,
  },
  ambientCircleIndigo: {
    ...DECOR.blobViolet,
  },
  ambientCircleCyan: {
    ...DECOR.blobCyan,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginVertical: 14,
  },
  headerTextGroup: {
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: FONTS.extrabold,
    color: COLORS.ink,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 13,
    fontFamily: FONTS.semibold,
    color: COLORS.muted,
    marginTop: 2,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 14,
    height: 48,
    marginBottom: 18,
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
  },
  searchBoxFocused: {
    borderColor: COLORS.brandLight,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: FONTS.semibold,
    color: COLORS.ink,
    paddingVertical: 0,
    ...(Platform.OS === 'web' ? { outlineStyle: 'none' as any } : {}),
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    ...TYPE.label,
    marginBottom: 8,
    marginLeft: 4,
  },
  sectionCount: {
    fontSize: 12,
    fontFamily: FONTS.extrabold,
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  countBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.badge,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    marginBottom: 8,
  },
  countBadgeText: {
    color: COLORS.surface,
    fontSize: 10,
    fontFamily: FONTS.extrabold,
  },
  listCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 14,
    marginBottom: 18,
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 10,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: COLORS.brandSoft,
  },
  loader: {
    marginVertical: 24,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarText: {
    fontSize: 16,
    fontFamily: FONTS.extrabold,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 14,
    fontFamily: FONTS.extrabold,
    color: COLORS.ink,
  },
  userHandle: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.brandLight,
    marginTop: 2,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
  },
  actionPillPrimary: {
    backgroundColor: COLORS.brand,
  },
  actionPillMuted: {
    backgroundColor: COLORS.lineSoft,
  },
  actionPillText: {
    fontSize: 12,
    fontFamily: FONTS.extrabold,
  },
  iconBtnDecline: {
    width: 32,
    height: 32,
    borderRadius: 12,
    backgroundColor: COLORS.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    padding: 28,
    alignItems: 'center',
    marginBottom: 18,
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: FONTS.extrabold,
    color: COLORS.ink,
    marginTop: 10,
  },
  emptySub: {
    fontSize: 13,
    fontFamily: FONTS.medium,
    color: COLORS.muted,
    marginTop: 4,
    textAlign: 'center',
  },
});
