import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import { colors, typography, radii, shadows, spacing } from '../../theme/tokens';

export default function HomeTab() {
  const { user } = useAuth();

  const greeting = user ? `Hola, ${user.firstName}` : 'Hola';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.greeting}>{greeting}</Text>
      <Text style={styles.subtitle}>Tu resumen de hoy</Text>

      {/* Alertas legales */}
      <View style={styles.card}>
        <View style={styles.cardTitleRow}>
          <Text style={styles.cardTitle}>Alertas legales</Text>
          <View style={styles.iconBox}>
            <Ionicons name="alert-circle-outline" size={20} color={colors.navy} />
          </View>
        </View>
        <Text style={styles.emptyText}>No tienes alertas proximas</Text>
      </View>

      {/* Servicios activos */}
      <View style={styles.card}>
        <View style={styles.cardTitleRow}>
          <Text style={styles.cardTitle}>Servicios activos</Text>
          <View style={styles.iconBox}>
            <Ionicons name="construct-outline" size={20} color={colors.navy} />
          </View>
        </View>
        <Text style={styles.emptyText}>No tienes servicios en curso</Text>
      </View>

      {/* Facturas pendientes */}
      <View style={styles.card}>
        <View style={styles.cardTitleRow}>
          <Text style={styles.cardTitle}>Facturas pendientes</Text>
          <View style={styles.iconBox}>
            <Ionicons name="receipt-outline" size={20} color={colors.navy} />
          </View>
        </View>
        <Text style={styles.emptyText}>Estas al dia con tus pagos</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg },
  greeting: {
    fontSize: 24,
    fontFamily: typography.bold,
    color: colors.navy,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: typography.regular,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    padding: 18,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  cardTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  cardTitle: {
    fontSize: 16,
    fontFamily: typography.semiBold,
    color: colors.textPrimary,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: radii.iconBox,
    backgroundColor: colors.badgeNavy.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 14,
    fontFamily: typography.regular,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingVertical: spacing.lg,
  },
});
