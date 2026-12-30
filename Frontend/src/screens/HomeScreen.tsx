import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Platform,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import AsyncStorage from '@react-native-async-storage/async-storage';
import SharedHubScreen from './SharedHubScreen';
import RemindersScreen from './RemindersScreen';
import AddReminderScreen from './AddReminderScreen';
import FriendsScreen from './FriendsScreen';
import ProfileScreen from './ProfileScreen';
import ProfileHeaderButton from '../components/ProfileHeaderButton';
import NotificationHeaderButton from '../components/NotificationHeaderButton';
import ReminderDetailsSheet from '../components/ReminderDetailsSheet';
import { useNotifications } from '../context/NotificationsContext';
import { useReminders } from '../context/ReminderContext';
import { useConnections } from '../context/ConnectionsContext';
import { useSharedInbox } from '../context/SharedInboxContext';
import { sharedReminderToItem } from '../utils/sharedReminderItem';
import { UserProfile, ReminderItem, MainTabType } from '../types/reminder';

import * as Haptics from 'expo-haptics';
import { COLORS, FONTS, GRADIENTS, PRIORITY_STYLES, TYPE, SHADOWS, DECOR } from '../theme';
const STORAGE_KEY = '@lifeos_home_reminders_v2';

const DEFAULT_HOME_REMINDERS: ReminderItem[] = [
  {
    id: '1',
    title: 'Pay BESCOM Electricity Bill ₹1,450',
    time: '5:00 PM',
    section: 'Today',
    category: 'Bills',
    categoryIcon: 'flash',
    categoryBg: COLORS.warningSoft,
    categoryColor: COLORS.warning,
    priority: 'High',
    priorityColor: COLORS.badge,
    completed: false,
    recurring: false,
    amount: '₹1,450',
  },
  {
    id: '2',
    title: 'Call Mom',
    time: '6:30 PM',
    section: 'Today',
    category: 'Personal',
    categoryIcon: 'heart-outline',
    categoryBg: '#FCE7F3',
    categoryColor: '#BE185D',
    priority: 'Medium',
    priorityColor: '#F59E0B',
    completed: false,
    recurring: true,
  },
  {
    id: '3',
    title: 'Send weekly report to Neha',
    time: '8:00 PM',
    section: 'Today',
    category: 'Work',
    categoryIcon: 'briefcase-outline',
    categoryBg: '#EDE9FE',
    categoryColor: '#6D28D9',
    priority: 'Medium',
    priorityColor: '#F59E0B',
    completed: false,
    recurring: false,
  },
  {
    id: '4',
    title: 'Recharge Jio ₹299',
    time: 'Yesterday, 9:00 AM',
    section: 'Today',
    category: 'Recharge',
    categoryIcon: 'phone-portrait-outline',
    categoryBg: '#E0F2FE',
    categoryColor: '#0284C7',
    priority: 'High',
    priorityColor: COLORS.badge,
    completed: false,
    recurring: false,
    amount: '₹299',
  },
  {
    id: '5',
    title: 'Buy organic milk & vegetables',
    time: 'Tomorrow, 7:30 AM',
    section: 'Tomorrow',
    category: 'Shopping',
    categoryIcon: 'cart-outline',
    categoryBg: COLORS.successSoft,
    categoryColor: '#15803D',
    priority: 'Low',
    priorityColor: '#10B981',
    completed: false,
    recurring: false,
  },
  {
    id: '6',
    title: 'Pay credit card bill',
    time: 'Tomorrow, 8:00 PM',
    section: 'Tomorrow',
    category: 'Bills',
    categoryIcon: 'card-outline',
    categoryBg: COLORS.warningSoft,
    categoryColor: COLORS.warning,
    priority: 'High',
    priorityColor: COLORS.badge,
    completed: false,
    recurring: false,
    amount: '₹4,800',
  },
];


interface HomeScreenProps {
  user: UserProfile;
  onSignOut: () => void;
  onUpdateUser: (user: UserProfile) => void;
  onDeleteAccount: () => void;
}

export default function HomeScreen({
  user,
  onSignOut,
  onUpdateUser,
  onDeleteAccount,
}: HomeScreenProps) {
  const [activeTab, setActiveTab] = useState<MainTabType>('home');
  const { incomingRequests } = useConnections();
  const { incoming, received, accept, decline, markDone } = useSharedInbox();
  const sharedCount = received.filter(
    (item) => item.status === 'Sent' || item.status === 'Accepted'
  ).length;
  const incomingReminder = incoming[0];
  const pageTurn = useRef(new Animated.Value(0)).current;
  const [turningPage, setTurningPage] = useState(false);

  const turnHeroPage = (direction: 'accept' | 'decline') => {
    if (!incomingReminder || turningPage) return;
    const reminderId = incomingReminder.id;
    setTurningPage(true);
    Animated.timing(pageTurn, {
      toValue: direction === 'accept' ? 1 : -1,
      duration: 460,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) {
        pageTurn.setValue(0);
        setTurningPage(false);
        return;
      }
      const run = direction === 'accept' ? accept(reminderId) : decline(reminderId);
      let saved = false;
      run
        .then(() => {
          saved = true;
          return refreshNotifications();
        })
        .catch((error: unknown) => {
          Alert.alert(
            direction === 'accept' ? 'Could not accept' : 'Could not decline',
            error instanceof Error ? error.message : 'Please try again.'
          );
        })
        .finally(() => {
          if (!saved) {
            pageTurn.setValue(0);
            setTurningPage(false);
            return;
          }
          pageTurn.setValue(direction === 'accept' ? -1 : 1);
          Animated.spring(pageTurn, {
            toValue: 0,
            useNativeDriver: true,
            friction: 8,
          }).start(() => setTurningPage(false));
        });
    });
  };

  const heroPageStyle = {
    transform: [
      {
        translateX: pageTurn.interpolate({
          inputRange: [-1, 0, 1],
          outputRange: [-420, 0, 420],
        }),
      },
      {
        rotate: pageTurn.interpolate({
          inputRange: [-1, 0, 1],
          outputRange: ['-12deg', '0deg', '12deg'],
        }),
      },
    ],
  };
  const [activeFilter, setActiveFilter] = useState<'today' | 'upcoming' | 'done'>('today');
  const {
    reminders,
    toggleComplete: handleToggleComplete,
    deleteReminder: handleDeleteReminder,
  } = useReminders();

  const allReminders = [...reminders, ...received.filter((item) => item.status !== 'Declined').map(sharedReminderToItem)].sort(
    (left, right) => new Date(left.dueAt ?? 0).getTime() - new Date(right.dueAt ?? 0).getTime()
  );

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ReminderItem | null>(null);
  const { refresh: refreshNotifications } = useNotifications();

  // Form (fallback)
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Bills');
  const [newTime, setNewTime] = useState('Today, 5:00 PM');
  const [newRecurring, setNewRecurring] = useState(false);

  useEffect(() => {
    refreshNotifications().catch(() => undefined);
  }, [activeTab, refreshNotifications]);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const isOverdue = (reminder: ReminderItem) =>
    !reminder.completed &&
    (reminder.dueAt
      ? new Date(reminder.dueAt).getTime() < startOfToday.getTime()
      : reminder.time.includes('Yesterday') || reminder.time.startsWith('Overdue'));

  const finishReminder = (reminder: ReminderItem) => {
    if (Platform.OS !== 'web' && !reminder.completed) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    }
    if (reminder.sharedId) {
      if (!reminder.completed) markDone(reminder.sharedId).catch(() => undefined);
      return;
    }
    handleToggleComplete(reminder.id);
  };

  const removeReminder = (reminder: ReminderItem) => {
    if (reminder.sharedId) return;
    handleDeleteReminder(reminder.id);
  };

  const todayCount = allReminders.filter(
    (reminder) => reminder.section === 'Today' && !reminder.completed && !isOverdue(reminder)
  ).length;
  const upcomingCount = allReminders.filter(
    (reminder) =>
      (reminder.section === 'Tomorrow' || reminder.section === 'This week' || reminder.section === 'Later') &&
      !reminder.completed
  ).length;
  const overdueCount = allReminders.filter(isOverdue).length;
  const doneCount = allReminders.filter((reminder) => reminder.completed).length;
  const totalTodayAndDone = todayCount + doneCount || 1;
  const progressRatio = doneCount / totalTodayAndDone;
  const nextUpcoming =
    allReminders.find((reminder) => !reminder.completed && reminder.section === 'Today' && !isOverdue(reminder)) ||
    allReminders.find((reminder) => !reminder.completed && !isOverdue(reminder));
  const nextReminder = nextUpcoming
    ? {
        title: nextUpcoming.sharedFrom ? `${nextUpcoming.title} from ${nextUpcoming.sharedFrom}` : nextUpcoming.title,
        time:
          nextUpcoming.section === 'Today'
            ? `Today at ${nextUpcoming.time}`
            : nextUpcoming.section === 'Tomorrow'
              ? `Tomorrow at ${nextUpcoming.time}`
              : nextUpcoming.time,
      }
    : { title: 'No pending reminders', time: 'All caught up!' };

  // "Today" puts anything overdue first, so missed bills are never hidden behind another tab.
  const displayedReminders =
    activeFilter === 'today'
      ? [
          ...allReminders.filter(isOverdue),
          ...allReminders.filter((r) => r.section === 'Today' && !r.completed && !isOverdue(r)),
        ]
      : allReminders.filter((r) => {
          if (activeFilter === 'upcoming') {
            return (r.section === 'Tomorrow' || r.section === 'This week' || r.section === 'Later') && !r.completed;
          }
          return r.completed;
        });
  const hasAnyReminders = allReminders.length > 0;
  const todayDone = allReminders.filter(
    (r) => r.completed && r.dueAt && new Date(r.dueAt).toDateString() === new Date().toDateString()
  ).length;
  const todayTotal = todayCount + todayDone;

  const now = new Date();
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const formattedDate = `${days[now.getDay()].slice(0, 3)}, ${now.getDate()} ${months[now.getMonth()]}`;

  const firstName = (user.name || user.username || 'there').trim().split(' ')[0];
  const hour = now.getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const showSavedReminder = (item: ReminderItem) => {
    const due = item.dueAt ? new Date(item.dueAt).getTime() : Date.now();
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    if (due < start.getTime() || item.section === 'Today') setActiveFilter('today');
    else setActiveFilter('upcoming');
    setActiveTab('home');
  };

  const renderReminderCard = (item: ReminderItem) => {
    const overdue = isOverdue(item);
    const showAmount = !!item.amount && !item.title.includes('₹');
    return (
      <TouchableOpacity
        key={item.id}
        style={[
          styles.reminderCard,
          overdue && styles.reminderCardOverdue,
          item.completed && styles.reminderCardDone,
        ]}
        onPress={() => setEditingItem(item)}
        activeOpacity={0.85}
      >
        <View style={[styles.categoryTile, { backgroundColor: item.categoryBg }]}>
          <Ionicons
            name={(item.categoryIcon as keyof typeof Ionicons.glyphMap) || 'flash'}
            size={19}
            color={item.categoryColor}
          />
        </View>

        <View style={styles.cardCenter}>
          <View style={styles.cardTitleRow}>
            <Text
              style={[styles.cardTitle, item.completed && styles.cardTitleDone]}
              numberOfLines={2}
            >
              {item.title}
            </Text>
            {showAmount && (
              <Text style={[styles.cardAmount, item.completed && styles.cardTitleDone]}>
                {item.amount}
              </Text>
            )}
          </View>

          <View style={styles.cardSubRow}>
            <Ionicons
              name={overdue ? 'alert-circle' : 'time-outline'}
              size={13}
              color={overdue ? COLORS.danger : COLORS.muted}
            />
            <Text style={[styles.cardTimeText, overdue && styles.cardTimeOverdue]}>
              {item.time.replace(/^Overdue, /, '')}
            </Text>
            <Text style={styles.metaDot}>·</Text>
            <Text style={[styles.categoryText, { color: item.categoryColor }]}>
              {item.category}
            </Text>
            {item.recurring && <Ionicons name="repeat" size={13} color={COLORS.muted} />}
            {item.priority === 'High' && !item.completed && !item.sharedId && (
              <View style={[styles.priorityTag, { backgroundColor: PRIORITY_STYLES.High.bg }]}>
                <Ionicons name="flag" size={10} color={PRIORITY_STYLES.High.color} />
                <Text style={[styles.priorityTagText, { color: PRIORITY_STYLES.High.color }]}>
                  High
                </Text>
              </View>
            )}
          </View>
          {!!item.sharedFrom && (
            <View style={styles.sharedFromRow}>
              <Ionicons name="paper-plane-outline" size={11} color={COLORS.brand} />
              <Text style={styles.sharedFromText}>From {item.sharedFrom}</Text>
            </View>
          )}
        </View>

        <TouchableOpacity
          style={[styles.checkboxCircle, item.completed && styles.checkboxCircleChecked]}
          onPress={() => finishReminder(item)}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: item.completed }}
          accessibilityLabel={`Mark ${item.title} as done`}
        >
          {item.completed && <Ionicons name="checkmark" size={14} color={COLORS.surface} />}
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  const UPCOMING_SECTIONS = ['Tomorrow', 'This week', 'Later'] as const;
  const reminderGroups: { title: string; alert?: boolean; items: ReminderItem[] }[] = (
    activeFilter === 'today'
      ? [
          { title: 'Overdue', alert: true, items: displayedReminders.filter(isOverdue) },
          { title: 'Today', items: displayedReminders.filter((r) => !isOverdue(r)) },
        ]
      : activeFilter === 'upcoming'
        ? UPCOMING_SECTIONS.map((section) => ({
            title: section,
            items: displayedReminders.filter((r) => r.section === section),
          }))
        : [{ title: 'Completed', items: displayedReminders }]
  ).filter((group) => group.items.length > 0);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeContainer}>
      <LinearGradient
        colors={GRADIENTS.backdrop}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.ambientBlobTopRight} pointerEvents="none" />
      <View style={styles.ambientBlobMidLeft} pointerEvents="none" />
      <View style={styles.ambientBlobBottomRight} pointerEvents="none" />

      {/* Router based on bottom activeTab */}
      {activeTab === 'friends' ? (
        <FriendsScreen user={user} onOpenProfile={() => setIsProfileModalOpen(true)} />
      ) : activeTab === 'shared' ? (
        <SharedHubScreen user={user} onOpenProfile={() => setIsProfileModalOpen(true)} />
      ) : activeTab === 'reminders' ? (
        <RemindersScreen user={user} onOpenProfile={() => setIsProfileModalOpen(true)} />
      ) : (
        /* HOME SCREEN FEED (Matching User Screenshot 1) */
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerText}>
              <Text style={styles.dateLabel}>
                {formattedDate} · {greeting}
              </Text>
              <Text style={styles.greetingTitle} numberOfLines={1}>
                Hi, {firstName}
              </Text>
            </View>

            <View style={styles.headerActionsGroup}>
              <NotificationHeaderButton />

              <ProfileHeaderButton
                user={user}
                onPress={() => setIsProfileModalOpen(true)}
              />
            </View>
          </View>

          {/* Hero Card */}
          <View style={styles.heroStage}>
          <Animated.View style={heroPageStyle}>
          <LinearGradient
            colors={GRADIENTS.brand}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <View style={styles.heroGlowOne} />
            <View style={styles.heroGlowTwo} />
            <Ionicons
              name={incomingReminder ? 'paper-plane' : 'notifications'}
              size={120}
              color="rgba(255,255,255,0.10)"
              style={styles.heroWatermark}
            />

            <View style={styles.heroCardInner}>
              <View style={styles.heroLeft}>
                {incomingReminder ? (
                  <>
                    <View style={styles.heroEyebrowRow}>
                      <Ionicons name="paper-plane" size={13} color="rgba(255,255,255,0.85)" />
                      <Text style={styles.heroEyebrow} numberOfLines={1}>
                        {incomingReminder.person.name} sent you a reminder
                      </Text>
                    </View>
                    <Text style={styles.heroCountTitle} numberOfLines={2}>
                      {incomingReminder.title}
                    </Text>
                    <Text style={styles.heroNextText}>
                      Due {new Date(incomingReminder.dueAt).toLocaleString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </Text>
                    <View style={styles.heroActions}>
                      <TouchableOpacity
                        style={styles.heroDecline}
                        onPress={() => turnHeroPage('decline')}
                        disabled={turningPage}
                        activeOpacity={0.85}
                      >
                        <Text style={styles.heroDeclineText}>Decline</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.heroAccept}
                        onPress={() => turnHeroPage('accept')}
                        disabled={turningPage}
                        activeOpacity={0.85}
                      >
                        <Ionicons name="checkmark" size={15} color={COLORS.brand} />
                        <Text style={styles.heroAcceptText}>Accept</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                ) : (
                  <>
                    <Text style={styles.heroEyebrow}>Your day</Text>
                    <Text style={styles.heroCountTitle}>
                      {todayCount === 0
                        ? overdueCount > 0
                          ? 'Catch up on overdue'
                          : 'All clear today'
                        : `${todayCount} left today`}
                    </Text>
                    <Text style={styles.heroNextText} numberOfLines={2}>
                      {nextUpcoming ? `Next: ${nextReminder.title} · ${nextReminder.time}` : 'Nothing else scheduled. Enjoy!'}
                    </Text>
                    {todayTotal > 0 && (
                      <View style={styles.progressBlock}>
                        <View style={styles.progressTrack}>
                          <View
                            style={[
                              styles.progressFill,
                              { width: `${Math.round((todayDone / todayTotal) * 100)}%` },
                            ]}
                          />
                        </View>
                        <Text style={styles.progressLabel}>
                          {todayDone} of {todayTotal} done today
                        </Text>
                      </View>
                    )}
                    <View style={styles.heroStatsRow}>
                      {(
                        [
                          ['Overdue', overdueCount, 'today', overdueCount > 0],
                          ['Upcoming', upcomingCount, 'upcoming', false],
                          ['Done', doneCount, 'done', false],
                        ] as const
                      ).map(([label, value, filter, alert]) => (
                        <TouchableOpacity
                          key={label}
                          style={[styles.heroStat, alert && styles.heroStatAlert]}
                          onPress={() => setActiveFilter(filter)}
                          activeOpacity={0.85}
                          accessibilityRole="button"
                          accessibilityLabel={`${value} ${label}`}
                        >
                          <Text style={styles.heroStatValue}>{value}</Text>
                          <Text style={styles.heroStatLabel}>{label}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </>
                )}
              </View>
            </View>
          </LinearGradient>
          </Animated.View>
          </View>

          {/* Quick capture */}
          <TouchableOpacity
            style={styles.quickAdd}
            onPress={() => setIsAddModalOpen(true)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Add a reminder"
            testID="quick-add"
          >
            <Ionicons name="create-outline" size={20} color={COLORS.brandLight} />
            <Text style={styles.quickAddText}>What do you need to remember?</Text>
            <LinearGradient
              colors={GRADIENTS.brand}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.quickAddButton}
            >
              <Ionicons name="add" size={18} color={COLORS.surface} />
            </LinearGradient>
          </TouchableOpacity>

          {/* Filter Pills */}
          <View style={styles.filterPillsRow}>
            {(
              [
                ['today', 'Today', todayCount + overdueCount],
                ['upcoming', 'Upcoming', upcomingCount],
                ['done', 'Done', doneCount],
              ] as const
            ).map(([key, label, count]) => {
              const active = activeFilter === key;
              return (
                <TouchableOpacity
                  key={key}
                  style={[styles.filterPill, active && styles.filterPillActive]}
                  onPress={() => setActiveFilter(key)}
                  activeOpacity={0.8}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>{label}</Text>
                  {count > 0 && (
                    <View
                      style={[
                        styles.filterCount,
                        active && styles.filterCountActive,
                        key === 'today' && overdueCount > 0 && styles.filterCountAlert,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterCountText,
                          (active || (key === 'today' && overdueCount > 0)) && styles.filterCountTextActive,
                        ]}
                      >
                        {count}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* List of Reminders */}
          {!hasAnyReminders ? (
            <View style={styles.welcomeCard}>
              <Text style={styles.welcomeTitle}>Welcome, {firstName}</Text>
              <Text style={styles.welcomeSub}>
                Never miss a bill, recharge or birthday again — and nudge friends so they don’t either.
              </Text>
              <TouchableOpacity
                style={styles.welcomeStep}
                onPress={() => setIsAddModalOpen(true)}
                activeOpacity={0.85}
              >
                <View style={[styles.welcomeIcon, { backgroundColor: COLORS.brandSoft }]}>
                  <Ionicons name="add" size={20} color={COLORS.brand} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.welcomeStepTitle}>Add your first reminder</Text>
                  <Text style={styles.welcomeStepSub}>A bill, a recharge, anything with a time</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={COLORS.lineStrong} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.welcomeStep}
                onPress={() => setActiveTab('friends')}
                activeOpacity={0.85}
              >
                <View style={[styles.welcomeIcon, { backgroundColor: COLORS.successSoft }]}>
                  <Ionicons name="person-add" size={18} color={COLORS.success} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.welcomeStepTitle}>Add a friend</Text>
                  <Text style={styles.welcomeStepSub}>Send each other reminders by @username</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={COLORS.lineStrong} />
              </TouchableOpacity>
            </View>
          ) : displayedReminders.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons
                name={activeFilter === 'done' ? 'checkbox-outline' : 'sunny-outline'}
                size={38}
                color="#8B5CF6"
              />
              <Text style={styles.emptyTitle}>
                {activeFilter === 'today'
                  ? 'Nothing left for today'
                  : activeFilter === 'upcoming'
                    ? 'Nothing coming up'
                    : 'Nothing finished yet'}
              </Text>
              <Text style={styles.emptySub}>
                {activeFilter === 'done'
                  ? 'Tick a reminder and it shows up here.'
                  : 'Tap + to plan something.'}
              </Text>
            </View>
          ) : (
            reminderGroups.map((group) => (
              <View key={group.title} style={styles.group}>
                <View style={styles.groupHeader}>
                  <Text style={[styles.groupTitle, group.alert && styles.groupTitleAlert]}>
                    {group.title}
                  </Text>
                  <Text style={styles.groupCount}>{group.items.length}</Text>
                </View>
                {group.items.map(renderReminderCard)}
              </View>
            ))
          )}
        </ScrollView>
      )}

      {/* Floating Action Button (+). Home has its own quick-add bar. */}
      {activeTab !== 'home' && (
      <TouchableOpacity
        style={styles.fabButton}
        onPress={() => setIsAddModalOpen(true)}
        testID="fab-add"
        accessibilityLabel="Add reminder"
        activeOpacity={0.85}
      >
        <LinearGradient
          colors={GRADIENTS.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.fabGradient}
        >
          <Ionicons name="add" size={28} color={COLORS.surface} />
        </LinearGradient>
      </TouchableOpacity>
      )}

      {/* Floating Glass Tab Bar */}
      <View style={styles.floatingTabBarWrap} pointerEvents="box-none">
        <View style={styles.glassBarContainer}>
          <BlurView
            intensity={Platform.OS === 'ios' ? 70 : 85}
            tint="light"
            experimentalBlurMethod={
              Platform.OS === 'android' ? 'dimezisBlurView' : undefined
            }
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.glassBarFrostOverlay} />

          {/* Tab 1: Home */}
          <TouchableOpacity
            style={styles.tabBtn}
            onPress={() => setActiveTab('home')}
            activeOpacity={0.7}
          >
            <View
              style={[
                styles.tabPillBox,
                activeTab === 'home' && styles.tabPillBoxActive,
              ]}
            >
              <Ionicons
                name={activeTab === 'home' ? 'home' : 'home-outline'}
                size={20}
                color={activeTab === 'home' ? COLORS.brand : COLORS.muted}
              />
              <Text
                style={[
                  styles.tabBtnLabel,
                  activeTab === 'home'
                    ? styles.tabBtnLabelActive
                    : styles.tabBtnLabelInactive,
                ]}
              >
                Home
              </Text>
            </View>
          </TouchableOpacity>

          {/* Tab 2: Reminders */}
          <TouchableOpacity
            style={styles.tabBtn}
            onPress={() => setActiveTab('reminders')}
            activeOpacity={0.7}
          >
            <View
              style={[
                styles.tabPillBox,
                activeTab === 'reminders' && styles.tabPillBoxActive,
              ]}
            >
              <Ionicons
                name={
                  activeTab === 'reminders'
                    ? 'checkbox'
                    : 'checkbox-outline'
                }
                size={20}
                color={activeTab === 'reminders' ? COLORS.brand : COLORS.muted}
              />
              <Text
                style={[
                  styles.tabBtnLabel,
                  activeTab === 'reminders'
                    ? styles.tabBtnLabelActive
                    : styles.tabBtnLabelInactive,
                ]}
              >
                Reminders
              </Text>
            </View>
          </TouchableOpacity>

          {/* Tab 3: Shared */}
          <TouchableOpacity
            style={styles.tabBtn}
            onPress={() => setActiveTab('shared')}
            activeOpacity={0.7}
          >
            <View
              style={[
                styles.tabPillBox,
                activeTab === 'shared' && styles.tabPillBoxActive,
              ]}
            >
              <View style={styles.sharedIconWrapper}>
                <Ionicons
                  name={activeTab === 'shared' ? 'people' : 'people-outline'}
                  size={20}
                  color={activeTab === 'shared' ? COLORS.brand : COLORS.muted}
                />
                {sharedCount > 0 && (
                  <View style={styles.sharedBadge}>
                    <Text style={styles.sharedBadgeText}>{sharedCount}</Text>
                  </View>
                )}
              </View>
              <Text
                style={[
                  styles.tabBtnLabel,
                  activeTab === 'shared'
                    ? styles.tabBtnLabelActive
                    : styles.tabBtnLabelInactive,
                ]}
              >
                Shared
              </Text>
            </View>
          </TouchableOpacity>

          {/* Tab 4: Friends */}
          <TouchableOpacity
            style={styles.tabBtn}
            onPress={() => setActiveTab('friends')}
            activeOpacity={0.7}
          >
            <View
              style={[
                styles.tabPillBox,
                activeTab === 'friends' && styles.tabPillBoxActive,
              ]}
            >
              <View style={styles.sharedIconWrapper}>
                <Ionicons
                  name={activeTab === 'friends' ? 'person-add' : 'person-add-outline'}
                  size={20}
                  color={activeTab === 'friends' ? COLORS.brand : COLORS.muted}
                />
                {incomingRequests.length > 0 && (
                  <View style={styles.sharedBadge}>
                    <Text style={styles.sharedBadgeText}>
                      {incomingRequests.length}
                    </Text>
                  </View>
                )}
              </View>
              <Text
                style={[
                  styles.tabBtnLabel,
                  activeTab === 'friends'
                    ? styles.tabBtnLabelActive
                    : styles.tabBtnLabelInactive,
                ]}
              >
                Friends
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>

      {/* Add Reminder Modal / Screen */}
      <Modal
        visible={isAddModalOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setIsAddModalOpen(false)}
      >
        <AddReminderScreen
          onClose={() => setIsAddModalOpen(false)}
          onSave={showSavedReminder}
          user={user}
          onOpenProfile={() => setIsProfileModalOpen(true)}
        />
      </Modal>

      {/* Details Modal */}
      {editingItem && (
        <ReminderDetailsSheet
          item={editingItem}
          onClose={() => setEditingItem(null)}
          onDelete={() => {
            removeReminder(editingItem);
            setEditingItem(null);
          }}
          onToggleComplete={() => {
            finishReminder(editingItem);
            setEditingItem(null);
          }}
        />
      )}

      {/* Profile Page */}
      <Modal
        visible={isProfileModalOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setIsProfileModalOpen(false)}
      >
        <ProfileScreen
          user={user}
          onClose={() => setIsProfileModalOpen(false)}
          onUpdateUser={onUpdateUser}
          onSignOut={() => {
            setIsProfileModalOpen(false);
            onSignOut();
          }}
          onDeleteAccount={() => {
            setIsProfileModalOpen(false);
            onDeleteAccount();
          }}
        />
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 130,
  },
  ambientBlobTopRight: {
    ...DECOR.blobViolet,
  },
  ambientBlobMidLeft: {
    ...DECOR.blobCyan,
  },
  ambientBlobBottomRight: {
    ...DECOR.blobPurple,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
    marginTop: 4,
  },
  headerText: {
    flex: 1,
    marginRight: 12,
  },
  dateLabel: {
    fontSize: 13,
    fontFamily: FONTS.semibold,
    color: COLORS.muted,
    marginBottom: 4,
  },
  greetingTitle: {
    fontSize: 28,
    fontFamily: FONTS.extrabold,
    color: COLORS.inkStrong,
    letterSpacing: -0.6,
  },
  headerActionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroStage: {
    marginBottom: 20,
    ...(Platform.OS === 'web' ? { perspective: 1200 } : {}),
  },
  heroCard: {
    borderRadius: 28,
    padding: 18,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 8,
  },
  heroGlowOne: {
    position: 'absolute',
    top: -30,
    right: -20,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  heroGlowTwo: {
    position: 'absolute',
    bottom: -40,
    left: '20%',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  heroCardInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroLeft: {
    flex: 1,
    paddingRight: 10,
  },
  heroEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  heroEyebrow: {
    fontSize: 12.5,
    fontFamily: FONTS.semibold,
    color: 'rgba(255, 255, 255, 0.85)',
    letterSpacing: 0.2,
    marginBottom: 2,
  },
  heroWatermark: {
    position: 'absolute',
    top: -14,
    right: -18,
    transform: [{ rotate: '-14deg' }],
  },
  heroStatsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
  heroStat: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  heroStatAlert: {
    backgroundColor: 'rgba(239, 68, 68, 0.85)',
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  heroStatValue: {
    fontSize: 20,
    fontFamily: FONTS.extrabold,
    color: COLORS.surface,
    letterSpacing: -0.3,
  },
  heroStatLabel: {
    fontSize: 11.5,
    fontFamily: FONTS.semibold,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 1,
  },
  quickAdd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 8,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: COLORS.brandSoft,
    ...SHADOWS.card,
  },
  quickAddText: {
    flex: 1,
    fontSize: 14.5,
    fontFamily: FONTS.medium,
    color: COLORS.muted,
  },
  quickAddButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  group: {
    marginBottom: 6,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
    marginTop: 4,
    paddingHorizontal: 4,
  },
  groupTitle: {
    ...TYPE.label,
  },
  groupTitleAlert: {
    color: COLORS.danger,
  },
  groupCount: {
    fontSize: 12,
    fontFamily: FONTS.semibold,
    color: COLORS.textSecondary,
  },
  categoryTile: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  metaDot: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.lineStrong,
  },
  sharedFromRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  progressBlock: {
    marginTop: 16,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    overflow: 'hidden',
  },
  progressFill: {
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.surface,
  },
  progressLabel: {
    fontSize: 12,
    fontFamily: FONTS.semibold,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 6,
  },
  heroCountTitle: {
    fontSize: 24,
    fontFamily: FONTS.extrabold,
    color: COLORS.surface,
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  heroNextText: {
    fontSize: 13,
    fontFamily: FONTS.medium,
    color: 'rgba(255, 255, 255, 0.88)',
    lineHeight: 18,
  },
  heroActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  heroDecline: {
    borderRadius: 14,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  heroDeclineText: {
    fontSize: 13,
    fontFamily: FONTS.extrabold,
    color: COLORS.surface,
  },
  heroAccept: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 14,
    minHeight: 44,
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: COLORS.surface,
  },
  heroAcceptText: {
    fontSize: 13,
    fontFamily: FONTS.extrabold,
    color: COLORS.brand,
  },
  filterPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 18,
    padding: 4,
    borderRadius: 18,
    backgroundColor: 'rgba(226, 232, 240, 0.6)',
  },
  filterPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    borderRadius: 14,
  },
  filterCount: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterCountActive: {
    backgroundColor: COLORS.brand,
  },
  filterCountAlert: {
    backgroundColor: COLORS.badge,
  },
  filterCountText: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: COLORS.textSecondary,
  },
  filterCountTextActive: {
    color: COLORS.surface,
  },
  welcomeCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 20,
    gap: 4,
    ...SHADOWS.card,
  },
  welcomeTitle: {
    fontSize: 19,
    fontFamily: FONTS.extrabold,
    color: COLORS.ink,
  },
  welcomeSub: {
    fontSize: 13.5,
    fontFamily: FONTS.medium,
    color: COLORS.muted,
    lineHeight: 20,
    marginBottom: 10,
  },
  welcomeStep: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.lineSoft,
  },
  welcomeIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeStepTitle: {
    fontSize: 14.5,
    fontFamily: FONTS.bold,
    color: COLORS.ink,
  },
  welcomeStepSub: {
    fontSize: 12.5,
    fontFamily: FONTS.medium,
    color: COLORS.muted,
    marginTop: 1,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  cardAmount: {
    fontSize: 15,
    fontFamily: FONTS.extrabold,
    color: COLORS.ink,
  },
  priorityTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    marginLeft: 4,
  },
  priorityTagText: {
    fontSize: 10.5,
    fontFamily: FONTS.bold,
  },
  reminderCardOverdue: {
    borderColor: '#FECACA',
    backgroundColor: '#FFFBFB',
  },
  filterPillActive: {
    backgroundColor: COLORS.surface,
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  filterPillText: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.muted,
  },
  filterPillTextActive: {
    color: COLORS.brand,
    fontFamily: FONTS.extrabold,
  },
  reminderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 10,
    ...SHADOWS.card,
  },
  reminderCardDone: {
    backgroundColor: 'rgba(248, 250, 252, 0.7)',
    opacity: 0.7,
  },
  checkboxCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  checkboxCircleChecked: {
    backgroundColor: COLORS.brand,
    borderColor: COLORS.brand,
  },
  cardCenter: {
    flex: 1,
  },
  cardTitle: {
    flex: 1,
    fontSize: 15,
    fontFamily: FONTS.extrabold,
    color: COLORS.inkStrong,
    lineHeight: 20,
    marginBottom: 4,
  },
  cardTitleDone: {
    textDecorationLine: 'line-through',
    color: COLORS.muted,
  },
  sharedFromText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.brand,
  },
  cardSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
  cardTimeText: {
    fontSize: 12,
    fontFamily: FONTS.semibold,
    color: COLORS.muted,
  },
  cardTimeOverdue: {
    color: COLORS.danger,
    fontFamily: FONTS.bold,
  },
  categoryText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
  },
  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: FONTS.extrabold,
    color: COLORS.inkStrong,
    marginTop: 10,
  },
  emptySub: {
    fontSize: 13,
    fontFamily: FONTS.semibold,
    color: COLORS.muted,
    marginTop: 4,
  },
  fabButton: {
    position: 'absolute',
    bottom: 92,
    right: 22,
    width: 54,
    height: 54,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: COLORS.brandLight,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.38,
    shadowRadius: 14,
    elevation: 8,
    zIndex: 998,
  },
  fabGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingTabBarWrap: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 999,
  },
  glassBarContainer: {
    width: '100%',
    maxWidth: 440,
    height: 64,
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    backgroundColor: Platform.OS === 'web' ? 'rgba(255, 255, 255, 0.8)' : 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 12,
    ...(Platform.OS === 'web'
      ? {
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          boxShadow: '0 12px 32px rgba(79, 70, 229, 0.16)',
        }
      : {
          shadowColor: COLORS.brand,
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.18,
          shadowRadius: 18,
          elevation: 10,
        }),
  },
  glassBarFrostOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  tabPillBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 16,
    gap: 2,
  },
  tabPillBoxActive: {
    backgroundColor: 'rgba(79, 70, 229, 0.12)',
  },
  tabBtnLabel: {
    fontSize: 11,
    fontFamily: FONTS.regular,
    letterSpacing: 0.2,
  },
  tabBtnLabelActive: {
    color: COLORS.brand,
    fontFamily: FONTS.extrabold,
  },
  tabBtnLabelInactive: {
    color: COLORS.muted,
    fontFamily: FONTS.semibold,
  },
  sharedIconWrapper: {
    position: 'relative',
  },
  sharedBadge: {
    position: 'absolute',
    top: -5,
    right: -8,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.badge,
    borderWidth: 1.5,
    borderColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  sharedBadgeText: {
    color: COLORS.surface,
    fontSize: 9,
    fontFamily: FONTS.extrabold,
  },
  modalFieldLabel: {
    ...TYPE.label,
    marginBottom: 6,
    marginTop: 8,
  },
  modalInput: {
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: FONTS.semibold,
    color: COLORS.inkStrong,
    marginBottom: 6,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  chipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  chipText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.muted,
  },
  recurringRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 10,
  },
  recurringLabel: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.inkStrong,
  },
  createBtn: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 14,
    marginBottom: 10,
  },
  createBtnGradient: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  createBtnText: {
    fontSize: 14,
    fontFamily: FONTS.extrabold,
    color: COLORS.surface,
  },
});

