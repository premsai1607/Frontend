import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { UserProfile } from '../types/reminder';
import UserAvatar from './UserAvatar';

import { COLORS } from '../theme';
interface ProfileHeaderButtonProps {
  user: UserProfile;
  onPress: () => void;
}

export default function ProfileHeaderButton({ user, onPress }: ProfileHeaderButtonProps) {
  return (
    <TouchableOpacity
      style={styles.button}
      onPress={onPress}
      activeOpacity={0.8}
      testID="open-profile"
      accessibilityRole="button"
      accessibilityLabel="Open profile"
    >
      <UserAvatar user={user} size={44} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: COLORS.brandLight,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.brandLight,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
});
