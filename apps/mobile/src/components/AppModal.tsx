import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import { colors, typography, radii, shadows, sizes, spacing } from '../theme/tokens';

interface AppModalProps {
  visible: boolean;
  title: string;
  message: string;
  onClose: () => void;
  onConfirm?: () => void;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
}

export function AppModal({
  visible,
  title,
  message,
  onClose,
  onConfirm,
  confirmText = 'Aceptar',
  cancelText = 'Cancelar',
  destructive = false,
}: AppModalProps) {
  const isConfirm = !!onConfirm;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.actions}>
            {isConfirm && (
              <TouchableOpacity style={styles.cancelBtn} onPress={onClose} activeOpacity={0.7}>
                <Text style={styles.cancelText}>{cancelText}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.confirmBtn, destructive && styles.destructiveBtn]}
              onPress={() => {
                if (onConfirm) onConfirm();
                else onClose();
              }}
              activeOpacity={0.7}
            >
              <Text style={[styles.confirmText, destructive && styles.destructiveText]}>
                {isConfirm ? confirmText : 'OK'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xxl,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    padding: spacing.xxl,
    width: '100%',
    maxWidth: 360,
    ...shadows.cardHover,
  },
  title: {
    fontSize: 18,
    fontFamily: typography.semiBold,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  message: {
    fontSize: 14,
    fontFamily: typography.regular,
    color: colors.textSecondary,
    lineHeight: 20,
    marginBottom: spacing.xl,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  cancelBtn: {
    height: sizes.buttonHeight,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontFamily: typography.semiBold,
    color: colors.textSecondary,
  },
  confirmBtn: {
    height: sizes.buttonHeight,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.button,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  destructiveBtn: {
    backgroundColor: '#DC2626',
  },
  confirmText: {
    fontSize: 14,
    fontFamily: typography.semiBold,
    color: colors.white,
  },
  destructiveText: {
    color: colors.white,
  },
});
