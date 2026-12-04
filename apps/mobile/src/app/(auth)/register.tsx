import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../lib/api';
import { colors, typography, radii, shadows, sizes, spacing } from '../../theme/tokens';

const ROLES: { value: string; label: string; desc: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'CLIENT', label: 'Propietario', desc: 'Gestiona tus vehiculos', icon: 'car' },
  { value: 'WORKSHOP_ADMIN', label: 'Taller', desc: 'Administra tu taller', icon: 'build' },
  { value: 'SUPPLIER_ADMIN', label: 'Proveedor', desc: 'Vende repuestos', icon: 'cube' },
  { value: 'TECHNICIAN', label: 'Tecnico', desc: 'Repara vehiculos', icon: 'construct' },
];

export default function RegisterScreen() {
  const router = useRouter();
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', password: '', role: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const update = (field: string, value: string) => setForm((p) => ({ ...p, [field]: value }));

  const handleRegister = async () => {
    if (!form.firstName || !form.lastName || !form.email || !form.password || !form.role) {
      setError('Completa los campos obligatorios y selecciona tu rol');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/register', form);
      router.replace('/(auth)/login');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al registrar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Brand header */}
        <View style={styles.brand}>
          <View style={styles.logoBox}>
            <Ionicons name="build" size={18} color={colors.white} />
          </View>
          <Text style={styles.brandName}>WEIXTROM</Text>
        </View>

        {/* Card */}
        <View style={styles.card}>
          <Text style={styles.heading}>Crea tu cuenta</Text>
          <Text style={styles.headingSub}>Empieza en menos de dos minutos.</Text>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.row}>
            <View style={styles.half}>
              <Text style={styles.label}>Nombre</Text>
              <TextInput
                style={styles.input}
                value={form.firstName}
                onChangeText={(v) => update('firstName', v)}
                placeholderTextColor={colors.textMuted}
                placeholder="Nombre"
              />
            </View>
            <View style={styles.half}>
              <Text style={styles.label}>Apellido</Text>
              <TextInput
                style={styles.input}
                value={form.lastName}
                onChangeText={(v) => update('lastName', v)}
                placeholderTextColor={colors.textMuted}
                placeholder="Apellido"
              />
            </View>
          </View>

          <Text style={styles.label}>Correo</Text>
          <TextInput
            style={styles.input}
            value={form.email}
            onChangeText={(v) => update('email', v)}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholderTextColor={colors.textMuted}
            placeholder="tu@correo.com"
          />

          <Text style={styles.label}>Telefono</Text>
          <TextInput
            style={styles.input}
            value={form.phone}
            onChangeText={(v) => update('phone', v)}
            keyboardType="phone-pad"
            placeholderTextColor={colors.textMuted}
            placeholder="300 123 4567"
          />

          <Text style={styles.label}>Contrasena</Text>
          <TextInput
            style={styles.input}
            value={form.password}
            onChangeText={(v) => update('password', v)}
            secureTextEntry
            placeholderTextColor={colors.textMuted}
            placeholder="Min. 8 caracteres"
          />

          <Text style={styles.roleSectionLabel}>Soy...</Text>
          <View style={styles.roleGrid}>
            {ROLES.map((r) => {
              const selected = form.role === r.value;
              return (
                <TouchableOpacity
                  key={r.value}
                  style={[styles.roleBtn, selected && styles.roleBtnActive]}
                  onPress={() => update('role', r.value)}
                  activeOpacity={0.7}
                >
                  <View style={styles.roleTop}>
                    <View style={[styles.roleIconBox, selected && styles.roleIconBoxActive]}>
                      <Ionicons name={r.icon} size={16} color={selected ? colors.navy : colors.textSecondary} />
                    </View>
                    <View style={[styles.radioOuter, selected && styles.radioOuterActive]}>
                      {selected && <View style={styles.radioInner} />}
                    </View>
                  </View>
                  <Text style={[styles.roleLabel, selected && styles.roleLabelActive]}>{r.label}</Text>
                  <Text style={styles.roleDesc}>{r.desc}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleRegister}
            disabled={loading}
            activeOpacity={0.8}
          >
            <Text style={styles.buttonText}>{loading ? 'Creando...' : 'Crear cuenta'}</Text>
          </TouchableOpacity>

          <View style={styles.linkRow}>
            <Text style={styles.linkLabel}>Ya tienes cuenta? </Text>
            <Link href="/(auth)/login" style={styles.link}>Inicia sesion</Link>
          </View>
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
    paddingTop: 48,
    paddingBottom: 40,
  },
  brand: {
    alignItems: 'center',
    marginBottom: 24,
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
    ...shadows.card,
  },
  heading: {
    fontSize: 24,
    fontFamily: typography.bold,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  headingSub: {
    fontSize: 14,
    fontFamily: typography.regular,
    color: colors.textSecondary,
    marginBottom: spacing.xl,
  },
  errorBox: {
    backgroundColor: colors.errorBg,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: radii.button,
    padding: spacing.md,
    marginBottom: spacing.md,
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
    marginTop: spacing.md,
  },
  input: {
    height: sizes.inputHeight,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    paddingHorizontal: 14,
    fontFamily: typography.regular,
    fontSize: 14,
    color: colors.textPrimary,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  half: {
    flex: 1,
  },
  roleSectionLabel: {
    fontSize: 13,
    fontFamily: typography.semiBold,
    color: colors.textLabel,
    marginBottom: spacing.sm,
    marginTop: spacing.lg,
  },
  roleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  roleBtn: {
    width: '48%',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    padding: 14,
    backgroundColor: colors.white,
  },
  roleBtnActive: {
    borderColor: colors.navy,
    backgroundColor: '#F4F6FA',
  },
  roleTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  roleIconBox: {
    width: sizes.iconBoxSmall,
    height: sizes.iconBoxSmall,
    borderRadius: radii.button,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleIconBoxActive: {
    backgroundColor: '#E8EDF6',
  },
  radioOuter: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: {
    borderColor: colors.navy,
  },
  radioInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.navy,
  },
  roleLabel: {
    fontSize: 14,
    fontFamily: typography.semiBold,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  roleLabelActive: {
    color: colors.navy,
  },
  roleDesc: {
    fontSize: 12,
    fontFamily: typography.regular,
    color: colors.textSecondary,
  },
  button: {
    height: sizes.buttonHeight,
    backgroundColor: colors.orange,
    borderRadius: radii.button,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xl,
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
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: spacing.lg,
  },
  linkLabel: {
    fontSize: 14,
    fontFamily: typography.regular,
    color: colors.textSecondary,
  },
  link: {
    color: colors.orange,
    fontSize: 14,
    fontFamily: typography.semiBold,
  },
});
