import { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  RefreshControl,
  Image,
  Linking,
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

interface DiagnosticPhoto {
  id: string;
  url: string;
  type: 'PHOTO' | 'VIDEO';
}

interface WorkshopInfo {
  id: string;
  name: string;
  city?: string | null;
  averageRating?: number | null;
}

interface WorkshopResponseItem {
  id: string;
  workshopId: string;
  estimatedPrice?: string | number | null;
  proposedDate?: string | null;
  proposedTime?: string | null;
  comment?: string | null;
  declined: boolean;
  declineReason?: string | null;
  workshop: WorkshopInfo;
}

interface DiagnosticDetail {
  id: string;
  description: string;
  status: 'PENDING' | 'TAKEN' | 'DIAGNOSED' | 'EXPIRED';
  vehicle: DiagnosticVehicle;
  diagnosis: Diagnosis | null;
  createdAt: string;
  serviceCategories?: string[];
  availabilityText?: string | null;
  photos?: DiagnosticPhoto[];
  workshopResponses?: WorkshopResponseItem[];
}

// ---- Helpers ----

const STATUS_CONFIG: Record<string, { label: string; bg: string; color: string }> = {
  PENDING: { label: 'Pendiente', bg: colors.badgeNavy.bg, color: colors.badgeNavy.fg },
  TAKEN: { label: 'En atencion', bg: colors.badgeAmber.bg, color: colors.badgeAmber.fg },
  DIAGNOSED: { label: 'Diagnosticada', bg: colors.badgeGreen.bg, color: colors.badgeGreen.fg },
  EXPIRED: { label: 'Expirada', bg: colors.badgeGray.bg, color: colors.badgeGray.fg },
};

const SERVICE_CATEGORY_LABELS: Record<string, string> = {
  COOLING_SYSTEM: 'Sistema de enfriamiento',
  BRAKES: 'Frenos',
  SUSPENSION: 'Suspension',
  ELECTRICAL: 'Electrico',
  ENGINE: 'Motor',
  TIRES: 'Llantas',
  BATTERY: 'Bateria',
  OIL_CHANGE: 'Cambio de aceite',
  TECH_INSPECTION: 'Tecnomecanica',
  BODYWORK: 'Carroceria',
  OTHER: 'Otro',
};

const formatCOP = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  minimumFractionDigits: 0,
});

// Las URLs de archivos subidos llegan absolutas cuando el backend usa S3, o
// relativas ("/uploads/...") cuando usa el fallback de disco local. En ese
// segundo caso hay que resolverlas contra el origen del API (sin el sufijo
// /api/v1) para poder mostrarlas.
const API_ORIGIN = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000/api/v1').replace(/\/api\/v1\/?$/, '');
function resolveMediaUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_ORIGIN}${url.startsWith('/') ? url : `/${url}`}`;
}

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

  const [selectingResponseId, setSelectingResponseId] = useState<string | null>(null);
  const [selectError, setSelectError] = useState<string | null>(null);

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

  const handleSelectWorkshop = useCallback(async (responseId: string) => {
    if (selectingResponseId) return;
    setSelectingResponseId(responseId);
    setSelectError(null);
    try {
      await api.post(`/diagnostics/${id}/select-workshop`, { workshopResponseId: responseId });
      await loadDiagnostic();
    } catch (err) {
      // Si otro taller ya fue elegido mientras tanto (409/400 del backend),
      // recargamos para reflejar el estado real en vez de dejar la UI
      // desincronizada o lanzar un crash.
      const message = err instanceof Error ? err.message : 'Error al elegir el taller';
      setSelectError(message);
      await loadDiagnostic();
    } finally {
      setSelectingResponseId(null);
    }
  }, [id, selectingResponseId, loadDiagnostic]);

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

      {/* Service categories + availability */}
      {((diagnostic.serviceCategories && diagnostic.serviceCategories.length > 0) || diagnostic.availabilityText) && (
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Ionicons name="construct-outline" size={20} color={colors.navy} />
            <Text style={styles.cardTitle}>Servicios solicitados</Text>
          </View>
          {diagnostic.serviceCategories && diagnostic.serviceCategories.length > 0 && (
            <View style={styles.categoryChipsRow}>
              {diagnostic.serviceCategories.map((cat) => (
                <View key={cat} style={styles.categoryChip}>
                  <Text style={styles.categoryChipText}>
                    {SERVICE_CATEGORY_LABELS[cat] || cat}
                  </Text>
                </View>
              ))}
            </View>
          )}
          {diagnostic.availabilityText && (
            <View style={{ marginTop: 14 }}>
              <Text style={styles.diagnosisLabel}>Disponibilidad</Text>
              <Text style={styles.descriptionBody}>{diagnostic.availabilityText}</Text>
            </View>
          )}
        </View>
      )}

      {/* Photos and video */}
      {diagnostic.photos && diagnostic.photos.length > 0 && (
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Ionicons name="images-outline" size={20} color={colors.navy} />
            <Text style={styles.cardTitle}>Fotos y video</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.mediaThumbRow}>
              {diagnostic.photos
                .filter((p) => p.type === 'PHOTO')
                .map((p) => (
                  <Image key={p.id} source={{ uri: resolveMediaUrl(p.url) }} style={styles.mediaThumb} />
                ))}
            </View>
          </ScrollView>
          {diagnostic.photos.some((p) => p.type === 'VIDEO') && (
            <TouchableOpacity
              style={styles.videoLinkButton}
              onPress={() => {
                const videoPhoto = diagnostic.photos?.find((p) => p.type === 'VIDEO');
                if (videoPhoto) Linking.openURL(resolveMediaUrl(videoPhoto.url));
              }}
            >
              <Ionicons name="play-circle-outline" size={18} color={colors.navy} />
              <Text style={styles.videoLinkText}>Ver video adjunto</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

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

      {/* Workshop offers (PENDING: client chooses among competing workshops) */}
      {diagnostic.status === 'PENDING' && (() => {
        const offers = (diagnostic.workshopResponses || []).filter((wr) => !wr.declined);

        return (
          <View style={styles.card}>
            <View style={styles.cardTitleRow}>
              <Ionicons name="business-outline" size={20} color={colors.navy} />
              <Text style={styles.cardTitle}>Propuestas de talleres</Text>
            </View>

            {selectError && (
              <View style={styles.serverErrorContainer}>
                <Text style={styles.serverErrorText}>{selectError}</Text>
              </View>
            )}

            {offers.length === 0 ? (
              <View style={styles.infoCardInline}>
                <Ionicons name="hourglass-outline" size={22} color={colors.badgeNavy.fg} />
                <Text style={styles.infoText}>
                  Esperando que un taller tome tu solicitud...
                </Text>
              </View>
            ) : (
              offers.map((offer) => (
                <View key={offer.id} style={styles.offerCard}>
                  <View style={styles.offerHeaderRow}>
                    <Text style={styles.offerWorkshopName}>{offer.workshop.name}</Text>
                    {offer.workshop.city && (
                      <Text style={styles.offerCity}>{offer.workshop.city}</Text>
                    )}
                  </View>

                  {offer.workshop.averageRating != null && (
                    <Text style={styles.offerDetail}>
                      Calificacion: {Number(offer.workshop.averageRating).toFixed(1)} / 5
                    </Text>
                  )}

                  {offer.estimatedPrice != null && (
                    <Text style={styles.offerPrice}>
                      {formatCOP.format(Number(offer.estimatedPrice))}
                    </Text>
                  )}

                  {offer.proposedDate && (
                    <Text style={styles.offerDetail}>
                      Fecha propuesta: {formatDate(offer.proposedDate)}
                      {offer.proposedTime ? ` - ${offer.proposedTime}` : ''}
                    </Text>
                  )}

                  {offer.comment && (
                    <Text style={styles.offerComment}>{offer.comment}</Text>
                  )}

                  <TouchableOpacity
                    style={[
                      styles.chooseButton,
                      !!selectingResponseId && styles.submitButtonDisabled,
                    ]}
                    disabled={!!selectingResponseId}
                    onPress={() => handleSelectWorkshop(offer.id)}
                    activeOpacity={0.8}
                  >
                    {selectingResponseId === offer.id ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.chooseButtonText}>Elegir este taller</Text>
                    )}
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>
        );
      })()}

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

  serverErrorContainer: {
    backgroundColor: colors.errorBg,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: radii.input,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  serverErrorText: {
    color: '#DC2626',
    fontFamily: typography.regular,
    fontSize: 14,
  },
  submitButtonDisabled: { opacity: 0.6 },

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

  // Service categories
  categoryChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryChip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    height: 32,
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  categoryChipText: {
    fontFamily: typography.medium,
    fontSize: 13,
    color: colors.textLabel,
  },

  // Media
  mediaThumbRow: {
    flexDirection: 'row',
    gap: 10,
  },
  mediaThumb: {
    width: 90,
    height: 90,
    borderRadius: radii.input,
    backgroundColor: colors.surfaceMuted,
  },
  videoLinkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingVertical: 8,
  },
  videoLinkText: {
    fontFamily: typography.semiBold,
    fontSize: 14,
    color: colors.navy,
  },

  // Workshop offers
  infoCardInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.badgeNavy.bg,
    borderRadius: radii.input,
    padding: 14,
  },
  offerCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    padding: 14,
    marginBottom: 10,
  },
  offerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  offerWorkshopName: {
    fontFamily: typography.semiBold,
    fontSize: 15,
    color: colors.textPrimary,
  },
  offerCity: {
    fontFamily: typography.regular,
    fontSize: 13,
    color: colors.textSecondary,
  },
  offerDetail: {
    fontFamily: typography.regular,
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  offerPrice: {
    fontFamily: typography.monoBold,
    fontSize: 18,
    color: colors.navy,
    marginBottom: 4,
  },
  offerComment: {
    fontFamily: typography.regular,
    fontSize: 13,
    color: colors.textLabel,
    marginTop: 4,
    marginBottom: 8,
    fontStyle: 'italic',
  },
  chooseButton: {
    backgroundColor: colors.orange,
    borderRadius: radii.button,
    height: sizes.inputHeight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  chooseButtonText: {
    color: colors.white,
    fontFamily: typography.semiBold,
    fontSize: 14,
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
