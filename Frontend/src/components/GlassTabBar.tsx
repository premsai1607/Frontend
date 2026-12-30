import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { COLORS, FONTS } from '../theme';
/**
 * Tab configuration with icon mapping
 */
interface TabItemConfig {
  label: string;
  activeIcon: keyof typeof Ionicons.glyphMap;
  inactiveIcon: keyof typeof Ionicons.glyphMap;
  badge?: number;
}

const TAB_CONFIG: Record<string, TabItemConfig> = {
  Home: {
    label: 'Home',
    activeIcon: 'home',
    inactiveIcon: 'home-outline',
  },
  Reminders: {
    label: 'Reminders',
    activeIcon: 'checkbox',
    inactiveIcon: 'checkbox-outline',
  },
  Shared: {
    label: 'Shared',
    activeIcon: 'people',
    inactiveIcon: 'people-outline',
    badge: 2, // Notification badge count for Indian shared tasks & nudges
  },
};

interface GlassTabBarProps {
  state: any;
  descriptors: any;
  navigation: any;
}

/**
 * GlassTabBar - Floating Glassmorphic Bottom Tab Bar for React Navigation
 *
 * Plug into React Navigation:
 * <Tab.Navigator tabBar={(props) => <GlassTabBar {...props} />}>
 */
export default function GlassTabBar({ state, descriptors, navigation }: GlassTabBarProps) {
  const insets = useSafeAreaInsets();

  // Floating offset respecting safe area
  const bottomOffset = Math.max(insets.bottom, 12);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.floatingWrapper, { bottom: bottomOffset }]}
    >
      <View style={styles.glassContainer}>
        {/* Glassmorphic Blur Backdrop */}
        <BlurView
          intensity={Platform.OS === 'ios' ? 70 : 85}
          tint="light"
          experimentalBlurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined}
          style={StyleSheet.absoluteFill}
        />

        {/* Translucent white overlay for frosting */}
        <View style={styles.frostOverlay} />

        {/* Tab Items Row */}
        <View style={styles.tabsRow}>
          {state.routes.map((route: any, index: number) => {
            const { options } = descriptors[route.key] || {};
            const isFocused = state.index === index;
            const routeName = route.name as string;
            const config: TabItemConfig = TAB_CONFIG[routeName] || {
              label: route.name,
              activeIcon: 'ellipse',
              inactiveIcon: 'ellipse-outline',
            };

            const label =
              options?.tabBarLabel !== undefined
                ? options.tabBarLabel
                : options?.title !== undefined
                ? options.title
                : config.label;

            const iconName = isFocused ? config.activeIcon : config.inactiveIcon;
            const hasBadge = !!config.badge && routeName === 'Shared';

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });

              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            };

            const onLongPress = () => {
              navigation.emit({
                type: 'tabLongPress',
                target: route.key,
              });
            };

            return (
              <TouchableOpacity
                key={route.key}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={options?.tabBarAccessibilityLabel}
                testID={options?.tabBarTestID}
                onPress={onPress}
                onLongPress={onLongPress}
                activeOpacity={0.7}
                style={styles.tabItem}
              >
                <View
                  style={[
                    styles.tabPill,
                    isFocused && styles.tabPillActive,
                  ]}
                >
                  <View style={styles.iconWrapper}>
                    <Ionicons
                      name={iconName}
                      size={20}
                      color={isFocused ? COLORS.brand : COLORS.muted}
                    />
                    {/* Red Notification Badge */}
                    {hasBadge && (
                      <View style={styles.badgeContainer}>
                        <Text style={styles.badgeText}>{config.badge}</Text>
                      </View>
                    )}
                  </View>

                  <Text
                    numberOfLines={1}
                    style={[
                      styles.tabLabel,
                      isFocused ? styles.tabLabelActive : styles.tabLabelInactive,
                    ]}
                  >
                    {label}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  floatingWrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 999,
  },
  glassContainer: {
    width: '100%',
    maxWidth: 440,
    height: 64,
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    backgroundColor: Platform.OS === 'web' ? 'rgba(255, 255, 255, 0.78)' : 'transparent',
    ...(Platform.OS === 'web'
      ? {
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          boxShadow: '0 12px 32px rgba(79, 70, 229, 0.16), 0 2px 6px rgba(0, 0, 0, 0.04)',
        }
      : {
          shadowColor: COLORS.brand,
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.18,
          shadowRadius: 18,
          elevation: 10,
        }),
  },
  frostOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
  },
  tabsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 20,
    gap: 6,
  },
  tabPillActive: {
    backgroundColor: 'rgba(79, 70, 229, 0.12)',
  },
  iconWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    letterSpacing: 0.2,
  },
  tabLabelActive: {
    color: COLORS.brand,
    fontFamily: FONTS.extrabold,
  },
  tabLabelInactive: {
    color: COLORS.muted,
    fontFamily: FONTS.semibold,
  },
  badgeContainer: {
    position: 'absolute',
    top: -4,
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
  badgeText: {
    color: COLORS.surface,
    fontSize: 9,
    fontFamily: FONTS.extrabold,
    lineHeight: 11,
  },
});

