import { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../lib/api';
import { colors, typography, radii, shadows, sizes, spacing } from '../../theme/tokens';

// ---- Types ----

interface DiagnosticVehicle {
  id: string;
  plate: string;
  brand: string;
  model: string;
  year: number;
  color?: string;
}

interface Diagnosis {
  findings: string;
  recommendation: string;
}

interface DiagnosticDetail {
  id: string;
  description: string;
  status: 'PENDING' | 'TAKEN' | 'DIAGNOSED' | 'EXPIRED';
  vehicle: DiagnosticVehicle;
  diagnosis: Diagnosis | null;
  createdAt: string;
}

// ---- Helpers ----

const STATUS_CONFIG: Record<string, { label: string; bg: string; color: string }> = {
  PENDING: { label: 'Pendiente', bg: colors.badgeNavy.bg, color: colors.badgeNavy.fg },
  TAKEN: { label: 'En atencion', bg: colors.badgeAmber.bg, color: colors.badgeAmber.fg },
  DIAGNOSED: { label: 'Diagnosticada', bg: colors.badgeGreen.bg, color: colors.badgeGreen.fg },
  EXPIRED: { label: 'Expirada', bg: colors.badgeGray.bg, color: colors.badgeGray.fg },
};

function getStatusConfig(status: string) {
  return STATUS_CONFIG[status] || STATUS_CONFIG.PENDING;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('es-CO', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

// Timeline steps
const STEPS = [
  { key: 'PENDING', label: 'Solicitada' },
  { key: 'TAKEN', label: 'En atencion' },
  { key: 'DIAGNOSED', label: 'Diagnosticada' },
] as const;

function getStepIndex(status: string): number {
  switch (status) {
    case 'PENDING': return 0;
    case 'TAKEN': return 1;
    case 'DIAGNOSED': return 2;
    case 'EXPIRED': return -1; // special case
    default: return 0;
  }
}

// ---- Component ----

export default function DiagnosticDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const [diagnostic, setDiagnostic] = useState<DiagnosticDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDiagnostic = useCallback(async () => {
    try {
      setError(null);
      const data = await api.get<DiagnosticDetail>(`/diagnostics/${id}`);
      setDiagnostic(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al cargar la solicitud';
      setError(message);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      setIsLoading(true);
      loadDiagnostic().finally(() => setIsLoading(false));
    }, [loadDiagnostic]),
  );

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await loadDiagnostic();
    setIsRefreshing(false);
  }, [loadDiagnostic]);

  // ---- Render ----

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.navy} />
      </View>
    );
  }

  if (error || !diagnostic) {
    return (
      <View style={styles.centered}>
        <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
        <Text style={styles.errorText}>{error || 'Solicitud no encontrada'}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => {
          setIsLoading(true);
          loadDiagnostic().finally(() => setIsLoading(false));
        }}>
          <Text style={styles.retryButtonText}>Reintentar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const statusCfg = getStatusConfig(diagnostic.status);
  const currentStep = getStepIndex(diagnostic.status);
  const isExpired = diagnostic.status === 'EXPIRED';

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={handleRefresh}
          tintColor={colors.navy}
          colors={[colors.navy]}
        />
      }
    >
      {/* Header: ID + Status + Date */}
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.headerId}>#{diagnostic.id.slice(0, 8).toUpperCase()}</Text>
          <Text style={styles.dateText}>{formatDate(diagnostic.createdAt)}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: statusCfg.bg }]}>
          <Text style={[styles.statusText, { color: statusCfg.color }]}>
            {statusCfg.label}
          </Text>
        </View>
      </View>

      {/* Vehicle card */}
      <View style={styles.card}>
        <View style={styles.cardTitleRow}>
          <Ionicons name="car-sport" size={20} color={colors.navy} />
          <Text style={styles.cardTitle}>Vehiculo</Text>
        </View>
        <View style={styles.vehiclePlatePill}>
          <Text style={styles.vehiclePlatePillText}>{diagnostic.vehicle?.plate}</Text>
        </View>
        <Text style={styles.vehicleInfo}>
          {diagnostic.vehicle?.brand} {diagnostic.vehicle?.model} ({diagnostic.vehicle?.year})
        </Text>
        {diagnostic.vehicle?.color && (
          <Text style={styles.vehicleColor}>Color: {diagnostic.vehicle?.color}</Text>
        )}
      </View>

      {/* Description */}
      <View style={styles.card}>
        <View style={styles.cardTitleRow}>
          <Ionicons name="document-text-outline" size={20} color={colors.navy} />
          <Text style={styles.cardTitle}>Descripcion del problema</Text>
        </View>
        <Text style={styles.descriptionBody}>{diagnostic.description}</Text>
      </View>

      {/* Progress stepper */}
      {!isExpired && (
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Ionicons name="git-branch-outline" size={20} color={colors.navy} />
            <Text style={styles.cardTitle}>Progreso</Text>
          </View>
          <View style={styles.stepper}>
            {STEPS.map((step, index) => {
              const isCompleted = index <= currentStep;
              const isCurrent = index === currentStep;
              return (
                <View key={step.key} style={styles.stepRow}>
                  <View style={styles.stepIndicatorColumn}>
                    <View
                      style={[
                        styles.stepDot,
                        isCompleted && styles.stepDotCompleted,
                        isCurrent && styles.stepDotCurrent,
                      ]}
                    >
                      {isCompleted && !isCurrent && (
                        <Text style={styles.stepDotCheck}>&#10003;</Text>
                      )}
                      {isCurrent && (
                        <Text style={styles.stepDotNumber}>{index + 1}</Text>
                      )}
                      {!isCompleted && (
                        <Text style={styles.stepDotNumber}>{index + 1}</Text>
                      )}
                    </View>
                    {index < STEPS.length - 1 && (
                      <View
                        style={[
                          styles.stepLine,
                          index < currentStep && styles.stepLineCompleted,
                        ]}
                      />
                    )}
                  </View>
                  <Text style={[
                    styles.stepLabel,
                    isCompleted && styles.stepLabelCompleted,
                    isCurrent && styles.stepLabelCurrent,
                  ]}>
                    {step.label}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {/* Expired message */}
      {isExpired && (
        <View style={[styles.card, styles.expiredCard]}>
          <Ionicons name="time-outline" size={24} color={colors.textSecondary} />
          <Text style={styles.expiredText}>
            Esta solicitud ha expirado. Puedes crear una nueva solicitud de diagnostico.
          </Text>
        </View>
      )}

      {/* Status message */}
      {diagnostic.status === 'PENDING' && (
        <View style={[styles.card, styles.infoCard]}>
          <Ionicons name="hourglass-outline" size={24} color={colors.badgeNavy.fg} />
          <Text style={styles.infoText}>
            Esperando que un taller tome tu solicitud...
          </Text>
        </View>
      )}

      {diagnostic.status === 'TAKEN' && (
        <View style={[styles.card, styles.warningCard]}>
          <Ionicons name="construct-outline" size={24} color={colors.badgeAmber.fg} />
          <Text style={styles.warningText}>
            Un taller esta revisando tu vehiculo
          </Text>
        </View>
      )}

      {/* Diagnosis result */}
      {diagnostic.status === 'DIAGNOSED' && diagnostic.diagnosis && (
        <View style={[styles.card, styles.successCard]}>
          <View style={styles.cardTitleRow}>
            <Ionicons name="checkmark-circle" size={20} color={colors.success} />
            <Text style={[styles.cardTitle, { color: colors.success }]}>Resultado del diagnostico</Text>
          </View>

          <Text style={styles.diagnosisLabel}>Hallazgos</Text>
          <Text style={styles.diagnosisBody}>{diagnostic.diagnosis.findings}</Text>

          <Text style={[styles.diagnosisLabel, { marginTop: 16 }]}>Recomendacion</Text>
          <Text style={styles.diagnosisBody}>{diagnostic.diagnosis.recommendation}</Text>
        </View>
      )}
    </ScrollView>
  );
}

// ---- Styles ----

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { padding: spacing.lg, paddingBottom: 32 },
  centered: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  errorText: {
    fontFamily: typography.regular,
    fontSize: 14,
    color: '#EF4444',
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: colors.navy,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: radii.button,
    minHeight: sizes.inputHeight,
    justifyContent: 'center',
  },
  retryButtonText: {
    color: colors.white,
    fontFamily: typography.semiBold,
    fontSize: 14,
  },

  // Header
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.lg,
  },
  headerId: {
    fontFamily: typography.monoBold,
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  dateText: {
    fontFamily: typography.mono,
    fontSize: 13,
    color: colors.textMuted,
  },
  statusBadge: {
    paddingHorizontal: 10,
    height: 24,
    borderRadius: radii.pill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusText: {
    fontSize: 12,
    fontFamily: typography.semiBold,
  },

  // Card
  card: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  cardTitle: {
    fontFamily: typography.semiBold,
    fontSize: 15,
    color: colors.textPrimary,
  },

  // Vehicle
  vehiclePlatePill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.navy,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    height: 26,
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  vehiclePlatePillText: {
    fontFamily: typography.monoBold,
    fontSize: 12,
    color: colors.white,
    letterSpacing: 1,
  },
  vehicleInfo: {
    fontFamily: typography.medium,
    fontSize: 15,
    color: colors.textPrimary,
  },
  vehicleColor: {
    fontFamily: typography.regular,
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },

  // Description
  descriptionBody: {
    fontFamily: typography.regular,
    fontSize: 15,
    color: colors.textLabel,
    lineHeight: 22,
  },

  // Stepper
  stepper: { paddingLeft: 4 },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  stepIndicatorColumn: {
    alignItems: 'center',
    width: 28,
    marginRight: 12,
  },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotCompleted: {
    borderColor: colors.success,
    backgroundColor: colors.success,
  },
  stepDotCurrent: {
    borderColor: colors.orange,
    backgroundColor: colors.orange,
    shadowColor: colors.orange,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 3,
  },
  stepDotCheck: {
    color: colors.white,
    fontFamily: typography.bold,
    fontSize: 12,
  },
  stepDotNumber: {
    color: colors.white,
    fontFamily: typography.bold,
    fontSize: 12,
  },
  stepLine: {
    width: 2,
    height: 28,
    backgroundColor: '#D1D5DB',
  },
  stepLineCompleted: {
    backgroundColor: colors.success,
  },
  stepLabel: {
    fontFamily: typography.regular,
    fontSize: 14,
    color: colors.textMuted,
    paddingTop: 4,
    paddingBottom: 28,
  },
  stepLabelCompleted: {
    color: colors.textLabel,
    fontFamily: typography.medium,
  },
  stepLabelCurrent: {
    color: colors.orange,
    fontFamily: typography.semiBold,
  },

  // Info/Warning/Success cards
  infoCard: {
    backgroundColor: colors.badgeNavy.bg,
    borderColor: colors.badgeNavy.bg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoText: {
    fontFamily: typography.regular,
    fontSize: 14,
    color: colors.badgeNavy.fg,
    flex: 1,
    lineHeight: 20,
  },

  warningCard: {
    backgroundColor: colors.warningBg,
    borderColor: colors.badgeAmber.bg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  warningText: {
    fontFamily: typography.regular,
    fontSize: 14,
    color: colors.badgeAmber.fg,
    flex: 1,
    lineHeight: 20,
  },

  expiredCard: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  expiredText: {
    fontFamily: typography.regular,
    fontSize: 14,
    color: colors.textSecondary,
    flex: 1,
    lineHeight: 20,
  },

  successCard: {
    backgroundColor: colors.successBg,
    borderColor: colors.badgeGreen.bg,
  },
  diagnosisLabel: {
    fontFamily: typography.semiBold,
    fontSize: 13,
    color: colors.textLabel,
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  diagnosisBody: {
    fontFamily: typography.regular,
    fontSize: 15,
    color: colors.textLabel,
    lineHeight: 22,
  },
});
