import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Modal,
  Platform,
  Alert,
  KeyboardAvoidingView,
  Pressable,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import UserAvatar from '../components/UserAvatar';
import { UserProfile } from '../types/reminder';
import { normalizeUsername, getUsernameError } from '../utils/username';
import { AuthRequestError, getPasswordError, resolveAvatarUrl } from '../api/auth';
import {
  changePassword,
  deleteAccount,
  fetchProfile,
  removeProfilePhoto,
  signOutEverywhere,
  updateProfile,
  uploadProfilePhoto,
} from '../api/profile';
import { PublicUser } from '../api/connections';
import { listBlockedUsers, unblockUser } from '../api/safety';
import {
  LegalDocument,
  PRIVACY_POLICY,
  TERMS_AND_CONDITIONS,
} from '../constants/legal';

import { COLORS, FONTS, GRADIENTS, TYPE, DECOR } from '../theme';
type ProfilePage = 'main' | 'edit' | 'security' | 'blocked' | 'privacy' | 'terms';

const SUPPORT_EMAIL = 'support@yaad.app';

interface ProfileScreenProps {
  user: UserProfile;
  onClose: () => void;
  onUpdateUser: (user: UserProfile) => void;
  onSignOut: () => void;
  onDeleteAccount: () => void;
}

// iOS can't present the picker while the sheet modal is still animating out.
const waitForSheetDismiss = () =>
  new Promise((resolve) => setTimeout(resolve, Platform.OS === 'ios' ? 400 : 0));

export default function ProfileScreen({
  user,
  onClose,
  onUpdateUser,
  onSignOut,
  onDeleteAccount,
}: ProfileScreenProps) {
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [serverUsernameError, setServerUsernameError] = useState<string | null>(null);

  const [page, setPage] = useState<ProfilePage>('main');
  const [isPhotoSheetOpen, setIsPhotoSheetOpen] = useState(false);
  const [isLogoutSheetOpen, setIsLogoutSheetOpen] = useState(false);
  const [isDeleteSheetOpen, setIsDeleteSheetOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [securityBusy, setSecurityBusy] = useState(false);

  const [blocked, setBlocked] = useState<PublicUser[] | null>(null);
  const [blockedError, setBlockedError] = useState<string | null>(null);

  const deleteConfirmed =
    normalizeUsername(deleteConfirmText) === user.username && deletePassword.length > 0;

  const openDeleteSheet = () => {
    setDeleteConfirmText('');
    setDeletePassword('');
    setIsDeleteSheetOpen(true);
  };

  const handleDeleteAccount = async () => {
    if (!deleteConfirmed || deleting) return;
    setDeleting(true);
    try {
      await deleteAccount(deletePassword);
      setIsDeleteSheetOpen(false);
      onDeleteAccount();
      Alert.alert('Account deleted', 'Your account and all of its data have been permanently deleted.');
    } catch (error) {
      Alert.alert(
        'Account not deleted',
        error instanceof Error ? error.message : 'Please try again.'
      );
    } finally {
      setDeleting(false);
    }
  };

  const openSecurity = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setShowPasswords(false);
    setPage('security');
  };

  const handleChangePassword = async () => {
    if (securityBusy) return;
    if (!currentPassword) {
      Alert.alert('Current password', 'Enter your current password.');
      return;
    }
    const passwordError = getPasswordError(newPassword);
    if (passwordError) {
      Alert.alert('Choose a stronger password', passwordError);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      Alert.alert('Mismatch', 'The new passwords do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      Alert.alert('Same password', 'Pick a password you have not used here before.');
      return;
    }
    setSecurityBusy(true);
    try {
      onUpdateUser(await changePassword(currentPassword, newPassword));
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      Alert.alert('Password changed', 'Your other devices have been signed out.');
      setPage('main');
    } catch (error) {
      Alert.alert('Password not changed', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setSecurityBusy(false);
    }
  };

  const handleSignOutEverywhere = () => {
    Alert.alert(
      'Sign out everywhere?',
      'This signs you out on every device, including this one.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign out',
          style: 'destructive',
          onPress: async () => {
            setSecurityBusy(true);
            try {
              await signOutEverywhere();
              onSignOut();
            } catch (error) {
              Alert.alert('Could not sign out', error instanceof Error ? error.message : 'Please try again.');
            } finally {
              setSecurityBusy(false);
            }
          },
        },
      ]
    );
  };

  const openBlocked = () => {
    setPage('blocked');
    setBlocked(null);
    setBlockedError(null);
    listBlockedUsers()
      .then(setBlocked)
      .catch((error) =>
        setBlockedError(error instanceof Error ? error.message : 'Could not load blocked people')
      );
  };

  const handleUnblock = (person: PublicUser) => {
    Alert.alert(`Unblock @${person.username}?`, 'They will be able to find you and send you friend requests again.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Unblock',
        onPress: async () => {
          try {
            await unblockUser(person.username);
            setBlocked((current) => current?.filter((item) => item.id !== person.id) ?? null);
          } catch (error) {
            Alert.alert('Could not unblock', error instanceof Error ? error.message : 'Please try again.');
          }
        },
      },
    ]);
  };

  const contactSupport = () => {
    const subject = encodeURIComponent(`Yaad support (@${user.username})`);
    Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}`).catch(() =>
      Alert.alert('Contact support', `Email us at ${SUPPORT_EMAIL}`)
    );
  };

  const [editName, setEditName] = useState(user.name);
  const [editUsername, setEditUsername] = useState(user.username);

  const editUsernameError = getUsernameError(editUsername) ?? serverUsernameError;

  useEffect(() => {
    let cancelled = false;
    fetchProfile()
      .then((profile) => {
        if (!cancelled) onUpdateUser(profile);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [onUpdateUser]);

  const openEdit = () => {
    setEditName(user.name);
    setEditUsername(user.username);
    setPage('edit');
  };

  const handleSaveProfile = async () => {
    if (saving) return;
    if (!editName.trim()) {
      Alert.alert('Missing name', 'Please enter your name.');
      return;
    }
    const formatError = getUsernameError(editUsername);
    if (!editUsername || formatError) {
      Alert.alert('Invalid username', formatError ?? 'Please enter a username.');
      return;
    }
    setSaving(true);
    setServerUsernameError(null);
    try {
      const profile = await updateProfile({
        name: editName.trim(),
        username: editUsername,
      });
      onUpdateUser(profile);
      setPage('main');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not save profile';
      const details = error instanceof AuthRequestError ? error.details : undefined;
      if (details?.field === 'username') {
        const ideas = details.suggestions?.length ? ` Try ${details.suggestions.join(', ')}` : '';
        setServerUsernameError(`${message}.${ideas}`);
      }
      Alert.alert('Profile not saved', message);
    } finally {
      setSaving(false);
    }
  };

  const applyPhoto = async (asset: { uri: string; mimeType?: string | null; fileName?: string | null }) => {
    const previous = user.avatarUri;
    onUpdateUser({ ...user, avatarUri: asset.uri });
    setPhotoBusy(true);
    try {
      onUpdateUser(await uploadProfilePhoto(asset));
    } catch (error) {
      onUpdateUser({ ...user, avatarUri: previous });
      Alert.alert(
        'Photo not saved',
        error instanceof Error ? error.message : 'Could not upload photo'
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  const pickFromLibrary = async () => {
    setIsPhotoSheetOpen(false);
    await waitForSheetDismiss();
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      shape: 'oval',
      quality: 0.7,
    });
    if (!result.canceled) {
      await applyPhoto(result.assets[0]);
    }
  };

  const takePhoto = async () => {
    setIsPhotoSheetOpen(false);
    await waitForSheetDismiss();
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Camera access needed',
        'Allow camera access in Settings to take a profile photo.'
      );
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      shape: 'oval',
      quality: 0.7,
    });
    if (!result.canceled) {
      await applyPhoto(result.assets[0]);
    }
  };

  const removePhoto = async () => {
    setIsPhotoSheetOpen(false);
    const previous = user.avatarUri;
    onUpdateUser({ ...user, avatarUri: undefined });
    setPhotoBusy(true);
    try {
      onUpdateUser(await removeProfilePhoto());
    } catch (error) {
      onUpdateUser({ ...user, avatarUri: previous });
      Alert.alert(
        'Photo not removed',
        error instanceof Error ? error.message : 'Could not remove photo'
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  const renderTopBar = (title: string, onBack: () => void, right?: React.ReactNode) => (
    <View style={styles.topBar}>
      <TouchableOpacity style={styles.topBarBtn} onPress={onBack} activeOpacity={0.8}>
        <Ionicons name="chevron-back" size={22} color={COLORS.ink} />
      </TouchableOpacity>
      <Text style={styles.topBarTitle}>{title}</Text>
      <View style={styles.topBarRight}>{right}</View>
    </View>
  );

  const renderMenuRow = (
    icon: keyof typeof Ionicons.glyphMap,
    iconColor: string,
    iconBg: string,
    label: string,
    onPress: () => void,
    isLast = false
  ) => (
    <TouchableOpacity
      style={[styles.menuRow, !isLast && styles.menuRowDivider]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={[styles.menuIcon, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={18} color={iconColor} />
      </View>
      <Text style={styles.menuLabel}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={COLORS.lineStrong} />
    </TouchableOpacity>
  );

  const renderLegal = (doc: LegalDocument) => (
    <>
      {renderTopBar(doc.title, () => setPage('main'))}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.card}>
          <Text style={styles.legalUpdated}>Last updated: {doc.updated}</Text>
          <Text style={styles.legalIntro}>{doc.intro}</Text>
          {doc.sections.map((section) => (
            <View key={section.heading} style={styles.legalSection}>
              <Text style={styles.legalHeading}>{section.heading}</Text>
              <Text style={styles.legalBody}>{section.body}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </>
  );

  const renderEdit = () => (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {renderTopBar(
        'Edit profile',
        () => setPage('main'),
        <TouchableOpacity onPress={handleSaveProfile} disabled={saving} activeOpacity={0.8}>
          <Text style={styles.saveText}>{saving ? 'Saving' : 'Save'}</Text>
        </TouchableOpacity>
      )}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.editAvatarBox}>
          <TouchableOpacity onPress={() => setIsPhotoSheetOpen(true)} activeOpacity={0.85}>
            <UserAvatar user={user} size={96} style={styles.avatarRing} />
            <View style={styles.cameraBadge}>
              <Ionicons name="camera" size={16} color={COLORS.surface} />
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.inputLabel}>Full name</Text>
          <View style={styles.inputWrapper}>
            <Ionicons name="person-outline" size={18} color={COLORS.muted} />
            <TextInput
              style={styles.textInput}
              value={editName}
              onChangeText={setEditName}
              placeholder="Your name"
              placeholderTextColor={COLORS.faint}
              autoCapitalize="words"
            />
          </View>

          <Text style={styles.inputLabel}>Username</Text>
          <View
            style={[
              styles.inputWrapper,
              !!editUsernameError && styles.inputWrapperError,
            ]}
          >
            <Text style={styles.atPrefix}>@</Text>
            <TextInput
              style={styles.textInput}
              value={editUsername}
              onChangeText={(text) => {
                setServerUsernameError(null);
                setEditUsername(normalizeUsername(text));
              }}
              placeholder="yourname"
              placeholderTextColor={COLORS.faint}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={15}
            />
            {!editUsernameError && editUsername.length > 0 && (
              <Ionicons name="checkmark-circle" size={18} color="#10B981" />
            )}
          </View>
          <Text style={[styles.helperText, !!editUsernameError && styles.helperTextError]}>
            {editUsernameError ?? 'Friends find you and send reminders with this'}
          </Text>

          <Text style={styles.inputLabel}>Email</Text>
          <View style={[styles.inputWrapper, styles.inputWrapperLocked]}>
            <Ionicons name="mail-outline" size={18} color={COLORS.faint} />
            <Text style={[styles.textInput, styles.lockedText]} numberOfLines={1}>
              {user.email}
            </Text>
            <Ionicons name="lock-closed" size={14} color={COLORS.faint} />
          </View>
          <Text style={styles.helperText}>
            To change your email, contact {SUPPORT_EMAIL} from this address.
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.primaryBtn, saving && styles.primaryBtnDisabled]}
          onPress={handleSaveProfile}
          disabled={saving}
          activeOpacity={0.85}
        >
          <LinearGradient
            colors={GRADIENTS.brand}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.primaryBtnGradient}
          >
            {saving ? (
              <ActivityIndicator color={COLORS.surface} />
            ) : (
              <Text style={styles.primaryBtnText}>Save changes</Text>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );

  const renderPasswordInput = (
    label: string,
    value: string,
    onChange: (text: string) => void,
    kind: 'current' | 'new'
  ) => (
    <>
      <Text style={styles.inputLabel}>{label}</Text>
      <View style={styles.inputWrapper}>
        <Ionicons name="lock-closed-outline" size={18} color={COLORS.muted} />
        <TextInput
          style={styles.textInput}
          value={value}
          onChangeText={onChange}
          placeholder={kind === 'new' ? 'At least 8 characters, a letter and a number' : 'Current password'}
          placeholderTextColor={COLORS.faint}
          secureTextEntry={!showPasswords}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={kind === 'new' ? 'new-password' : 'current-password'}
          textContentType={kind === 'new' ? 'newPassword' : 'password'}
        />
      </View>
    </>
  );

  const renderSecurity = () => (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {renderTopBar('Password & security', () => setPage('main'))}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.sectionTitle}>Change password</Text>
        <View style={styles.card}>
          {renderPasswordInput('Current password', currentPassword, setCurrentPassword, 'current')}
          {renderPasswordInput('New password', newPassword, setNewPassword, 'new')}
          {renderPasswordInput('Confirm new password', confirmNewPassword, setConfirmNewPassword, 'new')}
          <TouchableOpacity onPress={() => setShowPasswords((value) => !value)} style={styles.showToggle}>
            <Ionicons name={showPasswords ? 'eye-off-outline' : 'eye-outline'} size={16} color={COLORS.brand} />
            <Text style={styles.showToggleText}>{showPasswords ? 'Hide passwords' : 'Show passwords'}</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.primaryBtn, securityBusy && styles.primaryBtnDisabled]}
          onPress={handleChangePassword}
          disabled={securityBusy}
          activeOpacity={0.85}
        >
          <LinearGradient
            colors={GRADIENTS.brand}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.primaryBtnGradient}
          >
            {securityBusy ? (
              <ActivityIndicator color={COLORS.surface} />
            ) : (
              <Text style={styles.primaryBtnText}>Change password</Text>
            )}
          </LinearGradient>
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>Sessions</Text>
        <View style={styles.menuCard}>
          {renderMenuRow(
            'phone-portrait-outline',
            COLORS.danger,
            COLORS.dangerSoft,
            'Sign out on all devices',
            handleSignOutEverywhere,
            true
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );

  const renderBlocked = () => (
    <>
      {renderTopBar('Blocked people', () => setPage('main'))}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.blockedIntro}>
          Blocked people can&apos;t find you, add you, or send you reminders. They are not told that you
          blocked them.
        </Text>
        <View style={styles.card}>
          {blockedError ? (
            <Text style={styles.blockedEmpty}>{blockedError}</Text>
          ) : blocked == null ? (
            <ActivityIndicator color={COLORS.brand} />
          ) : blocked.length === 0 ? (
            <Text style={styles.blockedEmpty}>You haven&apos;t blocked anyone.</Text>
          ) : (
            blocked.map((person, index) => (
              <View
                key={person.id}
                style={[styles.blockedRow, index < blocked.length - 1 && styles.menuRowDivider]}
              >
                <UserAvatar
                  user={{
                    id: person.id,
                    name: person.name,
                    username: person.username,
                    email: '',
                    avatarUri: resolveAvatarUrl(person.avatarUrl),
                  }}
                  size={40}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.blockedName}>{person.name}</Text>
                  <Text style={styles.blockedUsername}>@{person.username}</Text>
                </View>
                <TouchableOpacity style={styles.unblockBtn} onPress={() => handleUnblock(person)}>
                  <Text style={styles.unblockText}>Unblock</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </>
  );

  const renderMain = () => (
    <>
      {renderTopBar('Profile', onClose)}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <LinearGradient
          colors={GRADIENTS.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <TouchableOpacity onPress={() => setIsPhotoSheetOpen(true)} activeOpacity={0.85}>
            <UserAvatar user={user} size={88} style={styles.heroAvatar} />
            <View style={styles.cameraBadge}>
              <Ionicons name="camera" size={14} color={COLORS.surface} />
            </View>
          </TouchableOpacity>

          <Text style={styles.heroName}>{user.name || 'Yaad user'}</Text>
          {!!user.username && <Text style={styles.heroUsername}>@{user.username}</Text>}
        </LinearGradient>

        <Text style={styles.sectionTitle}>Account</Text>
        <View style={styles.menuCard}>
          {renderMenuRow('person-circle-outline', COLORS.brand, COLORS.brandSoft, 'Edit profile', openEdit)}
          {renderMenuRow('key-outline', COLORS.violet, COLORS.background, 'Password & security', openSecurity)}
          {renderMenuRow('ban-outline', COLORS.danger, COLORS.dangerSoft, 'Blocked people', openBlocked, true)}
        </View>

        <Text style={styles.sectionTitle}>Help</Text>
        <View style={styles.menuCard}>
          {renderMenuRow('mail-outline', '#0284C7', '#E0F2FE', 'Contact support', contactSupport, true)}
        </View>

        <Text style={styles.sectionTitle}>Legal</Text>
        <View style={styles.menuCard}>
          {renderMenuRow('shield-checkmark-outline', COLORS.success, COLORS.successSoft, 'Privacy policy', () =>
            setPage('privacy')
          )}
          {renderMenuRow(
            'document-text-outline',
            COLORS.warning,
            COLORS.warningSoft,
            'Terms & conditions',
            () => setPage('terms'),
            true
          )}
        </View>

        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={() => setIsLogoutSheetOpen(true)}
          activeOpacity={0.85}
        >
          <Ionicons name="log-out-outline" size={20} color={COLORS.badge} />
          <Text style={styles.logoutText}>Log out</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.deleteAccountBtn}
          onPress={openDeleteSheet}
          activeOpacity={0.7}
        >
          <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
          <Text style={styles.deleteAccountText}>Delete account</Text>
        </TouchableOpacity>

        <Text style={styles.versionText}>Yaad · Version 1.0.0</Text>
      </ScrollView>
    </>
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

      {page === 'edit'
        ? renderEdit()
        : page === 'security'
        ? renderSecurity()
        : page === 'blocked'
        ? renderBlocked()
        : page === 'privacy'
        ? renderLegal(PRIVACY_POLICY)
        : page === 'terms'
        ? renderLegal(TERMS_AND_CONDITIONS)
        : renderMain()}

      {/* Profile photo options */}
      <Modal
        visible={isPhotoSheetOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsPhotoSheetOpen(false)}
      >
        <Pressable style={styles.sheetOverlay} onPress={() => setIsPhotoSheetOpen(false)}>
          <Pressable style={styles.sheetCard}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Profile photo</Text>

            <TouchableOpacity style={styles.sheetOption} onPress={pickFromLibrary}>
              <View style={[styles.menuIcon, { backgroundColor: COLORS.brandSoft }]}>
                <Ionicons name="images-outline" size={18} color={COLORS.brand} />
              </View>
              <Text style={styles.sheetOptionText}>Choose from gallery</Text>
            </TouchableOpacity>

            {Platform.OS !== 'web' && (
              <TouchableOpacity style={styles.sheetOption} onPress={takePhoto}>
                <View style={[styles.menuIcon, { backgroundColor: COLORS.background }]}>
                  <Ionicons name="camera-outline" size={18} color={COLORS.violet} />
                </View>
                <Text style={styles.sheetOptionText}>Take a photo</Text>
              </TouchableOpacity>
            )}

            {!!user.avatarUri && (
              <TouchableOpacity style={styles.sheetOption} onPress={removePhoto}>
                <View style={[styles.menuIcon, { backgroundColor: COLORS.dangerSoft }]}>
                  <Ionicons name="trash-outline" size={18} color={COLORS.badge} />
                </View>
                <Text style={[styles.sheetOptionText, { color: COLORS.badge }]}>
                  Remove photo
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.sheetCancel}
              onPress={() => setIsPhotoSheetOpen(false)}
            >
              <Text style={styles.sheetCancelText}>Cancel</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Logout confirmation */}
      <Modal
        visible={isLogoutSheetOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsLogoutSheetOpen(false)}
      >
        <Pressable style={styles.sheetOverlay} onPress={() => setIsLogoutSheetOpen(false)}>
          <Pressable style={styles.sheetCard}>
            <View style={styles.sheetHandle} />
            <View style={styles.logoutIconCircle}>
              <Ionicons name="log-out-outline" size={28} color={COLORS.badge} />
            </View>
            <Text style={[styles.sheetTitle, { textAlign: 'center' }]}>Log out?</Text>
            <Text style={styles.sheetSubtitle}>
              You&apos;ll need to sign in again to see your reminders.
            </Text>
            <View style={styles.sheetActionsRow}>
              <TouchableOpacity
                style={[styles.sheetActionBtn, styles.sheetActionCancel]}
                onPress={() => setIsLogoutSheetOpen(false)}
              >
                <Text style={styles.sheetCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.sheetActionBtn, styles.sheetActionDanger]}
                onPress={() => {
                  setIsLogoutSheetOpen(false);
                  onSignOut();
                }}
              >
                <Text style={styles.sheetDangerText}>Log out</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Delete account confirmation */}
      <Modal
        visible={isDeleteSheetOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsDeleteSheetOpen(false)}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable style={styles.sheetOverlay} onPress={() => setIsDeleteSheetOpen(false)}>
            <Pressable style={styles.sheetCard}>
              <View style={styles.sheetHandle} />
              <View style={styles.logoutIconCircle}>
                <Ionicons name="warning-outline" size={28} color={COLORS.danger} />
              </View>
              <Text style={[styles.sheetTitle, { textAlign: 'center' }]}>
                Delete your account?
              </Text>
              <Text style={styles.sheetSubtitle}>
                This permanently deletes your profile, photo, reminders, friends and shared
                reminders from our servers. This can&apos;t be undone.
              </Text>

              <Text style={styles.inputLabel}>
                Type @{user.username} to confirm
              </Text>
              <View
                style={[
                  styles.inputWrapper,
                  deleteConfirmed && styles.inputWrapperDanger,
                ]}
              >
                <Text style={[styles.atPrefix, { color: COLORS.danger }]}>@</Text>
                <TextInput
                  style={styles.textInput}
                  value={deleteConfirmText}
                  onChangeText={setDeleteConfirmText}
                  placeholder={user.username}
                  placeholderTextColor={COLORS.lineStrong}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              <Text style={styles.inputLabel}>Your password</Text>
              <View style={styles.inputWrapper}>
                <Ionicons name="lock-closed-outline" size={18} color={COLORS.danger} />
                <TextInput
                  style={styles.textInput}
                  value={deletePassword}
                  onChangeText={setDeletePassword}
                  placeholder="Enter your password"
                  placeholderTextColor={COLORS.lineStrong}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="current-password"
                />
              </View>

              <View style={[styles.sheetActionsRow, { marginTop: 18 }]}>
                <TouchableOpacity
                  style={[styles.sheetActionBtn, styles.sheetActionCancel]}
                  onPress={() => setIsDeleteSheetOpen(false)}
                >
                  <Text style={styles.sheetCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.sheetActionBtn,
                    styles.sheetActionDanger,
                    (!deleteConfirmed || deleting) && styles.sheetActionDisabled,
                  ]}
                  disabled={!deleteConfirmed || deleting}
                  onPress={handleDeleteAccount}
                >
                  {deleting ? (
                    <ActivityIndicator color={COLORS.surface} />
                  ) : (
                    <Text style={styles.sheetDangerText}>Delete forever</Text>
                  )}
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  inputWrapperLocked: {
    backgroundColor: COLORS.lineSoft,
  },
  lockedText: {
    color: COLORS.muted,
    paddingVertical: 0,
  },
  showToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
    alignSelf: 'flex-start',
  },
  showToggleText: {
    fontSize: 13,
    fontFamily: FONTS.extrabold,
    color: COLORS.brand,
  },
  blockedIntro: {
    fontSize: 13,
    fontFamily: FONTS.semibold,
    color: COLORS.muted,
    lineHeight: 19,
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  blockedEmpty: {
    fontSize: 14,
    fontFamily: FONTS.semibold,
    color: COLORS.muted,
    textAlign: 'center',
    paddingVertical: 8,
  },
  blockedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  blockedName: {
    fontSize: 14,
    fontFamily: FONTS.extrabold,
    color: COLORS.ink,
  },
  blockedUsername: {
    fontSize: 12.5,
    fontFamily: FONTS.semibold,
    color: COLORS.muted,
    marginTop: 1,
  },
  unblockBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: COLORS.brandSoft,
  },
  unblockText: {
    fontSize: 13,
    fontFamily: FONTS.extrabold,
    color: COLORS.brand,
  },
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  ambientBlobTopRight: {
    ...DECOR.blobViolet,
  },
  ambientBlobMidLeft: {
    ...DECOR.blobCyan,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 40,
  },

  /* Top bar */
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  topBarBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 3,
  },
  topBarTitle: {
    fontSize: 18,
    fontFamily: FONTS.extrabold,
    color: COLORS.inkStrong,
  },
  topBarRight: {
    minWidth: 40,
    alignItems: 'flex-end',
  },
  saveText: {
    fontSize: 15,
    fontFamily: FONTS.extrabold,
    color: COLORS.brand,
  },

  /* Hero */
  heroCard: {
    borderRadius: 26,
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: 'center',
    overflow: 'hidden',
    marginTop: 6,
    marginBottom: 22,
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 8,
  },
  heroAvatar: {
    borderWidth: 3,
    borderColor: COLORS.surface,
  },
  avatarRing: {
    borderWidth: 3,
    borderColor: COLORS.surface,
  },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.ink,
    borderWidth: 2,
    borderColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroName: {
    fontSize: 22,
    fontFamily: FONTS.extrabold,
    color: COLORS.surface,
    letterSpacing: -0.4,
    marginTop: 14,
    textAlign: 'center',
  },
  heroUsername: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: 'rgba(255, 255, 255, 0.88)',
    marginTop: 4,
  },

  /* Menu */
  sectionTitle: {
    ...TYPE.label,
    marginBottom: 8,
    marginLeft: 4,
  },
  menuCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 14,
    marginBottom: 20,
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 12,
  },
  menuRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.brandSoft,
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: {
    flex: 1,
    fontSize: 15,
    fontFamily: FONTS.bold,
    color: COLORS.inkStrong,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerSoft,
    borderRadius: 18,
    paddingVertical: 15,
    marginTop: 4,
  },
  logoutText: {
    fontSize: 15,
    fontFamily: FONTS.extrabold,
    color: COLORS.badge,
  },
  deleteAccountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    marginTop: 6,
  },
  deleteAccountText: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: COLORS.danger,
  },
  versionText: {
    textAlign: 'center',
    fontSize: 12,
    fontFamily: FONTS.semibold,
    color: COLORS.textSecondary,
    marginTop: 18,
  },

  /* Shared card */
  card: {
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    padding: 18,
    marginBottom: 18,
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },

  /* Edit */
  editAvatarBox: {
    alignItems: 'center',
    marginVertical: 14,
  },
  inputLabel: {
    ...TYPE.label,
    marginBottom: 6,
    marginTop: 10,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    paddingHorizontal: 12,
    height: 48,
  },
  inputWrapperError: {
    borderColor: '#FCA5A5',
  },
  inputWrapperDanger: {
    borderColor: COLORS.danger,
  },
  atPrefix: {
    fontSize: 17,
    fontFamily: FONTS.extrabold,
    color: COLORS.brand,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: FONTS.semibold,
    color: COLORS.inkStrong,
    paddingVertical: 0,
    ...(Platform.OS === 'web' ? { outlineStyle: 'none' as any } : {}),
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
  primaryBtnDisabled: {
    opacity: 0.7,
  },
  primaryBtn: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  primaryBtnGradient: {
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 16,
    fontFamily: FONTS.extrabold,
    color: COLORS.surface,
  },

  /* Legal */
  legalUpdated: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.brandLight,
    marginBottom: 10,
  },
  legalIntro: {
    fontSize: 14,
    fontFamily: FONTS.medium,
    color: COLORS.text,
    lineHeight: 21,
    marginBottom: 6,
  },
  legalSection: {
    marginTop: 14,
  },
  legalHeading: {
    fontSize: 15,
    fontFamily: FONTS.extrabold,
    color: COLORS.inkStrong,
    marginBottom: 6,
  },
  legalBody: {
    fontSize: 14,
    fontFamily: FONTS.medium,
    color: COLORS.textSecondary,
    lineHeight: 21,
  },

  /* Bottom sheets */
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    paddingBottom: 32,
  },
  sheetHandle: {
    width: 44,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: COLORS.line,
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetTitle: {
    fontSize: 18,
    fontFamily: FONTS.extrabold,
    color: COLORS.inkStrong,
    marginBottom: 10,
  },
  sheetSubtitle: {
    fontSize: 14,
    fontFamily: FONTS.medium,
    color: COLORS.muted,
    textAlign: 'center',
    marginBottom: 20,
  },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  sheetOptionText: {
    fontSize: 15,
    fontFamily: FONTS.bold,
    color: COLORS.inkStrong,
  },
  sheetCancel: {
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: 8,
    borderRadius: 14,
    backgroundColor: COLORS.lineSoft,
  },
  sheetCancelText: {
    fontSize: 15,
    fontFamily: FONTS.extrabold,
    color: COLORS.textSecondary,
  },
  logoutIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  sheetActionBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 14,
  },
  sheetActionCancel: {
    backgroundColor: COLORS.lineSoft,
  },
  sheetActionDanger: {
    backgroundColor: COLORS.badge,
  },
  sheetActionDisabled: {
    opacity: 0.4,
  },
  sheetDangerText: {
    fontSize: 15,
    fontFamily: FONTS.extrabold,
    color: COLORS.surface,
  },
});
