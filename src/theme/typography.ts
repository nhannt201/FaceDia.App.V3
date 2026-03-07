import { StyleSheet } from 'react-native';
import { responsive } from '@/utils/responsive';

const fontFamily = {
    regular: 'Inter-Regular',
    medium: 'Inter-Medium',
    semiBold: 'Inter-SemiBold',
    bold: 'Inter-Bold',
};

export const Typography = StyleSheet.create({
    h1: {
        fontFamily: fontFamily.bold,
        fontSize: responsive.fontPixel(28),
        lineHeight: responsive.fontPixel(36),
        letterSpacing: -0.5,
    },
    h2: {
        fontFamily: fontFamily.bold,
        fontSize: responsive.fontPixel(24),
        lineHeight: responsive.fontPixel(32),
        letterSpacing: -0.3,
    },
    h3: {
        fontFamily: fontFamily.semiBold,
        fontSize: responsive.fontPixel(20),
        lineHeight: responsive.fontPixel(28),
    },
    subtitle: {
        fontFamily: fontFamily.semiBold,
        fontSize: responsive.fontPixel(16),
        lineHeight: responsive.fontPixel(24),
    },
    body: {
        fontFamily: fontFamily.regular,
        fontSize: responsive.fontPixel(14),
        lineHeight: responsive.fontPixel(22),
    },
    bodyMedium: {
        fontFamily: fontFamily.medium,
        fontSize: responsive.fontPixel(14),
        lineHeight: responsive.fontPixel(22),
    },
    caption: {
        fontFamily: fontFamily.regular,
        fontSize: responsive.fontPixel(12),
        lineHeight: responsive.fontPixel(18),
    },
    captionMedium: {
        fontFamily: fontFamily.medium,
        fontSize: responsive.fontPixel(12),
        lineHeight: responsive.fontPixel(18),
    },
    button: {
        fontFamily: fontFamily.semiBold,
        fontSize: responsive.fontPixel(15),
        lineHeight: responsive.fontPixel(22),
    },
    small: {
        fontFamily: fontFamily.regular,
        fontSize: responsive.fontPixel(11),
        lineHeight: responsive.fontPixel(16),
    },
});

export { fontFamily };
