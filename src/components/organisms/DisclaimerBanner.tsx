import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, BorderRadius, Shadow } from '@/theme/spacing';
import { useTranslation } from 'react-i18next';

const DisclaimerBanner = () => {
    const { t } = useTranslation();
    const colors = useThemeColors();
    const styles = useMemo(() => createStyles(colors), [colors]);

    return (
        <View style={styles.container}>
            <View style={styles.iconRow}>
                <Text style={styles.icon}>⚕️</Text>
                <Text style={styles.title}>{t('disclaimer.title')}</Text>
            </View>
            <Text style={styles.text}>{t('disclaimer.text')}</Text>
        </View>
    );
};

const createStyles = (colors: ColorPalette) =>
    StyleSheet.create({
        container: {
            backgroundColor: colors.disclaimerBg,
            borderRadius: BorderRadius.md,
            padding: Spacing.lg,
            borderLeftWidth: 4,
            borderLeftColor: colors.disclaimerBorder,
            ...Shadow.sm,
        },
        iconRow: {
            flexDirection: 'row',
            alignItems: 'center',
            marginBottom: Spacing.sm,
        },
        icon: {
            fontSize: 18,
            marginRight: Spacing.sm,
        },
        title: {
            ...Typography.captionMedium,
            color: colors.disclaimerTitle,
            textTransform: 'uppercase',
            letterSpacing: 0.5,
        },
        text: {
            ...Typography.caption,
            color: colors.disclaimerText,
            lineHeight: 18,
        },
    });

export default DisclaimerBanner;
