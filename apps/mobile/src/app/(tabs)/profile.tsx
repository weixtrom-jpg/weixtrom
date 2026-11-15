import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import { useModal } from '../../contexts/ModalContext';
import { colors, typography, radii, shadows, spacing } from '../../theme/tokens';

const MENU_ITEMS = [
  { key: 'edit', label: 'Editar perfil', icon: 'create-outline' as const },
  { key: 'notifications', label: 'Notificaciones', icon: 'notifications-outline' as const },
  { key: 'help', label: 'Ayuda', icon: 'help-circle-outline' as const },
  { key: 'logout', label: 'Cerrar sesion', icon: 'log-out-outline' as const },
];

export default function ProfileTab() {
  const { showConfirm } = useModal();
  const { user, logout } = useAuth();

  const initials = `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}` || '?';
  const displayName = user ? `${user.firstName} ${user.lastName}` : 'Usuario';
  const displayEmail = user?.email || '';
  const displayRole = user?.role ? user.role.replace(/_/g, ' ') : '';

  function handleLogout() {
    showConfirm('Cerrar sesion', 'Estas seguro de que deseas cerrar sesion?', () => logout(), 'Cerrar sesion');
  }

  function handleMenuPress(item: string) {
    if (item === 'logout') {
      handleLogout();
    }
  }

  const isLogout = (key: string) => key === 'logout';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      {/* Avatar section */}
      <View style={styles.avatarSection}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <Text style={styles.name}>{displayName}</Text>
        {displayEmail ? <Text style={styles.email}>{displayEmail}</Text> : null}
        {displayRole ? <Text style={styles.role}>{displayRole}</Text> : null}
      </View>

      {/* Menu card */}
      <View style={styles.menuCard}>
        {MENU_ITEMS.map((item, index) => (
          <TouchableOpacity
            key={item.key}
            style={[
              styles.menuItem,
              index < MENU_ITEMS.length - 1 && styles.menuItemBorder,
            ]}
            onPress={() => handleMenuPress(item.key)}
          >
            <Ionicons
              name={item.icon}
              size={20}
              color={isLogout(item.key) ? colors.error : colors.textSecondary}
              style={styles.menuIcon}
            />
            <Text
              style={[
                styles.menuText,
                isLogout(item.key) && styles.menuTextDanger,
              ]}
            >
              {item.label}
            </Text>
            {!isLogout(item.key) && (
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            )}
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { padding: spacing.lg },

  // Avatar section
  avatarSection: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: radii.avatar,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: colors.white,
    fontSize: 24,
    fontFamily: typography.bold,
  },
  name: {
    fontSize: 20,
    fontFamily: typography.bold,
    color: colors.textPrimary,
    marginTop: spacing.md,
  },
  email: {
    fontSize: 14,
    fontFamily: typography.regular,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  role: {
    fontSize: 14,
    fontFamily: typography.regular,
    color: colors.textSecondary,
    marginTop: 2,
  },

  // Menu card
  menuCard: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    ...shadows.card,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: spacing.lg,
    minHeight: 44,
  },
  menuItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  menuIcon: {
    marginRight: spacing.md,
  },
  menuText: {
    flex: 1,
    fontSize: 14,
    fontFamily: typography.medium,
    color: colors.textPrimary,
  },
  menuTextDanger: {
    color: colors.error,
  },
});
