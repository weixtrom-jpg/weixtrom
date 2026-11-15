import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { colors, typography } from '../theme/tokens';

const TAB_ICONS: Record<string, { outline: keyof typeof Ionicons.glyphMap; filled: keyof typeof Ionicons.glyphMap }> = {
  index:    { outline: 'home-outline',          filled: 'home' },
  vehicles: { outline: 'car-outline',           filled: 'car' },
  services: { outline: 'construct-outline',     filled: 'construct' },
  invoices: { outline: 'document-text-outline', filled: 'document-text' },
  profile:  { outline: 'person-outline',        filled: 'person' },
};

export function CustomTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const useBlur = Platform.OS === 'ios';

  const content = (
    <View style={[styles.inner, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const label = (options.title ?? route.name) as string;
        const isFocused = state.index === index;
        const iconSet = TAB_ICONS[route.name] ?? { outline: 'ellipse-outline' as const, filled: 'ellipse' as const };

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name, route.params);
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
            accessibilityLabel={options.tabBarAccessibilityLabel}
            testID={options.tabBarButtonTestID}
            onPress={onPress}
            onLongPress={onLongPress}
            style={styles.tab}
          >
            {/* Active indicator dot on top */}
            <View style={[styles.activeDot, isFocused ? styles.activeDotVisible : styles.activeDotHidden]} />

            <Ionicons
              name={isFocused ? iconSet.filled : iconSet.outline}
              size={22}
              color={isFocused ? colors.navy : colors.textSecondary}
            />
            <Text
              style={[
                styles.label,
                { color: isFocused ? colors.navy : colors.textSecondary },
              ]}
            >
              {label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  if (useBlur) {
    return (
      <BlurView intensity={80} tint="light" style={styles.container}>
        <View style={styles.blurOverlay}>
          {content}
        </View>
      </BlurView>
    );
  }

  // Android fallback: solid semi-transparent background
  return (
    <View style={[styles.container, styles.androidBg]}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  blurOverlay: {
    backgroundColor: 'rgba(255,255,255,0.82)',
  },
  androidBg: {
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  inner: {
    flexDirection: 'row',
    paddingHorizontal: 6,
    paddingTop: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 52,
  },
  activeDot: {
    width: 24,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    marginBottom: 4,
  },
  activeDotVisible: {
    backgroundColor: colors.orange,
  },
  activeDotHidden: {
    backgroundColor: 'transparent',
  },
  label: {
    fontSize: 10,
    fontFamily: typography.semiBold,
    marginTop: 2,
  },
});
