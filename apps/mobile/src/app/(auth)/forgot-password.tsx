import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import { colors, typography, radii, shadows, sizes, spacing } from '../../theme/tokens';

export default function ForgotPasswordScreen() {
  const { forgotPassword } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async () => {
    if (!email) {
      setError('Escribe tu correo electrónico');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await forgotPassword(email);
      setSent(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al enviar el enlace');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.brand}>
          <View style={styles.logoBox}>
            <Ionicons name="build" size={18} color={colors.white} />
          </View>
          <Text style={styles.brandName}>WEIXTROM</Text>
        </View>

        <View style={styles.card}>
          {sent ? (
            <>
              <View style={styles.iconCircleSuccess}>
                <Ionicons name="checkmark-circle" size={28} color={colors.success} />
              </View>
              <Text style={styles.heading}>Revisa tu correo</Text>
              <Text style={styles.headingSub}>
                Si el correo existe en nuestro sistema, enviamos un enlace para crear una nueva
                contraseña a:
              </Text>
              <Text style={styles.emailSent}>{email}</Text>

              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() => { setSent(false); setEmail(''); }}
                activeOpacity={0.8}
              >
                <Text style={styles.secondaryButtonText}>Usar otro correo</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <View style={styles.iconCircle}>
                <Ionicons name="key-outline" size={24} color={colors.navy} />
              </View>
              <Text style={styles.heading}>¿Olvidaste tu contraseña?</Text>
              <Text style={styles.headingSub}>
                Escribe tu correo y te enviamos un enlace para crear una nueva.
              </Text>

              {error ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              <Text style={styles.label}>Correo electrónico</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="tu@correo.com"
                placeholderTextColor={colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
              />

              <TouchableOpacity
                style={[styles.button, loading && styles.buttonDisabled]}
                onPress={handleSubmit}
                disabled={loading}
                activeOpacity={0.8}
              >
                <Text style={styles.buttonText}>
                  {loading ? 'Enviando...' : 'Enviar enlace'}
                </Text>
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity
            style={styles.backLink}
            onPress={() => router.back()}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={16} color={colors.textSecondary} />
            <Text style={styles.backLinkText}>Volver al login</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.xxl,
  },
  brand: {
    alignItems: 'center',
    marginBottom: 32,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  logoBox: {
    width: 36,
    height: 36,
    borderRadius: radii.button,
    backgroundColor: colors.orange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 20,
    fontFamily: typography.bold,
    color: colors.navy,
    letterSpacing: 20 * 0.06,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    padding: spacing.xxl,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    ...shadows.card,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: '#E8EDF6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  iconCircleSuccess: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: colors.successBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  heading: {
    fontSize: 20,
    fontFamily: typography.bold,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
    textAlign: 'center',
  },
  headingSub: {
    fontSize: 14,
    fontFamily: typography.regular,
    color: colors.textSecondary,
    marginBottom: spacing.md,
    textAlign: 'center',
  },
  emailSent: {
    fontSize: 14,
    fontFamily: typography.semiBold,
    color: colors.navy,
    marginBottom: spacing.xl,
    textAlign: 'center',
  },
  errorBox: {
    backgroundColor: colors.errorBg,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: radii.button,
    padding: spacing.md,
    marginBottom: spacing.md,
    width: '100%',
  },
  errorText: {
    fontFamily: typography.regular,
    fontSize: 13,
    color: colors.error,
  },
  label: {
    fontSize: 13,
    fontFamily: typography.semiBold,
    color: colors.textLabel,
    marginBottom: 6,
    alignSelf: 'flex-start',
  },
  input: {
    height: sizes.inputHeight,
    width: '100%',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    paddingHorizontal: 14,
    fontFamily: typography.regular,
    fontSize: 14,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  button: {
    height: sizes.buttonHeight,
    width: '100%',
    backgroundColor: colors.orange,
    borderRadius: radii.button,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
    ...shadows.buttonOrange,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: colors.white,
    fontFamily: typography.semiBold,
    fontSize: 15,
  },
  secondaryButton: {
    height: sizes.buttonHeight,
    width: '100%',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: colors.textPrimary,
    fontFamily: typography.semiBold,
    fontSize: 14,
  },
  backLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.lg,
  },
  backLinkText: {
    fontSize: 14,
    fontFamily: typography.regular,
    color: colors.textSecondary,
  },
});
