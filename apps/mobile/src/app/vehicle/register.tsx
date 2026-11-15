import { useState } from 'react';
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
import { useRouter } from 'expo-router';
import { api } from '../../lib/api';
import { useModal } from '../../contexts/ModalContext';
import { colors, typography, radii, shadows, sizes, spacing } from '../../theme/tokens';

interface Vehicle {
  id: string;
  plate: string;
  brand: string;
  model: string;
  year: number;
  color?: string;
  status: string;
}

// Colombian plate pattern: 3 letters + 2 digits + 1 letter or digit (e.g., ABC12D or ABC123)
const PLATE_REGEX = /^[A-Z]{3}\d{2}[A-Z0-9]$/;

const currentYear = new Date().getFullYear();

interface FormErrors {
  plate?: string;
  brand?: string;
  model?: string;
  year?: string;
}

export default function RegisterVehicle() {
  const router = useRouter();
  const { showAlert } = useModal();

  const [plate, setPlate] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [color, setColor] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function validate(): boolean {
    const newErrors: FormErrors = {};

    const cleanPlate = plate.trim().toUpperCase();
    if (!cleanPlate) {
      newErrors.plate = 'La placa es obligatoria';
    } else if (!PLATE_REGEX.test(cleanPlate)) {
      newErrors.plate = 'Formato invalido. Ej: ABC12D o ABC123';
    }

    if (!brand.trim()) {
      newErrors.brand = 'La marca es obligatoria';
    }

    if (!model.trim()) {
      newErrors.model = 'El modelo es obligatorio';
    }

    const yearNum = parseInt(year, 10);
    if (!year.trim()) {
      newErrors.year = 'El ano es obligatorio';
    } else if (isNaN(yearNum) || yearNum < 1900 || yearNum > currentYear + 1) {
      newErrors.year = `Ingrese un ano entre 1900 y ${currentYear + 1}`;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit() {
    if (!validate()) return;

    setIsSubmitting(true);
    setServerError(null);

    try {
      await api.post<Vehicle>('/vehicles', {
        plate: plate.trim().toUpperCase(),
        brand: brand.trim(),
        model: model.trim(),
        year: parseInt(year, 10),
        color: color.trim() || undefined,
      });

      showAlert('Vehiculo registrado', 'Tu vehiculo ha sido registrado exitosamente.', () => router.back());
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al registrar vehiculo';
      setServerError(message);
    } finally {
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
          <Text style={styles.formTitle}>Registrar vehiculo</Text>

          {serverError && (
            <View style={styles.serverErrorContainer}>
              <Text style={styles.serverErrorText}>{serverError}</Text>
            </View>
          )}

          {/* Placa */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              Placa <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              style={[styles.input, styles.inputMono, errors.plate && styles.inputError]}
              value={plate}
              onChangeText={(text) => {
                setPlate(text.toUpperCase());
                if (errors.plate) setErrors((prev) => ({ ...prev, plate: undefined }));
              }}
              placeholder="ABC12D"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="characters"
              maxLength={6}
            />
            {errors.plate && <Text style={styles.errorText}>{errors.plate}</Text>}
          </View>

          {/* Marca */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              Marca <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              style={[styles.input, errors.brand && styles.inputError]}
              value={brand}
              onChangeText={(text) => {
                setBrand(text);
                if (errors.brand) setErrors((prev) => ({ ...prev, brand: undefined }));
              }}
              placeholder="Ej: Chevrolet"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="words"
            />
            {errors.brand && <Text style={styles.errorText}>{errors.brand}</Text>}
          </View>

          {/* Modelo */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              Modelo <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              style={[styles.input, errors.model && styles.inputError]}
              value={model}
              onChangeText={(text) => {
                setModel(text);
                if (errors.model) setErrors((prev) => ({ ...prev, model: undefined }));
              }}
              placeholder="Ej: Spark GT"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="words"
            />
            {errors.model && <Text style={styles.errorText}>{errors.model}</Text>}
          </View>

          {/* Ano */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              Ano <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              style={[styles.input, styles.inputMono, errors.year && styles.inputError]}
              value={year}
              onChangeText={(text) => {
                setYear(text.replace(/[^0-9]/g, ''));
                if (errors.year) setErrors((prev) => ({ ...prev, year: undefined }));
              }}
              placeholder={`Ej: ${currentYear}`}
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              maxLength={4}
            />
            {errors.year && <Text style={styles.errorText}>{errors.year}</Text>}
          </View>

          {/* Color (opcional) */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Color (opcional)</Text>
            <TextInput
              style={styles.input}
              value={color}
              onChangeText={setColor}
              placeholder="Ej: Rojo"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="words"
            />
          </View>

          {/* Buttons */}
          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => router.back()}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
              onPress={handleSubmit}
              disabled={isSubmitting}
              activeOpacity={0.8}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitButtonText}>Guardar</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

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
  formTitle: {
    fontFamily: typography.bold,
    fontSize: 20,
    color: colors.textPrimary,
    marginBottom: spacing.xl,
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
  inputMono: {
    fontFamily: typography.mono,
    letterSpacing: 1,
  },
  inputError: { borderColor: '#EF4444' },
  errorText: {
    color: '#EF4444',
    fontFamily: typography.regular,
    fontSize: 12,
    marginTop: 4,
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

  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: spacing.sm,
  },
  cancelButton: {
    flex: 1,
    height: sizes.buttonHeight,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    color: colors.textPrimary,
    fontFamily: typography.semiBold,
    fontSize: 14,
  },
  submitButton: {
    flex: 1,
    backgroundColor: colors.orange,
    borderRadius: radii.button,
    height: sizes.buttonHeight,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.buttonOrange,
  },
  submitButtonDisabled: { opacity: 0.6 },
  submitButtonText: {
    color: colors.white,
    fontFamily: typography.semiBold,
    fontSize: 15,
  },
});
