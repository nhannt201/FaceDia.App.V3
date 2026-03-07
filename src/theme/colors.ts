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
    primary: '#00C9A7',
    primaryDark: '#00A88A',
    primaryLight: '#E0FFF8',
    accent: '#34D399',
    accentLight: '#ECFDF5',
    background: '#F8FAF9',
    surface: '#FFFFFF',
    card: '#FFFFFF',
    border: '#E2E8F0',
    divider: '#F0F4F3',
    textPrimary: '#1A2332',
    textSecondary: '#5F6B7A',
    textHint: '#94A3B8',
    textInverse: '#FFFFFF',
    success: '#10B981',
    warning: '#F59E0B',
    error: '#EF4444',
    info: '#3B82F6',
    glass: 'rgba(255, 255, 255, 0.72)',
    glassBorder: 'rgba(0, 201, 167, 0.15)',
    glassOverlay: 'rgba(0, 0, 0, 0.03)',
    shadow: '#000000',
    white: '#FFFFFF',
    black: '#000000',
    transparent: 'transparent',
    severityLow: '#10B981',
    severityMedium: '#F59E0B',
    severityHigh: '#EF4444',
    disclaimerBg: '#FFF8E1',
    disclaimerBorder: '#F59E0B',
    disclaimerText: '#92400E',
    disclaimerTitle: '#B7791F',
    statusBarStyle: 'dark-content',
};

export const DarkColors: ColorPalette = {
    primary: '#00E4BF',
    primaryDark: '#00C9A7',
    primaryLight: '#0D2B26',
    accent: '#34D399',
    accentLight: '#0D2B26',
    background: '#0D1117',
    surface: '#161B22',
    card: '#1C2128',
    border: '#2D3748',
    divider: '#21262D',
    textPrimary: '#F0F6F4',
    textSecondary: '#8B9DB3',
    textHint: '#5F6B7A',
    textInverse: '#0D1117',
    success: '#34D399',
    warning: '#FBBF24',
    error: '#F87171',
    info: '#60A5FA',
    glass: 'rgba(22, 27, 34, 0.82)',
    glassBorder: 'rgba(0, 228, 191, 0.12)',
    glassOverlay: 'rgba(255, 255, 255, 0.03)',
    shadow: '#000000',
    white: '#FFFFFF',
    black: '#000000',
    transparent: 'transparent',
    severityLow: '#34D399',
    severityMedium: '#FBBF24',
    severityHigh: '#F87171',
    disclaimerBg: '#2D2618',
    disclaimerBorder: '#FBBF24',
    disclaimerText: '#FDE68A',
    disclaimerTitle: '#FBBF24',
    statusBarStyle: 'light-content',
};

// Default export for backward compatibility — will be overridden by theme hook
const AppColors = LightColors;
export default AppColors;
