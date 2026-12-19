import { Platform, ViewStyle } from 'react-native';

export const Colors = {
  light: {
    background: '#F8FAFC',
    surface: '#FFFFFF',
    surfaceElevated: '#F1F5F9',
    sidebarBg: '#0F172A',
    sidebarText: '#CBD5E1',
    sidebarTextActive: '#FFFFFF',
    sidebarItemActive: '#1E293B',
    sidebarBorder: '#1E293B',
    text: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#94A3B8',
    primary: '#2563EB',
    primaryPressed: '#1D4ED8',
    primarySoft: '#EFF6FF',
    primaryText: '#FFFFFF',
    border: '#E2E8F0',
    borderFocused: '#2563EB',
    error: '#DC2626',
    errorSoft: '#FEF2F2',
    success: '#16A34A',
    successSoft: '#F0FDF4',
    warning: '#D97706',
    warningSoft: '#FFFBEB',
  },
  dark: {
    background: '#090E1A',
    surface: '#111827',
    surfaceElevated: '#1E293B',
    sidebarBg: '#070B14',
    sidebarText: '#94A3B8',
    sidebarTextActive: '#FFFFFF',
    sidebarItemActive: '#1E293B',
    sidebarBorder: '#1F2937',
    text: '#F8FAFC',
    textSecondary: '#94A3B8',
    textMuted: '#64748B',
    primary: '#3B82F6',
    primaryPressed: '#2563EB',
    primarySoft: '#1E3A8A',
    primaryText: '#FFFFFF',
    border: '#1F2937',
    borderFocused: '#3B82F6',
    error: '#F87171',
    errorSoft: '#450A0A',
    success: '#4ADE80',
    successSoft: '#052E16',
    warning: '#FBBF24',
    warningSoft: '#451A03',
  },
} as const;

export type ThemePalette = typeof Colors.light | typeof Colors.dark;
export type ThemeColorName = keyof typeof Colors.light;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
  '3xl': 48,
} as const;

export const Radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
} as const;

export const Typography = {
  h1: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '700' as const,
    letterSpacing: -0.5,
  },
  h2: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700' as const,
    letterSpacing: -0.3,
  },
  h3: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '600' as const,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400' as const,
  },
  bodyMedium: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500' as const,
  },
  label: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600' as const,
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '400' as const,
  },
  button: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600' as const,
  },
} as const;

export const Shadows: Record<'sm' | 'md', ViewStyle> = {
  sm: Platform.select({
    web: {
      boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
    } as unknown as ViewStyle,
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 3,
    },
    android: { elevation: 2 },
    default: {},
  }) as ViewStyle,
  md: Platform.select({
    web: {
      boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
    } as unknown as ViewStyle,
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 12,
    },
    android: { elevation: 4 },
    default: {},
  }) as ViewStyle,
};

export const MaxContentWidth = 480;

export const Layout = {
  sidebarWidth: 248,
  topbarHeight: 64,
  desktopBreakpoint: 900,
  authCardMaxWidth: 440,
  contentMaxWidth: 1200,
} as const;
