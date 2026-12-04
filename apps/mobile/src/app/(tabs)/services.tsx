import { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../lib/api';
import { colors, typography, radii, shadows, spacing, sizes } from '../../theme/tokens';

// ---- Types ----

interface DiagnosticVehicle {
  brand: string;
  model: string;
  year: number;
  plate: string;
}

interface DiagnosticItem {
  id: string;
  description: string;
  status: 'PENDING' | 'TAKEN' | 'DIAGNOSED' | 'EXPIRED';
  vehicle: DiagnosticVehicle;
  createdAt: string;
}

interface DiagnosticsResponse {
  data: DiagnosticItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface QuotationVehicle {
  brand: string;
  model: string;
  year: number;
  plate: string;
}

interface QuotationItem {
  id: string;
  description: string;
  status: 'DRAFT' | 'SENT' | 'APPROVED' | 'REJECTED';
  total: number;
  vehicle: QuotationVehicle;
  createdAt: string;
}

interface QuotationsResponse {
  data: QuotationItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ---- Helpers ----

const STATUS_CONFIG: Record<string, { label: string; bg: string; color: string }> = {
  PENDING: { label: 'Pendiente', bg: colors.badgeGray.bg, color: colors.badgeGray.fg },
  TAKEN: { label: 'En atencion', bg: colors.badgeOrange.bg, color: colors.badgeOrange.fg },
};

function getStatusConfig(status: string) {
  return STATUS_CONFIG[status] || { label: status, bg: colors.badgeGray.bg, color: colors.badgeGray.fg };
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('es-CO', {
    month: 'short',
    day: 'numeric',
  });
}

// ---- Component ----

const formatCOP = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  minimumFractionDigits: 0,
});

export default function ServicesTab() {
  const router = useRouter();

  const [activeDiagnostics, setActiveDiagnostics] = useState<DiagnosticItem[]>([]);
  const [pendingQuotations, setPendingQuotations] = useState<QuotationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

      async function loadActive() {
        setIsLoading(true);
        setLoadError(false);
        try {
          const [pending, taken, quotations] = await Promise.all([
            api.get<DiagnosticsResponse>('/diagnostics?page=1&limit=3&status=PENDING'),
            api.get<DiagnosticsResponse>('/diagnostics?page=1&limit=3&status=TAKEN'),
            api.get<QuotationsResponse>('/quotations?status=SENT&page=1&limit=3'),
          ]);
          if (!cancelled) {
            setActiveDiagnostics([...pending.data, ...taken.data]);
            setPendingQuotations(quotations.data);
          }
        } catch {
          if (!cancelled) setLoadError(true);
        } finally {
          if (!cancelled) setIsLoading(false);
        }
      }

      loadActive();
      return () => { cancelled = true; };
    }, []),
  );

  // Loading state
  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.navy} />
      </View>
    );
  }

  // Error loading - fallback to original empty state with navigation
  if (loadError) {
    return (
      <View style={styles.container}>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyTitle}>Sin servicios activos</Text>
          <Text style={styles.emptyText}>
            Solicita un diagnostico para tu vehiculo y un taller lo atendera.
          </Text>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => router.push('/diagnostics/new')}
          >
            <Text style={styles.addButtonText}>Solicitar diagnostico</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const hasContent = activeDiagnostics.length > 0 || pendingQuotations.length > 0;

  if (hasContent) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
        {/* Diagnostics section */}
        {activeDiagnostics.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Solicitudes activas</Text>
              <TouchableOpacity
                style={styles.viewAllButton}
                onPress={() => router.push('/diagnostics')}
              >
                <Text style={styles.viewAllText}>Ver todas</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.orange} />
              </TouchableOpacity>
            </View>

            {activeDiagnostics.map((item) => {
              const statusCfg = getStatusConfig(item.status);
              return (
                <TouchableOpacity
                  key={item.id}
                  style={styles.card}
                  activeOpacity={0.7}
                  onPress={() => router.push(`/diagnostics/${item.id}`)}
                >
                  <View style={styles.cardHeader}>
                    <Text style={styles.vehicleLabel}>
                      {item.vehicle?.brand} {item.vehicle?.model}
                    </Text>
                    <View style={[styles.statusBadge, { backgroundColor: statusCfg.bg }]}>
                      <Text style={[styles.statusText, { color: statusCfg.color }]}>
                        {statusCfg.label}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.descriptionText} numberOfLines={1}>
                    {item.description}
                  </Text>
                  <Text style={styles.dateText}>{formatDate(item.createdAt)}</Text>
                </TouchableOpacity>
              );
            })}
          </>
        )}

        {/* Quotations section */}
        {pendingQuotations.length > 0 ? (
          <>
            <View style={[styles.sectionHeader, activeDiagnostics.length > 0 && { marginTop: spacing.lg }]}>
              <Text style={styles.sectionTitle}>Cotizaciones pendientes</Text>
              <TouchableOpacity
                style={styles.viewAllButton}
                onPress={() => router.push('/quotations')}
              >
                <Text style={styles.viewAllText}>Ver todas</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.orange} />
              </TouchableOpacity>
            </View>

            {pendingQuotations.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.card}
                activeOpacity={0.7}
                onPress={() => router.push(`/quotations/${item.id}`)}
              >
                <View style={styles.cardHeader}>
                  <Text style={styles.vehicleLabel}>
                    {item.vehicle?.brand} {item.vehicle?.model}
                  </Text>
                  <View style={[styles.statusBadge, { backgroundColor: colors.badgeGray.bg }]}>
                    <Text style={[styles.statusText, { color: colors.badgeGray.fg }]}>
                      Pendiente
                    </Text>
                  </View>
                </View>
                <Text style={styles.descriptionText} numberOfLines={1}>
                  {item.vehicle?.plate}
                </Text>
                <View style={styles.quotationFooter}>
                  <Text style={styles.quotationTotal}>{formatCOP.format(item.total)}</Text>
                  <Text style={styles.quotationHint}>Pendiente de aprobacion</Text>
                </View>
              </TouchableOpacity>
            ))}
          </>
        ) : (
          <View style={[styles.noQuotationsRow, activeDiagnostics.length > 0 && { marginTop: spacing.lg }]}>
            <Ionicons name="receipt-outline" size={18} color={colors.textMuted} />
            <Text style={styles.noQuotationsText}>Sin cotizaciones pendientes.</Text>
          </View>
        )}

        <View style={styles.bottomAction}>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => router.push('/diagnostics/new')}
          >
            <Text style={styles.addButtonText}>Solicitar diagnostico</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  // No active content - empty state
  return (
    <View style={styles.container}>
      <View style={styles.emptyContainer}>
        <Ionicons name="construct-outline" size={64} color={colors.textMuted} />
        <Text style={styles.emptyTitle}>Sin servicios activos</Text>
        <Text style={styles.emptyText}>
          Solicita un diagnostico para tu vehiculo y un taller lo atendera.
        </Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => router.push('/diagnostics/new')}
        >
          <Text style={styles.addButtonText}>Solicitar diagnostico</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.historyLink}
          onPress={() => router.push('/diagnostics')}
        >
          <Text style={styles.historyLinkText}>Ver historial de solicitudes</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { padding: spacing.lg },
  centered: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Section header
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: typography.semiBold,
    color: colors.textPrimary,
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: sizes.inputHeight,
    paddingVertical: spacing.sm,
  },
  viewAllText: {
    fontSize: 14,
    fontFamily: typography.semiBold,
    color: colors.orange,
  },

  // Card
  card: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    padding: spacing.lg,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  vehicleLabel: {
    fontSize: 14,
    fontFamily: typography.semiBold,
    color: colors.textPrimary,
    flex: 1,
    marginRight: spacing.sm,
  },
  descriptionText: {
    fontSize: 13,
    fontFamily: typography.regular,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  dateText: {
    fontSize: 12,
    fontFamily: typography.regular,
    color: colors.textMuted,
  },

  statusBadge: {
    paddingHorizontal: 9,
    height: 22,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusText: {
    fontSize: 12,
    fontFamily: typography.semiBold,
  },

  // Bottom action
  bottomAction: { marginTop: spacing.lg, alignItems: 'center' },

  // Empty state
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: typography.semiBold,
    color: colors.textPrimary,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: typography.regular,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xxl,
  },
  addButton: {
    backgroundColor: colors.orange,
    paddingHorizontal: 24,
    height: sizes.buttonHeight,
    borderRadius: radii.button,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.buttonOrange,
  },
  addButtonText: {
    color: colors.white,
    fontFamily: typography.semiBold,
    fontSize: 16,
  },

  historyLink: { marginTop: spacing.lg, paddingVertical: spacing.sm },
  historyLinkText: {
    fontSize: 14,
    fontFamily: typography.medium,
    color: colors.navy,
  },

  // Quotations
  quotationFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  quotationTotal: {
    fontSize: 16,
    fontFamily: typography.monoBold,
    color: colors.navy,
  },
  quotationHint: {
    fontSize: 12,
    fontFamily: typography.medium,
    color: colors.badgeGray.fg,
  },
  noQuotationsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: spacing.md,
  },
  noQuotationsText: {
    fontSize: 14,
    fontFamily: typography.regular,
    color: colors.textMuted,
  },
});
