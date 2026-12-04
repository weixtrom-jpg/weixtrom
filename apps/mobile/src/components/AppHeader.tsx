import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, radii, sizes } from '../theme/tokens';

export function AppHeader() {
  const insets = useSafeAreaInsets();

  return (
    <LinearGradient
      colors={[colors.navyDark, colors.navy, colors.navyLight]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      style={[styles.container, { paddingTop: insets.top + 10 }]}
    >
      {/* Logo box */}
      <View style={styles.logoBox}>
        <Ionicons name="build" size={18} color={colors.white} />
      </View>

      <Text style={styles.brand}>WEIXTROM</Text>

      <View style={styles.spacer} />

      {/* Notification bell */}
      <View style={styles.bellWrap}>
        <Ionicons name="notifications-outline" size={18} color={colors.white} />
        <View style={styles.bellDot} />
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    height: sizes.headerHeight + 40, // 60 + extra for safe area
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  logoBox: {
    width: 34,
    height: 34,
    borderRadius: radii.iconBox,
    backgroundColor: colors.orange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    color: colors.white,
    fontFamily: typography.bold,
    fontSize: 15,
    letterSpacing: 15 * 0.14,
    marginLeft: 10,
  },
  spacer: {
    flex: 1,
  },
  bellWrap: {
    position: 'relative',
    padding: 4,
  },
  bellDot: {
    position: 'absolute',
    top: 3,
    right: 2,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.orange,
  },
});
