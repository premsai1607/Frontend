import React from 'react';
import { Image, StyleSheet, Text, View, StyleProp, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { UserProfile } from '../types/reminder';

import { COLORS, FONTS, GRADIENTS } from '../theme';
interface UserAvatarProps {
  user?: UserProfile | null;
  size: number;
  style?: StyleProp<ViewStyle>;
}

export default function UserAvatar({ user, size, style }: UserAvatarProps) {
  const initial = (user?.name || user?.username || user?.email || 'A')[0].toUpperCase();
  const shape = { width: size, height: size, borderRadius: size / 2 };

  if (user?.avatarUri) {
    return (
      <View style={[shape, styles.clip, style]}>
        <Image source={{ uri: user.avatarUri }} style={shape} />
      </View>
    );
  }

  return (
    <LinearGradient
      colors={GRADIENTS.brand}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[shape, styles.center, style]}
    >
      <Text style={[styles.initial, { fontSize: size * 0.4 }]}>{initial}</Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
    backgroundColor: COLORS.brandSoft,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontFamily: FONTS.extrabold,
    color: COLORS.surface,
  },
});
