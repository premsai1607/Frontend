import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  AuthResult,
  getPasswordError,
  requestPasswordReset,
  resetPassword,
} from '../api/auth';

import { COLORS, FONTS } from '../theme';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface ForgotPasswordSheetProps {
  visible: boolean;
  initialEmail?: string;
  onClose: () => void;
  /** Called with the new session once the password has been reset. */
  onReset: (session: AuthResult) => void;
}

/** Mounted only while open, so every opening starts from a clean form. */
export default function ForgotPasswordSheet({ visible, ...props }: ForgotPasswordSheetProps) {
  return visible ? <ForgotPasswordForm {...props} /> : null;
}

function ForgotPasswordForm({
  initialEmail = '',
  onClose,
  onReset,
}: Omit<ForgotPasswordSheetProps, 'visible'>) {
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState(() =>
    EMAIL_REGEX.test(initialEmail.trim()) ? initialEmail.trim().toLowerCase() : ''
  );
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  const cleanEmail = email.trim().toLowerCase();

  const sendCode = async () => {
    if (!EMAIL_REGEX.test(cleanEmail)) {
      Alert.alert('Invalid email', 'Enter the email address you signed up with.');
      return;
    }
    setBusy(true);
    try {
      await requestPasswordReset(cleanEmail);
      setStep('code');
    } catch (error) {
      Alert.alert('Could not send the code', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const submitReset = async () => {
    if (!/^\d{6}$/.test(code.trim())) {
      Alert.alert('Enter the code', 'Type the 6-digit code from your email.');
      return;
    }
    const passwordError = getPasswordError(password);
    if (passwordError) {
      Alert.alert('Choose a stronger password', passwordError);
      return;
    }
    if (password !== confirm) {
      Alert.alert('Mismatch', 'Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const session = await resetPassword({ email: cleanEmail, code: code.trim(), password });
      onReset(session);
    } catch (error) {
      Alert.alert('Could not reset the password', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.overlay} onPress={onClose}>
          <Pressable style={styles.sheet}>
            <View style={styles.handle} />
            <View style={styles.iconCircle}>
              <Ionicons name="key-outline" size={26} color={COLORS.brand} />
            </View>
            <Text style={styles.title}>Reset your password</Text>
            <Text style={styles.subtitle}>
              {step === 'email'
                ? 'Enter the email you signed up with. If it has an account, we will send a 6-digit code.'
                : `If ${cleanEmail} has an account, a code is on its way. It expires in 10 minutes.`}
            </Text>

            {step === 'email' ? (
              <>
                <Text style={styles.label}>Email</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons name="mail-outline" size={18} color={COLORS.muted} />
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={setEmail}
                    placeholder="name@example.com"
                    placeholderTextColor={COLORS.faint}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    textContentType="emailAddress"
                  />
                </View>
              </>
            ) : (
              <>
                <Text style={styles.label}>6-digit code</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons name="keypad-outline" size={18} color={COLORS.muted} />
                  <TextInput
                    style={styles.input}
                    value={code}
                    onChangeText={(text) => setCode(text.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    placeholderTextColor={COLORS.faint}
                    keyboardType="number-pad"
                    autoComplete="one-time-code"
                    textContentType="oneTimeCode"
                    maxLength={6}
                  />
                </View>

                <Text style={styles.label}>New password</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons name="lock-closed-outline" size={18} color={COLORS.muted} />
                  <TextInput
                    style={styles.input}
                    value={password}
                    onChangeText={setPassword}
                    placeholder="At least 8 characters, a letter and a number"
                    placeholderTextColor={COLORS.faint}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="new-password"
                    textContentType="newPassword"
                  />
                  <TouchableOpacity onPress={() => setShowPassword((value) => !value)}>
                    <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color={COLORS.muted} />
                  </TouchableOpacity>
                </View>

                <Text style={styles.label}>Confirm new password</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons name="lock-closed-outline" size={18} color={COLORS.muted} />
                  <TextInput
                    style={styles.input}
                    value={confirm}
                    onChangeText={setConfirm}
                    placeholder="Re-enter the new password"
                    placeholderTextColor={COLORS.faint}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>

                <TouchableOpacity onPress={sendCode} disabled={busy} style={styles.linkBtn}>
                  <Text style={styles.linkText}>Send a new code</Text>
                </TouchableOpacity>
              </>
            )}

            <View style={styles.actions}>
              <TouchableOpacity style={[styles.btn, styles.cancelBtn]} onPress={onClose} disabled={busy}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.primaryBtn, busy && styles.disabled]}
                onPress={step === 'email' ? sendCode : submitReset}
                disabled={busy}
              >
                {busy ? (
                  <ActivityIndicator color={COLORS.surface} />
                ) : (
                  <Text style={styles.primaryText}>{step === 'email' ? 'Send code' : 'Reset password'}</Text>
                )}
              </TouchableOpacity>
            </View>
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
    marginBottom: 16,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 19,
    fontFamily: FONTS.extrabold,
    color: COLORS.ink,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13.5,
    fontFamily: FONTS.semibold,
    color: COLORS.muted,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 6,
    marginBottom: 10,
  },
  label: {
    fontSize: 12.5,
    fontFamily: FONTS.extrabold,
    color: COLORS.text,
    marginTop: 12,
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 50,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: FONTS.semibold,
    color: COLORS.ink,
    paddingVertical: 12,
  },
  linkBtn: {
    alignSelf: 'flex-end',
    marginTop: 10,
  },
  linkText: {
    fontSize: 13,
    fontFamily: FONTS.extrabold,
    color: COLORS.brand,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  btn: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtn: {
    backgroundColor: COLORS.lineSoft,
  },
  cancelText: {
    fontSize: 15,
    fontFamily: FONTS.extrabold,
    color: COLORS.textSecondary,
  },
  primaryBtn: {
    backgroundColor: COLORS.brand,
  },
  primaryText: {
    fontSize: 15,
    fontFamily: FONTS.extrabold,
    color: COLORS.surface,
  },
  disabled: {
    opacity: 0.6,
  },
});
