export const colors = {
  navy: '#1F3864',
  navyDark: '#152849',
  navyLight: '#2A4A82',
  orange: '#FF6B35',
  orangeHover: '#F05A24',
  amber: '#F59E0B',
  bg: '#F7F8FA',
  white: '#FFFFFF',
  border: '#E2E6ED',
  borderLight: '#F1F3F6',
  textPrimary: '#111827',
  textSecondary: '#6B7280',
  textMuted: '#9CA3AF',
  textLabel: '#374151',
  surfaceMuted: '#F7F8FA',
  surfaceHover: '#FAFBFC',
  // Badge colors
  badgeNavy: { bg: '#E8EDF6', fg: '#1F3864' },
  badgeGreen: { bg: '#E7F6EC', fg: '#15803D' },
  badgeAmber: { bg: '#FEF3C7', fg: '#92400E' },
  badgeGray: { bg: '#F1F3F6', fg: '#4B5563' },
  badgeOrange: { bg: '#FFEFE8', fg: '#B93E12' },
  badgeRed: { bg: '#FDECEC', fg: '#B91C1C' },
  // Semantic
  success: '#16A34A',
  warning: '#B45309',
  error: '#B91C1C',
  errorBg: '#FEF2F2',
  warningBg: '#FFFBEB',
  successBg: '#E7F6EC',
};

export const typography = {
  // Inter variants
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semiBold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  // JetBrains Mono
  mono: 'JetBrainsMono_400Regular',
  monoBold: 'JetBrainsMono_700Bold',
};

export const radii = {
  card: 12,
  button: 8,
  input: 8,
  pill: 999,
  avatar: 999,
  iconBox: 10,
};

export const shadows = {
  card: {
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  cardHover: {
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 4,
  },
  buttonOrange: {
    shadowColor: '#FF6B35',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.4,
    shadowRadius: 2,
    elevation: 2,
  },
};

export const sizes = {
  inputHeight: 44,
  buttonHeight: 46,
  headerHeight: 60,
  tabBarHeight: 80,
  iconBoxSmall: 32,
  iconBoxMedium: 44,
  iconBoxLarge: 64,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
};
