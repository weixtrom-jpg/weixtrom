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
  Image,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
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
  serviceCategories?: string;
  availabilityText?: string;
}

interface PickedMedia {
  uri: string;
  fileName: string;
  mimeType: string;
}

// ---- Constants ----

const DESCRIPTION_MAX_LENGTH = 200;
const MAX_CATEGORIES = 8;
const MAX_PHOTOS = 5;

function formatAvailabilityDate(date: Date): string {
  return date.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
}

function formatAvailabilityTime(date: Date): string {
  return date.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false });
}

const SERVICE_CATEGORY_LABELS: Record<string, string> = {
  COOLING_SYSTEM: 'Sistema de enfriamiento',
  BRAKES: 'Frenos',
  SUSPENSION: 'Suspensión',
  ELECTRICAL: 'Eléctrico',
  ENGINE: 'Motor',
  TIRES: 'Llantas',
  BATTERY: 'Batería',
  OIL_CHANGE: 'Cambio de aceite',
  TECH_INSPECTION: 'Tecnomecánica',
  BODYWORK: 'Carrocería',
  OTHER: 'Otro',
};

const CATEGORY_GROUPS: { title: string; subtitle?: string; categories: string[] }[] = [
  {
    title: 'Mantenimiento preventivo básico',
    categories: ['OIL_CHANGE', 'TIRES', 'BATTERY', 'TECH_INSPECTION'],
  },
  {
    title: 'Mantenimiento correctivo y profundo',
    categories: ['BRAKES', 'SUSPENSION', 'ENGINE', 'ELECTRICAL', 'BODYWORK', 'COOLING_SYSTEM'],
  },
  {
    title: 'Diagnóstico',
    subtitle: 'No sé qué tiene mi vehículo',
    categories: ['OTHER'],
  },
];

// ---- Component ----

export default function NewDiagnostic() {
  const router = useRouter();
  const { showAlert } = useModal();

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [isLoadingVehicles, setIsLoadingVehicles] = useState(true);
  const [vehicleError, setVehicleError] = useState<string | null>(null);

  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [availabilityDate, setAvailabilityDate] = useState<Date | null>(null);
  const [availabilityStart, setAvailabilityStart] = useState<Date | null>(null);
  const [availabilityEnd, setAvailabilityEnd] = useState<Date | null>(null);
  const [activePicker, setActivePicker] = useState<'date' | 'start' | 'end' | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [photos, setPhotos] = useState<PickedMedia[]>([]);
  const [video, setVideo] = useState<PickedMedia | null>(null);

  const [errors, setErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);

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
            const msg = err instanceof Error ? err.message : 'Error al cargar vehículos';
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

  function toggleCategory(category: string) {
    setSelectedCategories((prev) => {
      if (prev.includes(category)) {
        return prev.filter((c) => c !== category);
      }
      if (prev.length >= MAX_CATEGORIES) {
        setErrors((e) => ({ ...e, serviceCategories: `No puedes seleccionar más de ${MAX_CATEGORIES} categorías` }));
        return prev;
      }
      setErrors((e) => ({ ...e, serviceCategories: undefined }));
      return [...prev, category];
    });
  }

  async function pickPhotos() {
    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) return;

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      showAlert('Permiso requerido', 'Necesitamos acceso a tus fotos para adjuntarlas a la solicitud.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: remaining > 1,
      selectionLimit: remaining,
      quality: 0.8,
    });

    if (result.canceled || result.assets.length === 0) return;

    const newPhotos: PickedMedia[] = result.assets.slice(0, remaining).map((asset, index) => ({
      uri: asset.uri,
      fileName: asset.fileName || `foto-${Date.now()}-${index}.jpg`,
      mimeType: asset.mimeType || 'image/jpeg',
    }));

    setPhotos((prev) => [...prev, ...newPhotos].slice(0, MAX_PHOTOS));
  }

  function removePhoto(index: number) {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  }

  async function pickVideo() {
    if (video) return;

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      showAlert('Permiso requerido', 'Necesitamos acceso a tus videos para adjuntarlos a la solicitud.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      quality: 0.8,
    });

    if (result.canceled || result.assets.length === 0) return;

    const asset = result.assets[0];
    setVideo({
      uri: asset.uri,
      fileName: asset.fileName || `video-${Date.now()}.mp4`,
      mimeType: asset.mimeType || 'video/mp4',
    });
  }

  function removeVideo() {
    setVideo(null);
  }

  function handlePickerChange(event: DateTimePickerEvent, selected: Date | undefined) {
    const picker = activePicker;
    setActivePicker(null);
    if (event.type !== 'set' || !selected) return;

    if (picker === 'date') setAvailabilityDate(selected);
    if (picker === 'start') setAvailabilityStart(selected);
    if (picker === 'end') setAvailabilityEnd(selected);
    setErrors((prev) => ({ ...prev, availabilityText: undefined }));
  }

  function clearAvailability() {
    setAvailabilityDate(null);
    setAvailabilityStart(null);
    setAvailabilityEnd(null);
  }

  function validate(): boolean {
    const newErrors: FormErrors = {};

    if (!selectedVehicleId) {
      newErrors.vehicleId = 'Selecciona un vehículo';
    }

    const trimmed = description.trim();
    if (!trimmed) {
      newErrors.description = 'La descripción es obligatoria';
    } else if (trimmed.length < 10) {
      newErrors.description = 'La descripción debe tener al menos 10 caracteres';
    } else if (trimmed.length > DESCRIPTION_MAX_LENGTH) {
      newErrors.description = `La descripción no puede exceder ${DESCRIPTION_MAX_LENGTH} caracteres`;
    }

    if (selectedCategories.length === 0) {
      newErrors.serviceCategories = 'Selecciona al menos un servicio';
    } else if (selectedCategories.length > MAX_CATEGORIES) {
      newErrors.serviceCategories = `No puedes seleccionar más de ${MAX_CATEGORIES} categorías`;
    }

    const hasAnyAvailability = availabilityDate || availabilityStart || availabilityEnd;
    if (hasAnyAvailability && !availabilityDate) {
      newErrors.availabilityText = 'Selecciona la fecha de disponibilidad';
    } else if (hasAnyAvailability && (!availabilityStart || !availabilityEnd)) {
      newErrors.availabilityText = 'Selecciona la hora de inicio y de fin';
    } else if (availabilityStart && availabilityEnd && availabilityEnd <= availabilityStart) {
      newErrors.availabilityText = 'La hora final debe ser después de la hora inicial';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function uploadAsset(asset: PickedMedia): Promise<string> {
    const formData = new FormData();

    if (Platform.OS === 'web') {
      // En web (react-native-web) FormData.append requiere un Blob/File real;
      // el objeto {uri, name, type} solo es valido en el polyfill de fetch de RN
      // para iOS/Android.
      const fetched = await fetch(asset.uri);
      const blob = await fetched.blob();
      formData.append('file', blob, asset.fileName);
    } else {
      formData.append('file', {
        uri: asset.uri,
        name: asset.fileName,
        type: asset.mimeType,
      } as unknown as Blob);
    }

    const uploaded = await api.upload<{ url: string; key: string }>('/uploads?folder=diagnostics', formData);
    return uploaded.url;
  }

  async function handleSubmit() {
    if (!validate() || isSubmitting) return;

    setIsSubmitting(true);
    setServerError(null);

    try {
      const photoUrls: string[] = [];
      for (let i = 0; i < photos.length; i++) {
        setUploadProgress(`Subiendo foto ${i + 1}/${photos.length}...`);
        photoUrls.push(await uploadAsset(photos[i]));
      }

      let videoUrl: string | undefined;
      if (video) {
        setUploadProgress('Subiendo video...');
        videoUrl = await uploadAsset(video);
      }

      setUploadProgress(null);

      const availabilityText = availabilityDate && availabilityStart && availabilityEnd
        ? `${formatAvailabilityDate(availabilityDate)}, de ${formatAvailabilityTime(availabilityStart)} a ${formatAvailabilityTime(availabilityEnd)}`
        : undefined;

      const created = await api.post<DiagnosticRequest>('/diagnostics', {
        vehicleId: selectedVehicleId,
        description: description.trim(),
        serviceCategories: selectedCategories,
        ...(availabilityText && { availabilityText }),
        ...(photoUrls.length > 0 && { photoUrls }),
        ...(videoUrl && { videoUrl }),
      });

      showAlert(
        'Solicitud creada',
        'Tu solicitud de diagnóstico ha sido enviada. Los talleres interesados te enviarán una propuesta.',
        () => router.replace(`/diagnostics/${created.id}`),
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al crear la solicitud';
      setServerError(message);
      setUploadProgress(null);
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
              Vehículo <Text style={styles.required}>*</Text>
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
                  No tienes vehículos activos. Registra uno primero.
                </Text>
                <TouchableOpacity
                  style={styles.registerLink}
                  onPress={() => router.push('/vehicle/register')}
                >
                  <Text style={styles.registerLinkText}>Registrar vehículo</Text>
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

          {/* Service categories */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              Servicios que necesitas <Text style={styles.required}>*</Text>
            </Text>

            {CATEGORY_GROUPS.map((group) => (
              <View key={group.title} style={styles.categoryGroup}>
                <Text style={styles.categoryGroupTitle}>{group.title}</Text>
                {group.subtitle && (
                  <Text style={styles.categoryGroupSubtitle}>{group.subtitle}</Text>
                )}
                <View style={styles.categoryChipsRow}>
                  {group.categories.map((category) => {
                    const isSelected = selectedCategories.includes(category);
                    return (
                      <TouchableOpacity
                        key={category}
                        style={[styles.categoryChip, isSelected && styles.categoryChipSelected]}
                        onPress={() => toggleCategory(category)}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.categoryChipText,
                            isSelected && styles.categoryChipTextSelected,
                          ]}
                        >
                          {SERVICE_CATEGORY_LABELS[category] || category}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ))}
            <Text style={styles.charCount}>
              {selectedCategories.length}/{MAX_CATEGORIES} seleccionados
            </Text>
            {errors.serviceCategories && <Text style={styles.errorText}>{errors.serviceCategories}</Text>}
          </View>

          {/* Description */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              Descripción del problema <Text style={styles.required}>*</Text>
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
              placeholder="Describe el problema o síntoma que presenta tu vehículo (min. 10 caracteres)"
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={5}
              textAlignVertical="top"
              maxLength={DESCRIPTION_MAX_LENGTH}
            />
            <Text style={styles.charCount}>
              {description.trim().length}/{DESCRIPTION_MAX_LENGTH}
            </Text>
            {errors.description && <Text style={styles.errorText}>{errors.description}</Text>}
          </View>

          {/* Availability */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Disponibilidad (opcional)</Text>
            <Text style={styles.availabilityHint}>
              ¿Cuándo puedes llevar el vehículo? Esto ayuda al taller a cuadrar la cita.
            </Text>

            <View style={styles.availabilityRow}>
              <TouchableOpacity
                style={[
                  styles.availabilityButton,
                  errors.availabilityText && !availabilityDate && styles.inputError,
                ]}
                onPress={() => setActivePicker('date')}
                activeOpacity={0.7}
              >
                <Ionicons name="calendar-outline" size={18} color={colors.navy} />
                <Text style={styles.availabilityButtonText}>
                  {availabilityDate ? formatAvailabilityDate(availabilityDate) : 'Elegir fecha'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.availabilityRow}>
              <TouchableOpacity
                style={[
                  styles.availabilityButton,
                  styles.availabilityButtonHalf,
                  errors.availabilityText && !availabilityStart && styles.inputError,
                ]}
                onPress={() => setActivePicker('start')}
                activeOpacity={0.7}
              >
                <Ionicons name="time-outline" size={18} color={colors.navy} />
                <Text style={styles.availabilityButtonText}>
                  {availabilityStart ? formatAvailabilityTime(availabilityStart) : 'Desde'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.availabilityButton,
                  styles.availabilityButtonHalf,
                  errors.availabilityText && !availabilityEnd && styles.inputError,
                ]}
                onPress={() => setActivePicker('end')}
                activeOpacity={0.7}
              >
                <Ionicons name="time-outline" size={18} color={colors.navy} />
                <Text style={styles.availabilityButtonText}>
                  {availabilityEnd ? formatAvailabilityTime(availabilityEnd) : 'Hasta'}
                </Text>
              </TouchableOpacity>
            </View>

            {(availabilityDate || availabilityStart || availabilityEnd) && (
              <TouchableOpacity style={styles.availabilityClear} onPress={clearAvailability}>
                <Text style={styles.availabilityClearText}>Quitar disponibilidad</Text>
              </TouchableOpacity>
            )}

            {errors.availabilityText && <Text style={styles.errorText}>{errors.availabilityText}</Text>}

            {activePicker === 'date' && (
              <DateTimePicker
                value={availabilityDate ?? new Date()}
                mode="date"
                display="default"
                minimumDate={new Date()}
                onChange={handlePickerChange}
              />
            )}
            {activePicker === 'start' && (
              <DateTimePicker
                value={availabilityStart ?? new Date()}
                mode="time"
                display="default"
                onChange={handlePickerChange}
              />
            )}
            {activePicker === 'end' && (
              <DateTimePicker
                value={availabilityEnd ?? new Date()}
                mode="time"
                display="default"
                onChange={handlePickerChange}
              />
            )}
          </View>

          {/* Photos */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Fotos (opcional, máximo {MAX_PHOTOS})</Text>
            <View style={styles.mediaRow}>
              {photos.map((photo, index) => (
                <View key={photo.uri} style={styles.mediaThumbWrapper}>
                  <Image source={{ uri: photo.uri }} style={styles.mediaThumb} />
                  <TouchableOpacity
                    style={styles.mediaRemoveButton}
                    onPress={() => removePhoto(index)}
                  >
                    <Ionicons name="close" size={14} color={colors.white} />
                  </TouchableOpacity>
                </View>
              ))}
              {photos.length < MAX_PHOTOS && (
                <TouchableOpacity style={styles.mediaAddButton} onPress={pickPhotos}>
                  <Ionicons name="camera-outline" size={22} color={colors.navy} />
                  <Text style={styles.mediaAddButtonText}>Agregar</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Video */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Video (opcional, máximo 1)</Text>
            {video ? (
              <View style={styles.videoRow}>
                <View style={styles.videoInfo}>
                  <Ionicons name="videocam-outline" size={18} color={colors.navy} />
                  <Text style={styles.videoFileName} numberOfLines={1}>{video.fileName}</Text>
                </View>
                <TouchableOpacity style={styles.mediaRemoveButtonInline} onPress={removeVideo}>
                  <Ionicons name="close" size={16} color="#DC2626" />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.mediaAddButtonWide} onPress={pickVideo}>
                <Ionicons name="videocam-outline" size={20} color={colors.navy} />
                <Text style={styles.mediaAddButtonText}>Agregar video</Text>
              </TouchableOpacity>
            )}
          </View>

          {uploadProgress && (
            <View style={styles.uploadProgressContainer}>
              <ActivityIndicator size="small" color={colors.navy} />
              <Text style={styles.uploadProgressText}>{uploadProgress}</Text>
            </View>
          )}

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
              <Text style={styles.submitButtonText}>Solicitar diagnóstico</Text>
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

  // Availability
  availabilityHint: {
    fontFamily: typography.regular,
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: 10,
  },
  availabilityRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  availabilityButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    paddingHorizontal: 14,
    height: sizes.inputHeight,
  },
  availabilityButtonHalf: {
    flex: 1,
  },
  availabilityButtonText: {
    fontFamily: typography.regular,
    fontSize: 14,
    color: colors.textPrimary,
  },
  availabilityClear: {
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  availabilityClearText: {
    fontFamily: typography.medium,
    fontSize: 13,
    color: colors.orange,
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

  // Service categories
  categoryGroup: { marginBottom: spacing.md },
  categoryGroupTitle: {
    fontFamily: typography.medium,
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  categoryGroupSubtitle: {
    fontFamily: typography.regular,
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: 6,
    fontStyle: 'italic',
  },
  categoryChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  categoryChip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    height: 36,
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  categoryChipSelected: {
    borderColor: colors.navy,
    backgroundColor: colors.navy,
  },
  categoryChipText: {
    fontFamily: typography.medium,
    fontSize: 13,
    color: colors.textLabel,
  },
  categoryChipTextSelected: {
    color: colors.white,
  },

  // Media (photos)
  mediaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  mediaThumbWrapper: {
    width: 72,
    height: 72,
    borderRadius: radii.input,
    overflow: 'hidden',
    position: 'relative',
  },
  mediaThumb: {
    width: 72,
    height: 72,
    borderRadius: radii.input,
  },
  mediaRemoveButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaAddButton: {
    width: 72,
    height: 72,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  mediaAddButtonWide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: sizes.inputHeight,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    backgroundColor: colors.surfaceMuted,
  },
  mediaAddButtonText: {
    fontFamily: typography.medium,
    fontSize: 11,
    color: colors.navy,
    marginTop: 2,
  },

  // Video
  videoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    paddingHorizontal: 14,
    height: sizes.inputHeight,
  },
  videoInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  videoFileName: {
    fontFamily: typography.regular,
    fontSize: 13,
    color: colors.textLabel,
    flex: 1,
  },
  mediaRemoveButtonInline: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Upload progress
  uploadProgressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: spacing.md,
  },
  uploadProgressText: {
    fontFamily: typography.regular,
    fontSize: 13,
    color: colors.textSecondary,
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
