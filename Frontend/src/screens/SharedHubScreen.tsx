import React, { useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Linking,
  Alert,
  Image,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { toAppUser } from "../context/ConnectionsContext";
import { useSharedInbox } from "../context/SharedInboxContext";
import { UserProfile } from "../types/reminder";
import ProfileHeaderButton from "../components/ProfileHeaderButton";
import NotificationHeaderButton from "../components/NotificationHeaderButton";
import {
  ApiSharedReminder,
  remindSharedReminder,
} from "../api/sharedReminders";

import { COLORS, FONTS, GRADIENTS, DECOR } from "../theme";
export interface SharedReminderItem {
  id: string;
  recipientName: string;
  recipientUsername: string;
  title: string;
  dueTime: string;
  status: "Sent" | "Accepted" | "Declined" | "Done";
  initialColor: string;
  initialBg: string;
  avatarUri?: string;
}

const startOfDay = (offsetDays: number) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offsetDays);
  return date;
};

const formatDateLabel = (date: Date) => {
  const day = date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
  });
  if (date >= startOfDay(0) && date < startOfDay(1)) return `Today, ${day}`;
  if (date >= startOfDay(1) && date < startOfDay(2)) return `Tomorrow, ${day}`;
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
};

const formatTimeLabel = (date: Date) =>
  date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

const formatDue = (value: string | Date) => {
  const date = value instanceof Date ? value : new Date(value);
  return `${formatDateLabel(date)}, ${formatTimeLabel(date)}`;
};

const toSharedItem = (reminder: ApiSharedReminder): SharedReminderItem => {
  const person = toAppUser(reminder.person);
  return {
    id: reminder.id,
    recipientName: person.name,
    recipientUsername: person.username,
    title: reminder.title,
    dueTime: formatDue(reminder.dueAt),
    status: reminder.status,
    initialColor: person.color,
    initialBg: person.bg,
    avatarUri: person.avatarUri,
  };
};

export default function SharedHubScreen({
  user,
  onOpenProfile,
}: {
  user: UserProfile;
  onOpenProfile: () => void;
}) {
  const [activeSegment, setActiveSegment] = useState<"sent" | "received">(
    "received",
  );
  const { sent, received, loaded, loadError, accept, decline, markDone } =
    useSharedInbox();
  const sentList = sent.map(toSharedItem);
  const receivedList = received.map(toSharedItem);

  const handleMarkDone = (id: string) => {
    markDone(id).catch((error) => {
      Alert.alert(
        "Could not update",
        error instanceof Error
          ? error.message
          : "Could not mark this reminder done",
      );
    });
  };

  const handleAccept = (id: string) => {
    accept(id).catch((error) => {
      Alert.alert(
        "Could not accept",
        error instanceof Error
          ? error.message
          : "Could not accept this reminder",
      );
    });
  };

  const handleDecline = (id: string) => {
    decline(id).catch((error) => {
      Alert.alert(
        "Could not decline",
        error instanceof Error
          ? error.message
          : "Could not decline this reminder",
      );
    });
  };

  const handleOpenWhatsApp = (item: SharedReminderItem) => {
    const message = `Hi ${item.recipientName}!\n\nReminder:\n${item.title}\nDue: ${item.dueTime}`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    Linking.openURL(waUrl).catch(() => {
      Alert.alert(
        "WhatsApp not available",
        "Could not open WhatsApp on this device.",
      );
    });
  };

  const handleRemind = (item: SharedReminderItem) => {
    remindSharedReminder(item.id)
      .then(() => {
        Alert.alert(
          "Reminder sent",
          `@${item.recipientUsername} was reminded about "${item.title}".`,
        );
      })
      .catch((error) => {
        Alert.alert(
          "Could not remind",
          error instanceof Error
            ? error.message
            : "Could not send the reminder",
        );
      });
  };

  const renderStatusChip = (status: string, received: boolean) => {
    let chipStyle = styles.chipSent;
    let textStyle = styles.chipTextSent;

    if (status === "Accepted") {
      chipStyle = styles.chipAccepted;
      textStyle = styles.chipTextAccepted;
    } else if (status === "Declined") {
      chipStyle = styles.chipDeclined;
      textStyle = styles.chipTextDeclined;
    } else if (status === "Done") {
      chipStyle = styles.chipDone;
      textStyle = styles.chipTextDone;
    }

    return (
      <View style={[styles.statusChipBase, chipStyle]}>
        <Text style={[styles.statusChipTextBase, textStyle]}>
          {status === "Sent" ? (received ? "New" : "Waiting") : status}
        </Text>
      </View>
    );
  };

  const list = activeSegment === "sent" ? sentList : receivedList;

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.safeArea}>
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
      >
        <View style={styles.headerRow}>
          <View style={styles.headerTextGroup}>
            <Text style={styles.headerTitle}>Shared</Text>
            <Text style={styles.headerSubtitle}>
              Reminders between you and friends
            </Text>
          </View>
          <View style={styles.headerActions}>
            <NotificationHeaderButton />
            <ProfileHeaderButton user={user} onPress={onOpenProfile} />
          </View>
        </View>

        <View style={styles.segmentContainer}>
          <TouchableOpacity
            style={[
              styles.segmentTab,
              activeSegment === "received" && styles.segmentTabActive,
            ]}
            onPress={() => setActiveSegment("received")}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.segmentLabel,
                activeSegment === "received" && styles.segmentLabelActive,
              ]}
            >
              Received {receivedList.length}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.segmentTab,
              activeSegment === "sent" && styles.segmentTabActive,
            ]}
            onPress={() => setActiveSegment("sent")}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.segmentLabel,
                activeSegment === "sent" && styles.segmentLabelActive,
              ]}
            >
              Sent {sentList.length}
            </Text>
          </TouchableOpacity>
        </View>

        {!loaded ? (
          <ActivityIndicator color={COLORS.brand} style={styles.loader} />
        ) : loadError ? (
          <View style={styles.emptyStateCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons
                name="cloud-offline-outline"
                size={32}
                color={COLORS.brandLight}
              />
            </View>
            <Text style={styles.emptyStateTitle}>Could not load reminders</Text>
            <Text style={styles.emptyStateSubtitle}>{loadError}</Text>
          </View>
        ) : list.length === 0 ? (
          <View style={styles.emptyStateCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons
                name={
                  activeSegment === "sent"
                    ? "paper-plane-outline"
                    : "mail-open-outline"
                }
                size={32}
                color={COLORS.brandLight}
              />
            </View>
            <Text style={styles.emptyStateTitle}>
              {activeSegment === "sent"
                ? "No reminders sent"
                : "Nothing received yet"}
            </Text>
            <Text style={styles.emptyStateSubtitle}>
              {activeSegment === "sent"
                ? "Create a reminder and choose a username under Who should do this."
                : "When a friend sends you a reminder, it will show up here."}
            </Text>
          </View>
        ) : (
          list.map((item) => {
            const isDone = item.status === "Done" || item.status === "Declined";
            const isReceived = activeSegment === "received";
            const awaitingMyReply = isReceived && item.status === "Sent";

            return (
              <View key={item.id} style={styles.reminderCard}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.recipientInfoRow}>
                    {item.avatarUri ? (
                      <Image
                        source={{ uri: item.avatarUri }}
                        style={styles.recipientAvatar}
                      />
                    ) : (
                      <View
                        style={[
                          styles.recipientAvatar,
                          { backgroundColor: item.initialBg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.recipientAvatarText,
                            { color: item.initialColor },
                          ]}
                        >
                          {item.recipientName.charAt(0)}
                        </Text>
                      </View>
                    )}
                    <View>
                      <Text style={styles.recipientName}>
                        {item.recipientName}
                      </Text>
                      <Text style={styles.usernameText}>
                        @{item.recipientUsername}
                      </Text>
                    </View>
                  </View>
                  {renderStatusChip(item.status, isReceived)}
                </View>

                <Text
                  style={[
                    styles.cardTaskTitle,
                    isDone && styles.cardTaskTitleDone,
                  ]}
                >
                  {item.title}
                </Text>

                <View style={styles.dueTimeRow}>
                  <Ionicons
                    name="time-outline"
                    size={13}
                    color={COLORS.brandLight}
                    style={{ marginRight: 4 }}
                  />
                  <Text style={styles.dueTimeText}>Due: {item.dueTime}</Text>
                </View>

                <View style={styles.actionsRow}>
                  {awaitingMyReply ? (
                    <>
                      <TouchableOpacity
                        style={styles.actionBtn}
                        onPress={() => handleAccept(item.id)}
                        activeOpacity={0.75}
                      >
                        <Ionicons
                          name="checkmark"
                          size={15}
                          color={COLORS.brand}
                          style={{ marginRight: 4 }}
                        />
                        <Text
                          style={[styles.actionBtnText, { color: COLORS.brand }]}
                        >
                          Accept
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.actionBtn, styles.actionBtnDecline]}
                        onPress={() => handleDecline(item.id)}
                        activeOpacity={0.75}
                      >
                        <Ionicons
                          name="close"
                          size={15}
                          color={COLORS.danger}
                          style={{ marginRight: 4 }}
                        />
                        <Text
                          style={[styles.actionBtnText, { color: COLORS.danger }]}
                        >
                          Decline
                        </Text>
                      </TouchableOpacity>
                    </>
                  ) : !isReceived ? (
                    <TouchableOpacity
                      style={[
                        styles.actionBtn,
                        isDone && styles.actionBtnDisabled,
                      ]}
                      onPress={() => handleRemind(item)}
                      disabled={isDone}
                      activeOpacity={0.75}
                    >
                      <Ionicons
                        name="notifications-outline"
                        size={15}
                        color={isDone ? COLORS.lineStrong : COLORS.brand}
                        style={{ marginRight: 4 }}
                      />
                      <Text
                        style={[
                          styles.actionBtnText,
                          { color: isDone ? COLORS.lineStrong : COLORS.brand },
                        ]}
                      >
                        Remind
                      </Text>
                    </TouchableOpacity>
                  ) : null}

                  {awaitingMyReply ? null : (
                    <>
                      <TouchableOpacity
                        style={[styles.actionBtn, styles.actionBtnWhatsApp]}
                        onPress={() => handleOpenWhatsApp(item)}
                        activeOpacity={0.75}
                      >
                        <Ionicons
                          name="logo-whatsapp"
                          size={15}
                          color="#16A34A"
                          style={{ marginRight: 4 }}
                        />
                        <Text
                          style={[styles.actionBtnText, { color: "#16A34A" }]}
                        >
                          WhatsApp
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.actionBtn,
                          isDone
                            ? styles.actionBtnDoneCompleted
                            : styles.actionBtnDoneActive,
                        ]}
                        onPress={() => handleMarkDone(item.id)}
                        disabled={isDone}
                        activeOpacity={0.75}
                      >
                        <Ionicons
                          name={
                            isDone
                              ? "checkmark-done-circle"
                              : "checkmark-circle-outline"
                          }
                          size={16}
                          color={isDone ? COLORS.faint : COLORS.success}
                          style={{ marginRight: 4 }}
                        />
                        <Text
                          style={[
                            styles.actionBtnText,
                            { color: isDone ? COLORS.faint : COLORS.success },
                          ]}
                        >
                          {item.status === "Declined"
                            ? "Declined"
                            : isDone
                              ? "Finished"
                              : "Done"}
                        </Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 14,
  },
  headerTextGroup: {
    flex: 1,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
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
  segmentContainer: {
    flexDirection: "row",
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderRadius: 18,
    padding: 4,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    marginBottom: 16,
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  segmentTab: {
    flex: 1,
    paddingVertical: 9,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
  },
  segmentTabActive: {
    backgroundColor: COLORS.surface,
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  segmentLabel: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.muted,
  },
  segmentLabelActive: {
    color: COLORS.brand,
    fontFamily: FONTS.extrabold,
  },
  reminderCard: {
    backgroundColor: "rgba(255, 255, 255, 0.88)",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    padding: 16,
    marginBottom: 12,
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  recipientInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  loader: {
    marginVertical: 28,
  },
  recipientAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
    overflow: "hidden",
  },
  recipientAvatarText: {
    fontSize: 16,
    fontFamily: FONTS.extrabold,
  },
  recipientName: {
    fontSize: 14,
    fontFamily: FONTS.extrabold,
    color: COLORS.ink,
  },
  usernameText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.brandLight,
    marginTop: 2,
  },
  statusChipBase: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  statusChipTextBase: {
    fontSize: 11,
    fontFamily: FONTS.extrabold,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  chipSent: {
    backgroundColor: "#EFF6FF",
    borderColor: "#BFDBFE",
  },
  chipTextSent: {
    color: "#2563EB",
  },
  chipAccepted: {
    backgroundColor: "#ECFDF5",
    borderColor: "#A7F3D0",
  },
  chipTextAccepted: {
    color: COLORS.success,
  },
  chipDone: {
    backgroundColor: COLORS.background,
    borderColor: "#DDD6FE",
  },
  chipTextDone: {
    color: COLORS.violet,
  },
  chipDeclined: {
    backgroundColor: "#FEF2F2",
    borderColor: "#FECACA",
  },
  chipTextDeclined: {
    color: COLORS.danger,
  },
  cardTaskTitle: {
    fontSize: 15,
    fontFamily: FONTS.extrabold,
    color: COLORS.ink,
    lineHeight: 21,
    marginBottom: 8,
  },
  cardTaskTitleDone: {
    textDecorationLine: "line-through",
    color: COLORS.muted,
  },
  dueTimeRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  dueTimeText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.brandLight,
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 9,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: "rgba(238, 242, 255, 0.8)",
    borderWidth: 1,
    borderColor: "rgba(199, 210, 254, 0.7)",
  },
  actionBtnDecline: {
    backgroundColor: "#FEF2F2",
    borderColor: "#FECACA",
  },
  actionBtnWhatsApp: {
    backgroundColor: "rgba(236, 253, 245, 0.85)",
    borderColor: "rgba(167, 243, 208, 0.8)",
  },
  actionBtnDoneActive: {
    backgroundColor: "rgba(236, 253, 245, 0.85)",
    borderColor: "rgba(167, 243, 208, 0.8)",
  },
  actionBtnDoneCompleted: {
    backgroundColor: COLORS.lineSoft,
    borderColor: COLORS.line,
  },
  actionBtnDisabled: {
    opacity: 0.5,
  },
  actionBtnText: {
    fontSize: 12,
    fontFamily: FONTS.extrabold,
  },
  emptyStateCard: {
    backgroundColor: "rgba(255, 255, 255, 0.82)",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    padding: 32,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.brandSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyStateTitle: {
    fontSize: 17,
    fontFamily: FONTS.extrabold,
    color: COLORS.ink,
    marginBottom: 6,
  },
  emptyStateSubtitle: {
    fontSize: 13,
    fontFamily: FONTS.medium,
    color: COLORS.muted,
    textAlign: "center",
    lineHeight: 18,
    maxWidth: 260,
  },
});
