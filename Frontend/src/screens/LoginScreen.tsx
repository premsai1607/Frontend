import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Keyboard,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { UserProfile } from '../types/reminder';
import {
  USERNAME_REGEX,
  normalizeUsername,
  getUsernameError,
} from '../utils/username';
import {
  AuthRequestError,
  AuthResult,
  checkUsername,
  getPasswordError,
  login,
  requestSignupCode,
  saveSession,
  toUserProfile,
  verifySignupCode,
} from '../api/auth';
import ForgotPasswordSheet from '../components/ForgotPasswordSheet';

import { COLORS, FONTS, GRADIENTS, TYPE, DECOR } from '../theme';
interface LoginScreenProps {
  onLoginSuccess: (user: UserProfile) => void;
}

const EMAIL_REGEX = /\S+@\S+\.\S+/;

export default function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [awaitingCode, setAwaitingCode] = useState(false);
  const [code, setCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [nameFocused, setNameFocused] = useState(false);
  const [usernameFocused, setUsernameFocused] = useState(false);
  const [identifierFocused, setIdentifierFocused] = useState(false);
  const [confirmPasswordFocused, setConfirmPasswordFocused] = useState(false);

  const usernameError = getUsernameError(username);
  const usernameValid = username.length > 0 && !usernameError;
  const [availability, setAvailability] = useState<'idle' | 'checking' | 'available' | 'taken' | 'error'>('idle');
  const [suggestions, setSuggestions] = useState<string[]>([]);

  useEffect(() => {
    if (!isSignUp || !usernameValid) {
      setAvailability('idle');
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();
    setAvailability('checking');

    const timer = setTimeout(() => {
      checkUsername(username, name, controller.signal)
        .then((result) => {
          if (controller.signal.aborted || result.username !== username) return;
          setAvailability(result.available ? 'available' : 'taken');
          setSuggestions(result.suggestions);
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          if (error instanceof Error && error.name === 'AbortError') return;
          setAvailability('error');
          setSuggestions([]);
        });
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isSignUp, username, usernameValid, name]);

  const handleSubmit = () => {
    Keyboard.dismiss();

    if (isSignUp) {
      if (!name.trim()) {
        Alert.alert('Missing name', 'Please enter your full name.');
        return;
      }
      if (!usernameValid) {
        Alert.alert('Invalid username', usernameError ?? 'Please choose a username.');
        return;
      }
      if (availability === 'taken') {
        Alert.alert('Username taken', 'This username has been taken. Try one of the suggestions.');
        return;
      }
      if (availability !== 'available') {
        Alert.alert('Check username', 'Wait until the username check finishes.');
        return;
      }
      if (!EMAIL_REGEX.test(email.trim())) {
        Alert.alert('Invalid email', 'Please enter a valid email address.');
        return;
      }
    } else if (!identifier.trim()) {
      Alert.alert('Missing fields', 'Please enter your username or email.');
      return;
    }

    if (isSignUp) {
      const passwordError = getPasswordError(password);
      if (passwordError) {
        Alert.alert('Choose a stronger password', passwordError);
        return;
      }
    } else if (!password) {
      Alert.alert('Missing fields', 'Please enter your password.');
      return;
    }

    if (isSignUp && password !== confirmPassword) {
      Alert.alert('Mismatch', 'Passwords do not match.');
      return;
    }

    const loginId = identifier.trim();
    const isEmailLogin = loginId.includes('@') && EMAIL_REGEX.test(loginId);
    const loginUsername = isEmailLogin
      ? normalizeUsername(loginId.split('@')[0])
      : normalizeUsername(loginId);

    if (!isSignUp && !isEmailLogin && !USERNAME_REGEX.test(loginUsername)) {
      Alert.alert('Invalid username', 'Please enter a valid username or email.');
      return;
    }

    setLoading(true);
    const request = isSignUp
      ? requestSignupCode({
          name: name.trim(),
          username,
          email: email.trim().toLowerCase(),
          password,
        }).then(() => {
          setCode('');
          setAwaitingCode(true);
        })
      : login({ identifier: loginId, password }).then(async (result) => {
          await saveSession(result, rememberMe);
          onLoginSuccess(toUserProfile(result.user));
        });

    request
      .then(() => undefined)
      .catch((error: unknown) => {
        if (isSignUp && error instanceof AuthRequestError && error.details?.field === 'username') {
          setAvailability('taken');
          setSuggestions(error.details.suggestions ?? []);
        }
        Alert.alert(
          isSignUp ? 'Could not send the code' : 'Could not sign in',
          error instanceof Error ? error.message : 'Please try again.'
        );
      })
      .finally(() => setLoading(false));
  };

  const handleVerify = () => {
    Keyboard.dismiss();
    if (!/^\d{6}$/.test(code.trim())) {
      Alert.alert('Enter the code', 'Type the 6-digit code from your email.');
      return;
    }
    setLoading(true);
    verifySignupCode({ email: email.trim().toLowerCase(), code: code.trim() })
      .then(async (result) => {
        await saveSession(result);
        onLoginSuccess(toUserProfile(result.user));
      })
      .catch((error: unknown) => {
        Alert.alert('Could not verify', error instanceof Error ? error.message : 'Please try again.');
      })
      .finally(() => setLoading(false));
  };

  const handleResend = () => {
    setLoading(true);
    requestSignupCode({
      name: name.trim(),
      username,
      email: email.trim().toLowerCase(),
      password,
    })
      .then(() => Alert.alert('Code sent', `A new code is on its way to ${email.trim().toLowerCase()}.`))
      .catch((error: unknown) => {
        Alert.alert('Could not resend', error instanceof Error ? error.message : 'Please try again.');
      })
      .finally(() => setLoading(false));
  };

  const formBody = (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      keyboardDismissMode="on-drag"
    >
      {/* Header Brand */}
      <View style={styles.header}>
        <View style={styles.logoBadge}>
          <Image
            source={require('../../assets/icon.png')}
            style={styles.logoImage}
            accessibilityLabel="Yaad logo"
          />
        </View>
        <Text style={styles.brandTitle}>Yaad</Text>
        <Text style={styles.brandSubtitle}>
          {isSignUp && awaitingCode
            ? `Enter the code sent to ${email.trim().toLowerCase()}`
            : isSignUp
              ? 'Pick a username — friends send you reminders with it'
              : 'Welcome back! Organize and conquer your day'}
        </Text>
      </View>

      {/* Switch Tab */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          activeOpacity={0.8}
          style={[styles.tabButton, !isSignUp && styles.activeTabButton]}
          onPress={() => {
            setIsSignUp(false);
            setAwaitingCode(false);
          }}
        >
          <Text style={[styles.tabText, !isSignUp && styles.activeTabText]}>
            Sign in
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.8}
          style={[styles.tabButton, isSignUp && styles.activeTabButton]}
          onPress={() => setIsSignUp(true)}
        >
          <Text style={[styles.tabText, isSignUp && styles.activeTabText]}>
            Sign up
          </Text>
        </TouchableOpacity>
      </View>

      {isSignUp && awaitingCode ? (
        <View style={styles.formCard}>
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Verification code</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="keypad-outline" size={20} color={COLORS.muted} style={styles.inputIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="6-digit code"
                placeholderTextColor={COLORS.faint}
                value={code}
                onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))}
                keyboardType="number-pad"
                maxLength={6}
                autoCapitalize="none"
              />
            </View>
          </View>
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.submitButtonContainer}
            onPress={handleVerify}
            disabled={loading}
          >
            <View style={styles.submitButton}>
              {loading ? (
                <ActivityIndicator size="small" color={COLORS.surface} />
              ) : (
                <Text style={styles.submitButtonText}>Verify email</Text>
              )}
            </View>
          </TouchableOpacity>
          <View style={styles.codeActions}>
            <TouchableOpacity onPress={handleResend} disabled={loading}>
              <Text style={styles.footerLink}>Resend code</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setAwaitingCode(false)} disabled={loading}>
              <Text style={styles.footerText}>Edit details</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
      <View style={styles.formCard}>
        {isSignUp && (
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Full name</Text>
            <View
              style={[
                styles.inputWrapper,
                nameFocused && styles.inputWrapperFocused,
              ]}
            >
              <Ionicons
                name="person-outline"
                size={20}
                color={nameFocused ? COLORS.brand : COLORS.muted}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Jane Doe"
                placeholderTextColor={COLORS.faint}
                value={name}
                onChangeText={setName}
                onFocus={() => setNameFocused(true)}
                onBlur={() => setNameFocused(false)}
                autoCapitalize="words"
              />
            </View>
          </View>
        )}

        {isSignUp && (
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Username</Text>
            <View
              style={[
                styles.inputWrapper,
                usernameFocused && styles.inputWrapperFocused,
                (!!usernameError || availability === 'taken') && styles.inputWrapperError,
                availability === 'available' && styles.inputWrapperAvailable,
              ]}
            >
              <Text
                style={[
                  styles.atPrefix,
                  usernameFocused && styles.atPrefixFocused,
                ]}
              >
                @
              </Text>
              <TextInput
                style={styles.textInput}
                placeholder="yourname"
                placeholderTextColor={COLORS.faint}
                value={username}
                onChangeText={(text) => setUsername(normalizeUsername(text))}
                onFocus={() => setUsernameFocused(true)}
                onBlur={() => setUsernameFocused(false)}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={15}
              />
              {availability === 'checking' && <ActivityIndicator size="small" color={COLORS.brand} />}
              {availability === 'available' && (
                <Ionicons name="checkmark-circle" size={20} color="#10B981" />
              )}
              {(!!usernameError || availability === 'taken') && (
                <Ionicons name="alert-circle" size={20} color={COLORS.badge} />
              )}
            </View>
            {!!usernameError && (
              <Text style={[styles.helperText, styles.helperTextError]}>{usernameError}</Text>
            )}
            {availability === 'taken' && (
              <View style={styles.suggestionBlock}>
                <Text style={[styles.helperText, styles.helperTextError]}>
                  This username has been taken
                </Text>
                {suggestions.length > 0 && (
                  <View style={styles.suggestionRow}>
                    {suggestions.map((suggestion) => (
                      <TouchableOpacity
                        key={suggestion}
                        style={styles.suggestionChip}
                        activeOpacity={0.75}
                        onPress={() => setUsername(suggestion)}
                      >
                        <Text style={styles.suggestionChipText}>@{suggestion}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            )}
            {availability === 'error' && (
              <Text style={[styles.helperText, styles.helperTextError]}>
                Couldn&apos;t check this username. Try again.
              </Text>
            )}
          </View>
        )}

        {isSignUp ? (
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Email address</Text>
            <View
              style={[
                styles.inputWrapper,
                emailFocused && styles.inputWrapperFocused,
              ]}
            >
              <Ionicons
                name="mail-outline"
                size={20}
                color={emailFocused ? COLORS.brand : COLORS.muted}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.textInput}
                placeholder="name@example.com"
                placeholderTextColor={COLORS.faint}
                value={email}
                onChangeText={setEmail}
                onFocus={() => setEmailFocused(true)}
                onBlur={() => setEmailFocused(false)}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
              {email.length > 0 && (
                <TouchableOpacity onPress={() => setEmail('')}>
                  <Ionicons name="close-circle" size={18} color={COLORS.faint} />
                </TouchableOpacity>
              )}
            </View>
          </View>
        ) : (
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Username or Email</Text>
            <View
              style={[
                styles.inputWrapper,
                identifierFocused && styles.inputWrapperFocused,
              ]}
            >
              <Ionicons
                name="at-outline"
                size={20}
                color={identifierFocused ? COLORS.brand : COLORS.muted}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.textInput}
                placeholder="yourname or name@example.com"
                placeholderTextColor={COLORS.faint}
                value={identifier}
                onChangeText={setIdentifier}
                onFocus={() => setIdentifierFocused(true)}
                onBlur={() => setIdentifierFocused(false)}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
              {identifier.length > 0 && (
                <TouchableOpacity onPress={() => setIdentifier('')}>
                  <Ionicons name="close-circle" size={18} color={COLORS.faint} />
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {/* Password Field */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Password</Text>
          <View
            style={[
              styles.inputWrapper,
              passwordFocused && styles.inputWrapperFocused,
            ]}
          >
            <Ionicons
              name="lock-closed-outline"
              size={20}
              color={passwordFocused ? COLORS.brand : COLORS.muted}
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.textInput}
              placeholder="Enter your password"
              placeholderTextColor={COLORS.faint}
              value={password}
              onChangeText={setPassword}
              onFocus={() => setPasswordFocused(true)}
              onBlur={() => setPasswordFocused(false)}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              textContentType={isSignUp ? 'newPassword' : 'password'}
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={COLORS.faint}
              />
            </TouchableOpacity>
          </View>
          {isSignUp && (
            <Text style={styles.passwordHint}>
              At least 8 characters, with a letter and a number.
            </Text>
          )}
        </View>

        {/* Confirm Password Field (Sign Up mode) */}
        {isSignUp && (
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Confirm password</Text>
            <View
              style={[
                styles.inputWrapper,
                confirmPasswordFocused && styles.inputWrapperFocused,
              ]}
            >
              <Ionicons
                name="shield-checkmark-outline"
                size={20}
                color={confirmPasswordFocused ? COLORS.brand : COLORS.muted}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.textInput}
                placeholder="Re-enter your password"
                placeholderTextColor={COLORS.faint}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                onFocus={() => setConfirmPasswordFocused(true)}
                onBlur={() => setConfirmPasswordFocused(false)}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
              />
            </View>
          </View>
        )}

        {/* Options row: Remember Me & Forgot Password */}
        {!isSignUp && (
          <View style={styles.optionsRow}>
            <TouchableOpacity
              style={styles.rememberMeContainer}
              activeOpacity={0.7}
              onPress={() => setRememberMe(!rememberMe)}
            >
              <View
                style={[
                  styles.checkbox,
                  rememberMe && styles.checkboxActive,
                ]}
              >
                {rememberMe && (
                  <Ionicons name="checkmark" size={14} color={COLORS.surface} />
                )}
              </View>
              <Text style={styles.rememberMeText}>Remember me</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setForgotOpen(true)}>
              <Text style={styles.forgotPasswordText}>Forgot password?</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Main CTA Button */}
        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.submitButtonContainer}
          onPress={handleSubmit}
          disabled={loading}
        >
          <View style={styles.submitButton}>
            {loading ? (
              <ActivityIndicator size="small" color={COLORS.surface} />
            ) : (
              <>
                <Text style={styles.submitButtonText}>
                  {isSignUp ? 'Send code' : 'Sign in'}
                </Text>
                <Ionicons
                  name="arrow-forward"
                  size={18}
                  color={COLORS.surface}
                  style={{ marginLeft: 8 }}
                />
              </>
            )}
          </View>
        </TouchableOpacity>
        {isSignUp && (
          <Text style={styles.consentText}>
            By creating an account you agree to the Yaad Terms & Conditions and Privacy Policy.
          </Text>
        )}
      </View>
      )}

      {/* Footer Bottom note */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          {isSignUp
            ? 'Already have an account? '
            : "Don't have an account? "}
        </Text>
        <TouchableOpacity
          onPress={() => {
            setIsSignUp(!isSignUp);
            setAwaitingCode(false);
          }}
        >
          <Text style={styles.footerLink}>
            {isSignUp ? 'Sign in' : 'Sign up'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <LinearGradient
        colors={GRADIENTS.backdrop}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.ambientBlobTopRight} pointerEvents="none" />
      <View style={styles.ambientBlobMidLeft} pointerEvents="none" />
      <View style={styles.ambientBlobBottomRight} pointerEvents="none" />

      {Platform.OS === 'web' ? (
        formBody
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardContainer}
        >
          {formBody}
        </KeyboardAvoidingView>
      )}

      <ForgotPasswordSheet
        visible={forgotOpen}
        initialEmail={identifier}
        onClose={() => setForgotOpen(false)}
        onReset={async (session: AuthResult) => {
          setForgotOpen(false);
          await saveSession(session, rememberMe);
          Alert.alert('Password changed', 'You are signed in. Other devices have been signed out.');
          onLoginSuccess(toUserProfile(session.user));
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    height: Platform.OS === 'web' ? '100%' : undefined,
    width: '100%',
    backgroundColor: COLORS.background,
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
  keyboardContainer: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 36,
  },
  header: {
    alignItems: 'center',
    marginVertical: 18,
  },
  logoImage: {
    width: 72,
    height: 72,
    borderRadius: 22,
  },
  logoBadge: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: COLORS.brand,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
    ...(Platform.OS === 'web'
      ? {
          boxShadow: '0 8px 24px rgba(79, 70, 229, 0.35)',
        }
      : {}),
  },
  brandTitle: {
    fontSize: 30,
    fontFamily: FONTS.extrabold,
    color: COLORS.inkStrong,
    letterSpacing: -0.6,
  },
  brandSubtitle: {
    fontSize: 14,
    fontFamily: FONTS.semibold,
    color: COLORS.muted,
    marginTop: 6,
    textAlign: 'center',
    paddingHorizontal: 16,
    lineHeight: 20,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
    borderRadius: 20,
    padding: 4,
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    ...(Platform.OS === 'web'
      ? {
          backdropFilter: 'blur(12px)',
        }
      : {}),
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 16,
  },
  activeTabButton: {
    backgroundColor: COLORS.surface,
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    ...(Platform.OS === 'web'
      ? {
          boxShadow: '0 4px 12px rgba(79, 70, 229, 0.15)',
        }
      : {}),
  },
  tabText: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: COLORS.muted,
  },
  activeTabText: {
    color: COLORS.brand,
    fontFamily: FONTS.extrabold,
  },
  formCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderRadius: 26,
    padding: 22,
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 4,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    ...(Platform.OS === 'web'
      ? {
          backdropFilter: 'blur(20px)',
          boxShadow: '0 12px 36px rgba(79, 70, 229, 0.12)',
        }
      : {}),
  },
  inputGroup: {
    marginBottom: 16,
  },
  passwordHint: {
    fontSize: 11.5,
    fontFamily: FONTS.semibold,
    color: COLORS.muted,
    marginTop: 6,
    marginLeft: 4,
  },
  consentText: {
    fontSize: 11.5,
    fontFamily: FONTS.semibold,
    color: COLORS.muted,
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 12,
    paddingHorizontal: 8,
  },
  inputLabel: {
    ...TYPE.label,
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    paddingHorizontal: 12,
    height: 48,
  },
  inputWrapperFocused: {
    borderColor: COLORS.brand,
    backgroundColor: COLORS.surface,
    ...(Platform.OS === 'web'
      ? {
          boxShadow: '0 0 0 3px rgba(79, 70, 229, 0.18)',
        }
      : {}),
  },
  inputWrapperError: {
    borderColor: '#FCA5A5',
  },
  inputWrapperAvailable: {
    borderColor: '#6EE7B7',
  },
  suggestionBlock: {
    marginTop: 8,
  },
  suggestionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  suggestionChip: {
    backgroundColor: COLORS.brandSoft,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  suggestionChipText: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.brandDark,
  },
  inputIcon: {
    marginRight: 10,
  },
  atPrefix: {
    fontSize: 17,
    fontFamily: FONTS.extrabold,
    color: COLORS.muted,
    marginRight: 6,
    marginLeft: 2,
  },
  atPrefixFocused: {
    color: COLORS.brand,
  },
  helperText: {
    fontSize: 12,
    fontFamily: FONTS.semibold,
    color: COLORS.muted,
    marginTop: 6,
    marginLeft: 2,
  },
  helperTextError: {
    color: COLORS.danger,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: FONTS.semibold,
    color: COLORS.inkStrong,
    paddingVertical: 0,
    ...(Platform.OS === 'web'
      ? {
          outlineStyle: 'none' as any,
        }
      : {}),
  },
  optionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 20,
  },
  rememberMeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: COLORS.faint,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    backgroundColor: COLORS.surface,
  },
  checkboxActive: {
    backgroundColor: COLORS.brand,
    borderColor: COLORS.brand,
  },
  rememberMeText: {
    fontSize: 13,
    color: COLORS.muted,
    fontFamily: FONTS.medium,
  },
  forgotPasswordText: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.brand,
  },
  submitButtonContainer: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 8,
    backgroundColor: COLORS.brand,
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
    ...(Platform.OS === 'web'
      ? {
          boxShadow: '0 6px 18px rgba(79, 70, 229, 0.3)',
        }
      : {}),
  },
  submitButton: {
    height: 50,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: COLORS.brand,
  },
  submitButtonText: {
    color: COLORS.surface,
    fontSize: 16,
    fontFamily: FONTS.extrabold,
    letterSpacing: 0.2,
  },
  codeActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
  footerText: {
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.muted,
  },
  footerLink: {
    fontSize: 14,
    fontFamily: FONTS.extrabold,
    color: COLORS.brand,
  },
});
