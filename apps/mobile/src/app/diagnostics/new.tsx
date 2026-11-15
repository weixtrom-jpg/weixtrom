import { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { api } from '../../lib/api';
import { useModal } from '../../contexts/ModalContext';
import { colors, typography, radii, shadows, sizes, spacing } from '../../theme/tokens';

// ---- Types ----

interface Vehicle {
  id: string;
  plate: string;
  brand: string;
  model: string;
  year: number;
  status: 'ACTIVE' | 'INACTIVE';
}

interface VehiclesResponse {
  data: Vehicle[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface DiagnosticRequest {
  id: string;
  description: string;
  status: string;
}

interface FormErrors {
  vehicleId?: string;
  description?: string;
}

// ---- Component ----

export default function NewDiagnostic() {
  const router = useRouter();
  const { showAlert } = useModal();

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [isLoadingVehicles, setIsLoadingVehicles] = useState(true);
  const [vehicleError, setVehicleError] = useState<string | null>(null);

  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load user vehicles on focus
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

      async function loadVehicles() {
        setIsLoadingVehicles(true);
        setVehicleError(null);
        try {
          const res = await api.get<VehiclesResponse>('/vehicles?limit=100&status=ACTIVE');
          if (!cancelled) {
            setVehicles(res.data);
            if (res.data.length === 1) {
              setSelectedVehicleId(res.data[0].id);
            }
          }
        } catch (err) {
          if (!cancelled) {
            const msg = err instanceof Error ? err.message : 'Error al cargar vehiculos';
            setVehicleError(msg);
          }
        } finally {
          if (!cancelled) setIsLoadingVehicles(false);
        }
      }

      loadVehicles();
      return () => { cancelled = true; };
    }, []),
  );

  function validate(): boolean {
    const newErrors: FormErrors = {};

    if (!selectedVehicleId) {
      newErrors.vehicleId = 'Selecciona un vehiculo';
    }

    const trimmed = description.trim();
    if (!trimmed) {
      newErrors.description = 'La descripcion es obligatoria';
    } else if (trimmed.length < 10) {
      newErrors.description = 'La descripcion debe tener al menos 10 caracteres';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit() {
    if (!validate() || isSubmitting) return;

    setIsSubmitting(true);
    setServerError(null);

    try {
      const created = await api.post<DiagnosticRequest>('/diagnostics', {
        vehicleId: selectedVehicleId,
        description: description.trim(),
      });

      showAlert(
        'Solicitud creada',
        'Tu solicitud de diagnostico ha sido enviada. Un taller la atendera pronto.',
        () => router.replace(`/diagnostics/${created.id}`),
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al crear la solicitud';
      setServerError(message);
      setIsSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.formCard}>
          {serverError && (
            <View style={styles.serverErrorContainer}>
              <Text style={styles.serverErrorText}>{serverError}</Text>
            </View>
          )}

          {/* Vehicle selection */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              Vehiculo <Text style={styles.required}>*</Text>
            </Text>

            {isLoadingVehicles ? (
              <ActivityIndicator size="small" color={colors.navy} style={styles.vehicleLoader} />
            ) : vehicleError ? (
              <View style={styles.vehicleErrorContainer}>
                <Text style={styles.vehicleErrorText}>{vehicleError}</Text>
              </View>
            ) : vehicles.length === 0 ? (
              <View style={styles.vehicleEmptyContainer}>
                <Text style={styles.vehicleEmptyText}>
                  No tienes vehiculos activos. Registra uno primero.
                </Text>
                <TouchableOpacity
                  style={styles.registerLink}
                  onPress={() => router.push('/vehicle/register')}
                >
                  <Text style={styles.registerLinkText}>Registrar vehiculo</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.vehicleList}>
                {vehicles.map((v) => (
                  <TouchableOpacity
                    key={v.id}
                    style={[
                      styles.vehicleOption,
                      selectedVehicleId === v.id && styles.vehicleOptionSelected,
                      errors.vehicleId && !selectedVehicleId && styles.vehicleOptionError,
                    ]}
                    onPress={() => {
                      setSelectedVehicleId(v.id);
                      if (errors.vehicleId) setErrors((prev) => ({ ...prev, vehicleId: undefined }));
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={styles.vehicleOptionContent}>
                      <View style={styles.vehicleOptionPlatePill}>
                        <Text style={styles.vehicleOptionPlateText}>{v.plate}</Text>
                      </View>
                      <Text style={styles.vehicleOptionInfo}>
                        {v.brand} {v.model} ({v.year})
                      </Text>
                    </View>
                    {selectedVehicleId === v.id && (
                      <View style={styles.checkMark}>
                        <Text style={styles.checkMarkText}>&#10003;</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {errors.vehicleId && <Text style={styles.errorText}>{errors.vehicleId}</Text>}
          </View>

          {/* Description */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              Descripcion del problema <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              style={[
                styles.input,
                styles.textArea,
                errors.description && styles.inputError,
              ]}
              value={description}
              onChangeText={(text) => {
                setDescription(text);
                if (errors.description) setErrors((prev) => ({ ...prev, description: undefined }));
              }}
              placeholder="Describe el problema o sintoma que presenta tu vehiculo (min. 10 caracteres)"
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={5}
              textAlignVertical="top"
              maxLength={2000}
            />
            <Text style={styles.charCount}>
              {description.trim().length}/2000
            </Text>
            {errors.description && <Text style={styles.errorText}>{errors.description}</Text>}
          </View>

          {/* Submit */}
          <TouchableOpacity
            style={[styles.submitButton, (isSubmitting || vehicles.length === 0) && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={isSubmitting || vehicles.length === 0}
            activeOpacity={0.8}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitButtonText}>Solicitar diagnostico</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ---- Styles ----

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: 32 },

  formCard: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    padding: 22,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },

  fieldGroup: { marginBottom: spacing.xl },
  label: {
    fontFamily: typography.semiBold,
    fontSize: 13,
    color: colors.textLabel,
    marginBottom: 6,
  },
  required: { color: '#EF4444' },
  input: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    paddingHorizontal: 14,
    height: sizes.inputHeight,
    fontFamily: typography.regular,
    fontSize: 14,
    color: colors.textPrimary,
  },
  textArea: {
    minHeight: 120,
    height: undefined,
    paddingTop: 12,
    paddingBottom: 12,
    textAlignVertical: 'top',
  },
  inputError: { borderColor: '#EF4444' },
  errorText: {
    color: '#EF4444',
    fontFamily: typography.regular,
    fontSize: 12,
    marginTop: 4,
  },
  charCount: {
    fontFamily: typography.regular,
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 4,
    textAlign: 'right',
  },

  serverErrorContainer: {
    backgroundColor: colors.errorBg,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: radii.input,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  serverErrorText: {
    color: '#DC2626',
    fontFamily: typography.regular,
    fontSize: 14,
  },

  // Vehicle selection
  vehicleLoader: { marginVertical: 16 },
  vehicleErrorContainer: {
    backgroundColor: colors.errorBg,
    borderRadius: radii.input,
    padding: 12,
  },
  vehicleErrorText: {
    color: '#DC2626',
    fontFamily: typography.regular,
    fontSize: 13,
  },
  vehicleEmptyContainer: {
    backgroundColor: colors.warningBg,
    borderRadius: radii.input,
    padding: spacing.lg,
    alignItems: 'center',
  },
  vehicleEmptyText: {
    color: colors.badgeAmber.fg,
    fontFamily: typography.regular,
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 8,
  },
  registerLink: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  registerLinkText: {
    color: colors.orange,
    fontFamily: typography.semiBold,
    fontSize: 14,
  },

  vehicleList: { gap: 8 },
  vehicleOption: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
  },
  vehicleOptionSelected: {
    borderColor: colors.navy,
    backgroundColor: '#F4F6FA',
  },
  vehicleOptionError: {
    borderColor: '#EF4444',
  },
  vehicleOptionContent: { flex: 1 },
  vehicleOptionPlatePill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.navy,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    height: 24,
    justifyContent: 'center',
    marginBottom: 4,
  },
  vehicleOptionPlateText: {
    fontFamily: typography.monoBold,
    fontSize: 12,
    color: colors.white,
    letterSpacing: 1,
  },
  vehicleOptionInfo: {
    fontFamily: typography.regular,
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  checkMark: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  checkMarkText: {
    color: colors.white,
    fontFamily: typography.bold,
    fontSize: 14,
  },

  // Submit
  submitButton: {
    backgroundColor: colors.orange,
    borderRadius: radii.button,
    height: sizes.buttonHeight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
    ...shadows.buttonOrange,
  },
  submitButtonDisabled: { opacity: 0.6 },
  submitButtonText: {
    color: colors.white,
    fontFamily: typography.semiBold,
    fontSize: 15,
  },
});
