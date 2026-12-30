import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppUser } from '../types/reminder';
import { blockUser, REPORT_REASONS, ReportReason, reportUser } from '../api/safety';

import { COLORS, FONTS } from '../theme';
interface UserSafetySheetProps {
  /** The person the actions apply to. Null hides the sheet. */
  person: AppUser | null;
  /** Shows "Remove friend" when set. */
  onRemoveFriend?: (person: AppUser) => void;
  onClose: () => void;
  /** Called after a block or report so lists can refresh. */
  onChanged: () => void;
}

/** Mounted fresh for each person, so a half-filled report never carries over. */
export default function UserSafetySheet({ person, ...props }: UserSafetySheetProps) {
  return person ? <SafetyOptions key={person.username} person={person} {...props} /> : null;
}

function SafetyOptions({
  person,
  onRemoveFriend,
  onClose,
  onChanged,
}: Omit<UserSafetySheetProps, 'person'> & { person: AppUser }) {
  const [mode, setMode] = useState<'menu' | 'report'>('menu');
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [busy, setBusy] = useState(false);

  const confirmBlock = () => {
    Alert.alert(
      `Block @${person.username}?`,
      'They will be removed from your friends and won’t be able to find you, add you, or send you reminders. They won’t be told.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await blockUser(person.username);
              onChanged();
              onClose();
              Alert.alert('Blocked', `@${person.username} is blocked. You can unblock them from your profile.`);
            } catch (error) {
              Alert.alert('Could not block', error instanceof Error ? error.message : 'Please try again.');
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  };

  const submitReport = async () => {
    if (!reason) {
      Alert.alert('Pick a reason', 'Tell us what is wrong so our team can review it.');
      return;
    }
    setBusy(true);
    try {
      await reportUser({
        username: person.username,
        reason,
        details: details.trim() || undefined,
        block: alsoBlock,
      });
      onChanged();
      onClose();
      Alert.alert(
        'Thanks for reporting',
        alsoBlock
          ? `Our team will review it. @${person.username} is also blocked.`
          : 'Our team will review it.'
      );
    } catch (error) {
      Alert.alert('Report not sent', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.overlay} onPress={busy ? undefined : onClose}>
          <Pressable style={styles.sheet}>
            <View style={styles.handle} />
            <Text style={styles.title}>{person.name}</Text>
            <Text style={styles.subtitle}>@{person.username}</Text>

            {mode === 'menu' ? (
              <>
                {onRemoveFriend && (
                  <TouchableOpacity
                    style={styles.option}
                    onPress={() => {
                      onClose();
                      onRemoveFriend(person);
                    }}
                  >
                    <View style={[styles.optionIcon, { backgroundColor: COLORS.lineSoft }]}>
                      <Ionicons name="person-remove-outline" size={18} color={COLORS.textSecondary} />
                    </View>
                    <Text style={styles.optionText}>Remove friend</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={styles.option} onPress={() => setMode('report')}>
                  <View style={[styles.optionIcon, { backgroundColor: COLORS.warningSoft }]}>
                    <Ionicons name="flag-outline" size={18} color={COLORS.warning} />
                  </View>
                  <Text style={styles.optionText}>Report</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.option} onPress={confirmBlock} disabled={busy}>
                  <View style={[styles.optionIcon, { backgroundColor: COLORS.dangerSoft }]}>
                    <Ionicons name="ban-outline" size={18} color={COLORS.danger} />
                  </View>
                  <Text style={[styles.optionText, { color: COLORS.danger }]}>Block</Text>
                  {busy && <ActivityIndicator color={COLORS.danger} />}
                </TouchableOpacity>
                <TouchableOpacity style={styles.cancel} onPress={onClose}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
              </>
            ) : (
              <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                <Text style={styles.label}>Why are you reporting this person?</Text>
                {REPORT_REASONS.map((item) => {
                  const selected = reason === item.value;
                  return (
                    <TouchableOpacity
                      key={item.value}
                      style={[styles.reason, selected && styles.reasonSelected]}
                      onPress={() => setReason(item.value)}
                    >
                      <Ionicons
                        name={selected ? 'radio-button-on' : 'radio-button-off'}
                        size={18}
                        color={selected ? COLORS.brand : COLORS.faint}
                      />
                      <Text style={styles.reasonText}>{item.label}</Text>
                    </TouchableOpacity>
                  );
                })}

                <Text style={styles.label}>Details (optional)</Text>
                <TextInput
                  style={styles.details}
                  value={details}
                  onChangeText={setDetails}
                  placeholder="What happened?"
                  placeholderTextColor={COLORS.faint}
                  multiline
                  maxLength={1000}
                />

                <TouchableOpacity style={styles.blockToggle} onPress={() => setAlsoBlock((value) => !value)}>
                  <Ionicons
                    name={alsoBlock ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={alsoBlock ? COLORS.brand : COLORS.faint}
                  />
                  <Text style={styles.reasonText}>Also block @{person.username}</Text>
                </TouchableOpacity>

                <View style={styles.actions}>
                  <TouchableOpacity
                    style={[styles.btn, styles.btnCancel]}
                    onPress={() => setMode('menu')}
                    disabled={busy}
                  >
                    <Text style={styles.cancelText}>Back</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.btn, styles.btnPrimary, busy && { opacity: 0.6 }]}
                    onPress={submitReport}
                    disabled={busy}
                  >
                    {busy ? (
                      <ActivityIndicator color={COLORS.surface} />
                    ) : (
                      <Text style={styles.primaryText}>Send report</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 30,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.lineStrong,
    alignSelf: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontFamily: FONTS.extrabold,
    color: COLORS.ink,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.muted,
    textAlign: 'center',
    marginBottom: 14,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  optionIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    flex: 1,
    fontSize: 15,
    fontFamily: FONTS.extrabold,
    color: COLORS.ink,
  },
  cancel: {
    marginTop: 10,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.lineSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 15,
    fontFamily: FONTS.extrabold,
    color: COLORS.textSecondary,
  },
  label: {
    fontSize: 12.5,
    fontFamily: FONTS.extrabold,
    color: COLORS.text,
    marginTop: 8,
    marginBottom: 8,
  },
  reason: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    marginBottom: 8,
  },
  reasonSelected: {
    borderColor: COLORS.brandLight,
    backgroundColor: COLORS.brandSoft,
  },
  reasonText: {
    flex: 1,
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: COLORS.ink,
  },
  details: {
    minHeight: 80,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    backgroundColor: COLORS.surfaceSubtle,
    padding: 12,
    fontSize: 14,
    fontFamily: FONTS.semibold,
    color: COLORS.ink,
    textAlignVertical: 'top',
  },
  blockToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 18,
  },
  btn: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnCancel: {
    backgroundColor: COLORS.lineSoft,
  },
  btnPrimary: {
    backgroundColor: COLORS.brand,
  },
  primaryText: {
    fontSize: 15,
    fontFamily: FONTS.extrabold,
    color: COLORS.surface,
  },
});
