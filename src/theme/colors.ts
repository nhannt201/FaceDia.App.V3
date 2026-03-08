export interface ColorPalette {
  primary: string;
  primaryDark: string;
  primaryLight: string;
  accent: string;
  accentLight: string;
  background: string;
  surface: string;
  card: string;
  border: string;
  divider: string;
  textPrimary: string;
  textSecondary: string;
  textHint: string;
  textInverse: string;
  success: string;
  warning: string;
  error: string;
  info: string;
  glass: string;
  glassBorder: string;
  glassOverlay: string;
  shadow: string;
  white: string;
  black: string;
  transparent: string;
  severityLow: string;
  severityMedium: string;
  severityHigh: string;
  disclaimerBg: string;
  disclaimerBorder: string;
  disclaimerText: string;
  disclaimerTitle: string;
  statusBarStyle: 'dark-content' | 'light-content';
}

export const LightColors: ColorPalette = {
  primary: '#2B90E3',
  primaryDark: '#1A6FB5',
  primaryLight: '#E8F4FD',
  accent: '#5BA8E8',
  accentLight: '#EBF5FF',
  background: '#F8FAFB',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  border: '#E2E8F0',
  divider: '#F0F3F6',
  textPrimary: '#1A2332',
  textSecondary: '#5F6B7A',
  textHint: '#94A3B8',
  textInverse: '#FFFFFF',
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  info: '#3B82F6',
  glass: 'rgba(255, 255, 255, 0.72)',
  glassBorder: 'rgba(43, 144, 227, 0.15)',
  glassOverlay: 'rgba(0, 0, 0, 0.03)',
  shadow: '#000000',
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
  severityLow: '#10B981',
  severityMedium: '#F59E0B',
  severityHigh: '#EF4444',
  disclaimerBg: '#EBF5FF',
  disclaimerBorder: '#2B90E3',
  disclaimerText: '#3B6B94',
  disclaimerTitle: '#1A6FB5',
  statusBarStyle: 'dark-content',
};

export const DarkColors: ColorPalette = {
  primary: '#4DA6F0',
  primaryDark: '#2B90E3',
  primaryLight: '#0D1F2E',
  accent: '#5BA8E8',
  accentLight: '#0D1F2E',
  background: '#0D1117',
  surface: '#161B22',
  card: '#1C2128',
  border: '#2D3748',
  divider: '#21262D',
  textPrimary: '#F0F4F8',
  textSecondary: '#8B9DB3',
  textHint: '#5F6B7A',
  textInverse: '#0D1117',
  success: '#34D399',
  warning: '#FBBF24',
  error: '#F87171',
  info: '#60A5FA',
  glass: 'rgba(22, 27, 34, 0.82)',
  glassBorder: 'rgba(77, 166, 240, 0.12)',
  glassOverlay: 'rgba(255, 255, 255, 0.03)',
  shadow: '#000000',
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
  severityLow: '#34D399',
  severityMedium: '#FBBF24',
  severityHigh: '#F87171',
  disclaimerBg: '#0D1F2E',
  disclaimerBorder: '#4DA6F0',
  disclaimerText: '#8BB8D9',
  disclaimerTitle: '#4DA6F0',
  statusBarStyle: 'light-content',
};

// Default export for backward compatibility — will be overridden by theme hook
const AppColors = LightColors;
export default AppColors;
