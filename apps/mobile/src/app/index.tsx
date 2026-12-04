import { useEffect } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { colors, typography, radii, shadows, sizes, spacing } from '../theme/tokens';

export default function HomeScreen() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading) return;
    if (user) {
      router.replace('/(tabs)');
    }
  }, [user, isLoading]);

  function handleLogin() {
    router.push('/(auth)/login');
  }

  function handleRegister() {
    router.push('/(auth)/register');
  }

  return (
    <LinearGradient
      colors={[colors.navyDark, colors.navy]}
      style={styles.container}
    >
      <StatusBar style="light" />

      <View style={styles.content}>
        {/* Logo */}
        <View style={styles.logoBox}>
          <Ionicons name="build" size={28} color={colors.white} />
        </View>

        {/* Brand */}
        <Text style={styles.title}>WEIXTROM</Text>
        <Text style={styles.subtitle}>Gestion de mantenimiento vehicular</Text>
      </View>

      {/* Buttons */}
      <View style={styles.buttonsContainer}>
        <Pressable style={styles.loginButton} onPress={handleLogin}>
          <Text style={styles.loginButtonText}>Iniciar sesion</Text>
        </Pressable>

        <Pressable style={styles.registerButton} onPress={handleRegister}>
          <Text style={styles.registerButtonText}>Crear cuenta</Text>
        </Pressable>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xxl,
  },
  content: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  logoBox: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: colors.orange,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: 28,
    fontFamily: typography.bold,
    color: colors.white,
    letterSpacing: 28 * 0.14,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: typography.regular,
    color: 'rgba(255,255,255,0.7)',
    marginTop: spacing.sm,
  },
  buttonsContainer: {
    width: '100%',
    paddingBottom: 60,
    gap: spacing.md,
  },
  loginButton: {
    height: sizes.buttonHeight,
    backgroundColor: colors.orange,
    borderRadius: radii.button,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.buttonOrange,
  },
  loginButtonText: {
    color: colors.white,
    fontFamily: typography.semiBold,
    fontSize: 15,
  },
  registerButton: {
    height: sizes.buttonHeight,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  registerButtonText: {
    color: colors.white,
    fontFamily: typography.semiBold,
    fontSize: 15,
  },
});
