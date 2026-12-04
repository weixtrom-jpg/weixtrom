import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, radii, shadows, spacing } from '../../theme/tokens';

export default function InvoicesTab() {
  return (
    <View style={styles.container}>
      <View style={styles.emptyContainer}>
        <View style={styles.iconBox}>
          <Ionicons name="document-text-outline" size={28} color={colors.navy} />
        </View>
        <Text style={styles.emptyTitle}>Sin facturas</Text>
        <Text style={styles.emptyText}>
          Tus facturas apareceran aqui cuando completes un servicio.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, padding: spacing.lg },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: radii.iconBox,
    backgroundColor: colors.badgeNavy.bg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: typography.semiBold,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: typography.regular,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
