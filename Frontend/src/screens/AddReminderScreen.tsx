import React, { useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Platform,
  Alert,
  Modal,
  KeyboardAvoidingView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import {
  AppUser,
  ReminderItem,
  ReminderCategory,
  ReminderSection,
  UserProfile,
} from "../types/reminder";
import { useReminders } from "../context/ReminderContext";
import { useConnections } from "../context/ConnectionsContext";
import { sendSharedReminder } from "../api/sharedReminders";
import { normalizeUsername } from "../utils/username";
import DateCalendarPicker from "../components/DateCalendarPicker";
import ClockTimePicker from "../components/ClockTimePicker";

import { COLORS, FONTS, GRADIENTS, PRIORITY_STYLES, CATEGORY_COLORS, SHADOWS, DECOR } from "../theme";
interface AddReminderScreenProps {
  onClose: () => void;
  onSave?: (item: ReminderItem) => void;
  user: UserProfile;
  onOpenProfile?: () => void;
}

const CATEGORY_STYLES: Record<
  ReminderCategory,
  { bg: string; color: string; icon: string }
> = {
  All: { bg: COLORS.brandSoft, color: COLORS.brand, icon: "list" },
  Bills: { ...CATEGORY_COLORS.Bills, icon: "flash" },
  Personal: { ...CATEGORY_COLORS.Personal, icon: "heart-outline" },
  Work: { ...CATEGORY_COLORS.Work, icon: "briefcase-outline" },
  Health: { ...CATEGORY_COLORS.Health, icon: "medkit-outline" },
  Recharge: { ...CATEGORY_COLORS.Recharge, icon: "phone-portrait-outline" },
  Shopping: { ...CATEGORY_COLORS.Shopping, icon: "cart-outline" },
};

const startOfDay = (offsetDays: number) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offsetDays);
  return date;
};

const sectionForDate = (date: Date): ReminderSection => {
  const time = date.getTime();
  if (time < startOfDay(1).getTime()) return "Today";
  if (time < startOfDay(2).getTime()) return "Tomorrow";
  if (time < startOfDay(7).getTime()) return "This week";
  return "Later";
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

const tomorrowMorning = () => {
  const date = startOfDay(1);
  date.setHours(9, 0, 0, 0);
  return date;
};

const REPEAT_OPTIONS = [
  "Never",
  "Daily",
  "Every week",
  "Every month",
  "Every year",
];

const CATEGORY_OPTIONS: ReminderCategory[] = [
  "Bills",
  "Personal",
  "Work",
  "Health",
  "Recharge",
  "Shopping",
];

export default function AddReminderScreen({
  onClose,
  onSave,
  user,
}: AddReminderScreenProps) {
  const { addReminder } = useReminders();
  const { connections, searchConnections, getStatus } = useConnections();

  // Form states matching screenshot default
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [dueAt, setDueAt] = useState(tomorrowMorning);
  const [selectedRepeat, setSelectedRepeat] = useState("Never");
  const [selectedCategory, setSelectedCategory] =
    useState<ReminderCategory>("Personal");
  const [priority, setPriority] = useState<"Low" | "Medium" | "High">("Medium");
  const [amount, setAmount] = useState("");
  const [assigneeUsername, setAssigneeUsername] = useState("");
  const [saving, setSaving] = useState(false);

  // Picker modals
  const [pickerModal, setPickerModal] = useState<
    "none" | "date" | "time" | "repeat" | "category" | "voice"
  >("none");

  const selectedFriend = connections.find(
    (person) => person.username === assigneeUsername,
  );
  const friendMatches = selectedFriend
    ? []
    : searchConnections(assigneeUsername).slice(0, 5);
  const assigningToSelf = assigneeUsername.length === 0;

  const chooseSelf = () => setAssigneeUsername("");

  const chooseFriend = (person: AppUser) =>
    setAssigneeUsername(person.username);

  const handleSave = () => {
    if (saving) return;
    if (!title.trim()) {
      Alert.alert("Required", "Please enter a reminder title.");
      return;
    }

    if (!assigningToSelf) {
      if (!selectedFriend) {
        const status = getStatus(assigneeUsername);
        Alert.alert(
          "Pick a friend",
          status === "outgoing"
            ? `@${assigneeUsername} hasn't accepted your request yet.`
            : `@${assigneeUsername} isn't your friend yet. Add them from the Friends tab first.`,
        );
        return;
      }

      setSaving(true);
      sendSharedReminder({
        recipientUsername: selectedFriend.username,
        title: title.trim(),
        dueAt: dueAt.toISOString(),
      })
        .then(() => {
          Alert.alert(
            "Reminder sent",
            `"${title.trim()}" was sent to @${selectedFriend.username}.`,
          );
          onClose();
        })
        .catch((error: unknown) => {
          Alert.alert(
            "Reminder not sent",
            error instanceof Error
              ? error.message
              : "Could not send this reminder",
          );
        })
        .finally(() => setSaving(false));
      return;
    }

    const catStyle =
      CATEGORY_STYLES[selectedCategory] || CATEGORY_STYLES.Personal;

    const newReminder: Omit<ReminderItem, "id"> = {
      title: title.trim(),
      time: formatTimeLabel(dueAt),
      section: sectionForDate(dueAt),
      category: selectedCategory,
      categoryIcon: catStyle.icon,
      categoryBg: catStyle.bg,
      categoryColor: catStyle.color,
      priority,
      priorityColor: PRIORITY_STYLES[priority].color,
      amount: amount ? `₹${amount}` : undefined,
      completed: false,
      recurring: selectedRepeat !== "Never",
      repeatInterval: selectedRepeat,
      date: formatDateLabel(dueAt),
      dueAt: dueAt.toISOString(),
      note: note.trim() || undefined,
      assignee: "me",
    };

    setSaving(true);
    addReminder(newReminder)
      .then((created) => {
        onSave?.(created);
        onClose();
      })
      .catch((error: unknown) => {
        Alert.alert(
          "Could not save reminder",
          error instanceof Error ? error.message : "Please try again.",
        );
      })
      .finally(() => setSaving(false));
  };

  const handleMicPress = () => {
    setPickerModal("voice");
  };

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.safeContainer}>
      {/* Background Pastel Gradient */}
      <LinearGradient
        colors={GRADIENTS.backdrop}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Ambient Blurred Pastel Glass Circles */}
      <View style={styles.ambientTopRight} pointerEvents="none" />
      <View style={styles.ambientMidLeft} pointerEvents="none" />

      {/* -------------------------------------------------------------
          1. HEADER (Close Button & Centered "New reminder")
      ------------------------------------------------------------- */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={onClose}
          activeOpacity={0.8}
        >
          <Ionicons name="close" size={22} color={COLORS.inkStrong} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>New reminder</Text>

        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flexOne}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {/* -----------------------------------------------------------
              2. TASK INPUT CARD (Big Bold Title + Mic + Note Input)
          ----------------------------------------------------------- */}
          <View style={styles.mainInputCard}>
            <View style={styles.titleInputRow}>
              <TextInput
                style={styles.mainTitleInput}
                value={title}
                onChangeText={setTitle}
                placeholder="What do you need to do?"
                placeholderTextColor={COLORS.faint}
                multiline
              />
              <TouchableOpacity
                style={styles.micButton}
                onPress={handleMicPress}
                activeOpacity={0.7}
              >
                <Ionicons name="mic-outline" size={24} color={COLORS.brandLight} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.noteInput}
              value={note}
              onChangeText={setNote}
              placeholder="Add a note..."
              placeholderTextColor={COLORS.faint}
              multiline
            />
          </View>

          {/* -----------------------------------------------------------
              3. SETTINGS CARD (Date, Time, Repeat, Category)
          ----------------------------------------------------------- */}
          <View style={styles.settingsCard}>
            {/* ROW 1: DATE */}
            <TouchableOpacity
              style={styles.settingRow}
              onPress={() => setPickerModal("date")}
              activeOpacity={0.7}
            >
              <View style={styles.settingLeft}>
                <View
                  style={[
                    styles.settingIconBox,
                    { backgroundColor: COLORS.brandSoft },
                  ]}
                >
                  <Ionicons name="calendar-outline" size={20} color={COLORS.brandLight} />
                </View>
                <Text style={styles.settingLabel}>Date</Text>
              </View>
              <View style={styles.settingRight}>
                <Text style={styles.settingValueText}>
                  {formatDateLabel(dueAt)}
                </Text>
                <Ionicons name="chevron-forward" size={16} color={COLORS.faint} />
              </View>
            </TouchableOpacity>

            <View style={styles.rowDivider} />

            {/* ROW 2: TIME */}
            <TouchableOpacity
              style={styles.settingRow}
              onPress={() => setPickerModal("time")}
              activeOpacity={0.7}
            >
              <View style={styles.settingLeft}>
                <View
                  style={[
                    styles.settingIconBox,
                    { backgroundColor: "#E0F2FE" },
                  ]}
                >
                  <Ionicons name="time-outline" size={20} color="#0284C7" />
                </View>
                <Text style={styles.settingLabel}>Time</Text>
              </View>
              <View style={styles.settingRight}>
                <Text style={styles.settingValueText}>
                  {formatTimeLabel(dueAt)}
                </Text>
                <Ionicons name="chevron-forward" size={16} color={COLORS.faint} />
              </View>
            </TouchableOpacity>

            <View style={styles.rowDivider} />

            {/* ROW 3: REPEAT */}
            <TouchableOpacity
              style={styles.settingRow}
              onPress={() => setPickerModal("repeat")}
              activeOpacity={0.7}
            >
              <View style={styles.settingLeft}>
                <View
                  style={[
                    styles.settingIconBox,
                    { backgroundColor: COLORS.successSoft },
                  ]}
                >
                  <Ionicons name="repeat-outline" size={20} color="#10B981" />
                </View>
                <Text style={styles.settingLabel}>Repeat</Text>
              </View>
              <View style={styles.settingRight}>
                <Text style={styles.settingValueText}>{selectedRepeat}</Text>
                <Ionicons name="chevron-forward" size={16} color={COLORS.faint} />
              </View>
            </TouchableOpacity>

            <View style={styles.rowDivider} />

            {/* ROW 4: CATEGORY */}
            <TouchableOpacity
              style={styles.settingRow}
              onPress={() => setPickerModal("category")}
              activeOpacity={0.7}
            >
              <View style={styles.settingLeft}>
                <View
                  style={[
                    styles.settingIconBox,
                    { backgroundColor: COLORS.warningSoft },
                  ]}
                >
                  <Ionicons name="pricetag-outline" size={20} color="#D97706" />
                </View>
                <Text style={styles.settingLabel}>Category</Text>
              </View>
              <View style={styles.settingRight}>
                <Text style={styles.settingValueText}>{selectedCategory}</Text>
                <Ionicons name="chevron-forward" size={16} color={COLORS.faint} />
              </View>
            </TouchableOpacity>
          </View>

          {assigningToSelf ? (
            <View style={styles.detailsCard}>
              <Text style={styles.detailsLabel}>Priority</Text>
              <View style={styles.priorityRow}>
                {(["Low", "Medium", "High"] as const).map((level) => {
                  const active = priority === level;
                  const tone = PRIORITY_STYLES[level];
                  return (
                    <TouchableOpacity
                      key={level}
                      onPress={() => setPriority(level)}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[
                        styles.priorityPill,
                        active && {
                          backgroundColor: tone.bg,
                          borderColor: tone.color,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.priorityDot,
                          { backgroundColor: tone.color },
                        ]}
                      />
                      <Text
                        style={[
                          styles.priorityText,
                          active && { color: tone.color },
                        ]}
                      >
                        {level}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.detailsLabel, styles.detailsLabelSpaced]}>
                Amount{" "}
                <Text style={styles.detailsOptional}>
                  (optional, for bills)
                </Text>
              </Text>
              <View style={styles.amountWrapper}>
                <Text style={styles.amountPrefix}>₹</Text>
                <TextInput
                  style={styles.amountInput}
                  value={amount}
                  onChangeText={(text) =>
                    setAmount(text.replace(/[^\d]/g, "").slice(0, 9))
                  }
                  placeholder="0"
                  placeholderTextColor={COLORS.faint}
                  keyboardType="number-pad"
                  accessibilityLabel="Amount in rupees"
                />
              </View>
            </View>
          ) : null}

          {/* -----------------------------------------------------------
              5. "WHO SHOULD DO THIS?" CARD
          ----------------------------------------------------------- */}
          <View style={styles.assigneeCard}>
            <Text style={styles.assigneeCardTitle}>Who should do this?</Text>
            <TouchableOpacity
              onPress={chooseSelf}
              style={[
                styles.assigneePill,
                assigningToSelf
                  ? styles.assigneePillActive
                  : styles.assigneePillInactive,
              ]}
              activeOpacity={0.8}
            >
              <View
                style={[
                  styles.assigneeAvatar,
                  { backgroundColor: assigningToSelf ? COLORS.brandLight : COLORS.brand },
                ]}
              >
                <Text style={styles.assigneeAvatarText}>
                  {(user.name || user.username || "S").charAt(0).toUpperCase()}
                </Text>
              </View>
              <Text
                style={[
                  styles.assigneeName,
                  assigningToSelf
                    ? styles.assigneeNameActive
                    : styles.assigneeNameInactive,
                ]}
              >
                Me
              </Text>
            </TouchableOpacity>

            <View
              style={[
                styles.usernameInputWrapper,
                !!selectedFriend && styles.usernameInputSelected,
              ]}
            >
              <Text style={styles.usernameAtPrefix}>@</Text>
              <TextInput
                style={styles.usernameInput}
                placeholder="Username"
                placeholderTextColor={COLORS.faint}
                value={assigneeUsername}
                onChangeText={(text) =>
                  setAssigneeUsername(normalizeUsername(text))
                }
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={15}
              />
              {selectedFriend ? (
                <Ionicons name="checkmark-circle" size={20} color="#10B981" />
              ) : assigneeUsername.length > 0 ? (
                <TouchableOpacity onPress={chooseSelf}>
                  <Ionicons name="close-circle" size={18} color={COLORS.faint} />
                </TouchableOpacity>
              ) : null}
            </View>

            {selectedFriend ? (
              <Text style={styles.selectedFriendText}>
                Sending to {selectedFriend.name}
              </Text>
            ) : assigneeUsername.length > 0 && friendMatches.length === 0 ? (
              <Text style={styles.usernameErrorText}>
                {getStatus(assigneeUsername) === "outgoing"
                  ? `@${assigneeUsername} hasn't accepted your request yet.`
                  : connections.length === 0
                    ? "Add a friend first, then enter their username."
                    : `No friend named @${assigneeUsername}.`}
              </Text>
            ) : connections.length === 0 ? (
              <Text style={styles.usernameHintText}>
                Add a friend first, or leave this empty to keep the reminder for
                yourself.
              </Text>
            ) : assigneeUsername.length === 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.friendChipRow}
                keyboardShouldPersistTaps="handled"
              >
                {connections.map((person) => (
                  <TouchableOpacity
                    key={person.username}
                    style={styles.friendChip}
                    onPress={() => chooseFriend(person)}
                    activeOpacity={0.8}
                  >
                    <View
                      style={[
                        styles.friendChipAvatar,
                        { backgroundColor: person.bg },
                      ]}
                    >
                      <Text
                        style={[
                          styles.friendChipInitial,
                          { color: person.color },
                        ]}
                      >
                        {person.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.friendChipText}>
                      @{person.username}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : friendMatches.length > 0 ? (
              <View style={styles.suggestionsCard}>
                {friendMatches.map((person, index) => (
                  <TouchableOpacity
                    key={person.username}
                    style={[
                      styles.suggestionRow,
                      index > 0 && styles.suggestionDivider,
                    ]}
                    onPress={() => chooseFriend(person)}
                    activeOpacity={0.7}
                  >
                    <View
                      style={[
                        styles.friendChipAvatar,
                        { backgroundColor: person.bg },
                      ]}
                    >
                      <Text
                        style={[
                          styles.friendChipInitial,
                          { color: person.color },
                        ]}
                      >
                        {person.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.suggestionText}>
                      <Text style={styles.suggestionName}>{person.name}</Text>
                      <Text style={styles.suggestionHandle}>
                        @{person.username}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <Text style={styles.usernameErrorText}>
                {getStatus(assigneeUsername) === "outgoing"
                  ? `@${assigneeUsername} hasn't accepted your request yet.`
                  : `No friend named @${assigneeUsername}.`}
              </Text>
            )}
          </View>

          <View style={styles.bottomSpacer} />
        </ScrollView>

        {/* -------------------------------------------------------------
            6. BOTTOM SAVE REMINDER BUTTON
        ------------------------------------------------------------- */}
        <View style={styles.bottomBar}>
          <TouchableOpacity
            style={[styles.saveButton, saving && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.88}
          >
            <Text style={styles.saveButtonText}>
              {saving
                ? "Saving"
                : assigningToSelf
                  ? "Save reminder"
                  : "Send reminder"}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* ---------------------------------------------------------------
          7. BOTTOM SHEET PICKERS
      --------------------------------------------------------------- */}
      {/* Date Picker Modal */}
      <Modal
        visible={pickerModal === "date"}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerModal("none")}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setPickerModal("none")}
          />
          <View style={styles.pickerSheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Select due date</Text>
            {pickerModal === "date" ? (
              <DateCalendarPicker
                value={dueAt}
                onConfirm={(date) => {
                  setDueAt(date);
                  setPickerModal("none");
                }}
              />
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Time Picker Modal */}
      <Modal
        visible={pickerModal === "time"}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerModal("none")}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setPickerModal("none")}
          />
          <View style={styles.pickerSheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Select time</Text>
            {pickerModal === "time" ? (
              <ClockTimePicker
                value={dueAt}
                onConfirm={(date) => {
                  setDueAt(date);
                  setPickerModal("none");
                }}
              />
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Repeat Picker Modal */}
      <Modal
        visible={pickerModal === "repeat"}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerModal("none")}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setPickerModal("none")}
        >
          <View style={styles.modalSheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Repeat schedule</Text>
            {REPEAT_OPTIONS.map((r) => (
              <TouchableOpacity
                key={r}
                style={[
                  styles.sheetOptionRow,
                  selectedRepeat === r && styles.sheetOptionSelected,
                ]}
                onPress={() => {
                  setSelectedRepeat(r);
                  setPickerModal("none");
                }}
              >
                <Text
                  style={[
                    styles.sheetOptionText,
                    selectedRepeat === r && styles.sheetOptionTextActive,
                  ]}
                >
                  {r}
                </Text>
                {selectedRepeat === r && (
                  <Ionicons name="checkmark-circle" size={20} color={COLORS.brand} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Category Picker Modal */}
      <Modal
        visible={pickerModal === "category"}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerModal("none")}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setPickerModal("none")}
        >
          <View style={styles.modalSheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Select category</Text>
            {CATEGORY_OPTIONS.map((c) => {
              const meta = CATEGORY_STYLES[c];
              return (
                <TouchableOpacity
                  key={c}
                  style={[
                    styles.sheetOptionRow,
                    selectedCategory === c && styles.sheetOptionSelected,
                  ]}
                  onPress={() => {
                    setSelectedCategory(c);
                    setPickerModal("none");
                  }}
                >
                  <View style={styles.sheetCatLeft}>
                    <View
                      style={[
                        styles.sheetCatIconBox,
                        { backgroundColor: meta.bg },
                      ]}
                    >
                      <Ionicons
                        name={meta.icon as any}
                        size={18}
                        color={meta.color}
                      />
                    </View>
                    <Text
                      style={[
                        styles.sheetOptionText,
                        selectedCategory === c && styles.sheetOptionTextActive,
                      ]}
                    >
                      {c}
                    </Text>
                  </View>
                  {selectedCategory === c && (
                    <Ionicons
                      name="checkmark-circle"
                      size={20}
                      color={COLORS.brand}
                    />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Voice Assistant Modal */}
      <Modal
        visible={pickerModal === "voice"}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerModal("none")}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setPickerModal("none")}
        >
          <View style={styles.voiceSheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.voiceWaveCircle}>
              <Ionicons name="mic" size={36} color={COLORS.surface} />
            </View>
            <Text style={styles.voiceSheetTitle}>Listening...</Text>
            <Text style={styles.voiceSheetSubtitle}>
              Speak your task, e.g. &ldquo;Recharge Airtel ₹399 tomorrow 10
              AM&rdquo;
            </Text>

            <View style={styles.voiceQuickSamples}>
              <TouchableOpacity
                style={styles.voiceSamplePill}
                onPress={() => {
                  setTitle("Recharge Airtel ₹399");
                  setSelectedCategory("Recharge");
                  setDueAt(() => {
                    const date = startOfDay(1);
                    date.setHours(10, 0, 0, 0);
                    return date;
                  });
                  setPickerModal("none");
                }}
              >
                <Text style={styles.voiceSampleText}>
                  &ldquo;Recharge Airtel ₹399 tomorrow&rdquo;
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.voiceSamplePill}
                onPress={() => {
                  setTitle("Pay BESCOM electricity bill ₹1,450");
                  setSelectedCategory("Bills");
                  setDueAt(tomorrowMorning());
                  setPickerModal("none");
                }}
              >
                <Text style={styles.voiceSampleText}>
                  &ldquo;Pay BESCOM bill ₹1,450&rdquo;
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flexOne: {
    flex: 1,
  },
  // Ambient Pastel Blobs
  ambientTopRight: {
    ...DECOR.blobViolet,
  },
  ambientMidLeft: {
    ...DECOR.blobCyan,
  },

  // 1. Header
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 14,
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
    ...(Platform.OS === "web"
      ? { boxShadow: "0 4px 14px rgba(15, 23, 42, 0.06)" }
      : {
          shadowColor: COLORS.inkStrong,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06,
          shadowRadius: 6,
          elevation: 2,
        }),
  },
  detailsCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 24,
    padding: 18,
    marginTop: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.8)",
  },
  detailsLabel: {
    fontSize: 14,
    fontFamily: FONTS.semibold,
    color: COLORS.inkStrong,
    marginBottom: 10,
  },
  detailsLabelSpaced: {
    marginTop: 18,
  },
  detailsOptional: {
    fontFamily: FONTS.regular,
    color: COLORS.muted,
    fontSize: 13,
  },
  priorityRow: {
    flexDirection: "row",
    gap: 8,
  },
  priorityPill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    backgroundColor: COLORS.surface,
  },
  priorityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  priorityText: {
    fontSize: 14,
    fontFamily: FONTS.semibold,
    color: COLORS.textSecondary,
  },
  amountWrapper: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
  },
  amountPrefix: {
    fontSize: 16,
    fontFamily: FONTS.semibold,
    color: COLORS.textSecondary,
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    fontSize: 16,
    fontFamily: FONTS.medium,
    color: COLORS.inkStrong,
    paddingVertical: 10,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: FONTS.bold,
    color: COLORS.inkStrong,
    letterSpacing: -0.3,
  },
  headerSpacer: {
    width: 44,
    height: 44,
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 110,
  },

  // 2. Task Input Card
  mainInputCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.8)",
    ...SHADOWS.card,
  },
  titleInputRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  mainTitleInput: {
    flex: 1,
    fontSize: 20,
    fontFamily: FONTS.bold,
    color: COLORS.inkStrong,
    lineHeight: 28,
    padding: 0,
    marginRight: 12,
  },
  micButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  noteInput: {
    fontSize: 15,
    fontFamily: FONTS.regular,
    color: COLORS.text,
    marginTop: 12,
    padding: 0,
    minHeight: 22,
  },

  // 3. Settings Card
  settingsCard: {
    marginTop: 16,
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.8)",
    ...SHADOWS.card,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
  },
  settingLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  settingIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  settingLabel: {
    fontSize: 15,
    fontFamily: FONTS.semibold,
    color: COLORS.inkStrong,
  },
  settingRight: {
    flexDirection: "row",
    alignItems: "center",
  },
  settingValueText: {
    fontSize: 15,
    fontFamily: FONTS.semibold,
    color: COLORS.brand,
    marginRight: 4,
  },
  rowDivider: {
    height: 1,
    backgroundColor: COLORS.lineSoft,
  },

  // 4. "Who should do this?" Card
  assigneeCard: {
    marginTop: 18,
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.8)",
    ...SHADOWS.card,
  },
  assigneeCardTitle: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: COLORS.inkStrong,
    marginBottom: 12,
  },
  assigneesRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
  },
  assigneePill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 22,
  },
  assigneePillActive: {
    backgroundColor: COLORS.brand,
    ...(Platform.OS === "web"
      ? { boxShadow: "0 4px 14px rgba(79, 70, 229, 0.3)" }
      : {
          shadowColor: COLORS.brand,
          shadowOffset: { width: 0, height: 3 },
          shadowOpacity: 0.28,
          shadowRadius: 6,
          elevation: 3,
        }),
  },
  assigneePillInactive: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  assigneeAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  assigneeAvatarText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.surface,
  },
  assigneeName: {
    fontSize: 13,
    fontFamily: FONTS.regular,
  },
  assigneeNameActive: {
    color: COLORS.surface,
    fontFamily: FONTS.bold,
  },
  assigneeNameInactive: {
    color: COLORS.inkStrong,
    fontFamily: FONTS.semibold,
  },
  usernameInputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    paddingHorizontal: 14,
  },
  usernameInputSelected: {
    borderColor: "#6EE7B7",
  },
  usernameAtPrefix: {
    fontSize: 16,
    fontFamily: FONTS.extrabold,
    color: COLORS.brand,
    marginRight: 4,
  },
  usernameInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: COLORS.ink,
  },
  selectedFriendText: {
    marginTop: 8,
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.success,
  },
  usernameHintText: {
    marginTop: 8,
    fontSize: 12,
    fontFamily: FONTS.semibold,
    color: COLORS.muted,
    lineHeight: 17,
  },
  usernameErrorText: {
    marginTop: 8,
    fontSize: 12,
    fontFamily: FONTS.semibold,
    color: COLORS.danger,
  },
  friendChipRow: {
    gap: 8,
    paddingTop: 10,
  },
  friendChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    borderRadius: 16,
    paddingVertical: 5,
    paddingLeft: 5,
    paddingRight: 10,
  },
  friendChipAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 6,
  },
  friendChipInitial: {
    fontSize: 11,
    fontFamily: FONTS.extrabold,
  },
  friendChipText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.muted,
  },
  suggestionsCard: {
    marginTop: 8,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#E0E7FF",
    paddingHorizontal: 12,
  },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 9,
  },
  suggestionDivider: {
    borderTopWidth: 1,
    borderTopColor: COLORS.brandSoft,
  },
  suggestionText: {
    flex: 1,
  },
  suggestionName: {
    fontSize: 13,
    fontFamily: FONTS.extrabold,
    color: COLORS.ink,
  },
  suggestionHandle: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.brandLight,
  },

  bottomSpacer: {
    height: 96,
  },

  // 6. Fixed Bottom Bar
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === "ios" ? 24 : 16,
    paddingTop: 12,
    backgroundColor: "rgba(245, 243, 255, 0.95)",
  },
  saveButton: {
    backgroundColor: COLORS.brand,
    borderRadius: 20,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    ...(Platform.OS === "web"
      ? { boxShadow: "0 8px 24px rgba(79, 70, 229, 0.35)" }
      : {
          shadowColor: COLORS.brand,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.35,
          shadowRadius: 10,
          elevation: 5,
        }),
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    fontSize: 16,
    fontFamily: FONTS.bold,
    color: COLORS.surface,
    letterSpacing: -0.2,
  },

  // 7. Modal Bottom Sheets
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "flex-end",
  },
  modalBackdrop: {
    flex: 1,
  },
  pickerSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 36 : 24,
  },
  modalSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 36 : 24,
    maxHeight: "65%",
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.lineStrong,
    alignSelf: "center",
    marginBottom: 16,
  },
  sheetTitle: {
    fontSize: 17,
    fontFamily: FONTS.bold,
    color: COLORS.inkStrong,
    marginBottom: 14,
    textAlign: "center",
  },
  sheetOptionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 14,
    marginBottom: 4,
  },
  sheetOptionSelected: {
    backgroundColor: COLORS.brandSoft,
  },
  sheetOptionText: {
    fontSize: 15,
    fontFamily: FONTS.medium,
    color: COLORS.text,
  },
  sheetOptionTextActive: {
    fontFamily: FONTS.bold,
    color: COLORS.brand,
  },
  sheetCatLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  sheetCatIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  // Voice Sheet
  voiceSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 40 : 28,
    alignItems: "center",
  },
  voiceWaveCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.brand,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 14,
    ...(Platform.OS === "web"
      ? { boxShadow: "0 0 24px rgba(79, 70, 229, 0.45)" }
      : {
          shadowColor: COLORS.brand,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.4,
          shadowRadius: 10,
          elevation: 6,
        }),
  },
  voiceSheetTitle: {
    fontSize: 19,
    fontFamily: FONTS.bold,
    color: COLORS.inkStrong,
    marginBottom: 6,
  },
  voiceSheetSubtitle: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.muted,
    textAlign: "center",
    marginBottom: 18,
    paddingHorizontal: 16,
  },
  voiceQuickSamples: {
    width: "100%",
    gap: 8,
  },
  voiceSamplePill: {
    backgroundColor: COLORS.lineSoft,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: "center",
  },
  voiceSampleText: {
    fontSize: 13,
    fontFamily: FONTS.semibold,
    color: COLORS.brand,
  },
});
