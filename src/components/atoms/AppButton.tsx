import React, { useMemo } from 'react';
import {
    TouchableOpacity,
    Text,
    StyleSheet,
    ViewStyle,
    TextStyle,
    ActivityIndicator,
} from 'react-native';
import { useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { BorderRadius, Spacing } from '@/theme/spacing';

interface ButtonProps {
    onPress: () => void;
    title: string;
    variant?: 'primary' | 'secondary' | 'ghost';
    size?: 'sm' | 'md' | 'lg';
    style?: ViewStyle;
    textStyle?: TextStyle;
    disabled?: boolean;
    loading?: boolean;
    fullWidth?: boolean;
}

const AppButton = ({
    onPress,
    title,
    variant = 'primary',
    size = 'md',
    style,
    textStyle,
    disabled = false,
    loading = false,
    fullWidth = false,
}: ButtonProps) => {
    const colors = useThemeColors();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const buttonStyles = [
        styles.base,
        styles[variant],
        styles[`size_${size}`],
        fullWidth && styles.fullWidth,
        disabled && styles.disabled,
        style,
    ];

    const textStyles = [
        styles.text,
        styles[`text_${variant}`],
        styles[`text_${size}`],
        disabled && styles.textDisabled,
        textStyle,
    ];

    return (
        <TouchableOpacity
            style={buttonStyles}
            onPress={onPress}
            disabled={disabled || loading}
            activeOpacity={0.7}>
            {loading ? (
                <ActivityIndicator
                    color={variant === 'primary' ? colors.white : colors.primary}
                    size="small"
                />
            ) : (
                <Text style={textStyles}>{title}</Text>
            )}
        </TouchableOpacity>
    );
};

const createStyles = (colors: ColorPalette) =>
    StyleSheet.create({
        base: {
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: BorderRadius.md,
        },
        primary: {
            backgroundColor: colors.primary,
        },
        secondary: {
            backgroundColor: colors.surface,
            borderWidth: 1.5,
            borderColor: colors.border,
        },
        ghost: {
            backgroundColor: colors.transparent,
        },
        size_sm: {
            paddingVertical: Spacing.sm,
            paddingHorizontal: Spacing.md,
        },
        size_md: {
            paddingVertical: Spacing.md,
            paddingHorizontal: Spacing.lg,
        },
        size_lg: {
            paddingVertical: Spacing.lg,
            paddingHorizontal: Spacing.xl,
        },
        fullWidth: {
            width: '100%',
        },
        disabled: {
            opacity: 0.5,
        },
        text: {
            ...Typography.button,
        },
        text_primary: {
            color: colors.textInverse,
        },
        text_secondary: {
            color: colors.textPrimary,
        },
        text_ghost: {
            color: colors.primary,
        },
        text_sm: {
            ...Typography.captionMedium,
        },
        text_md: {
            ...Typography.button,
        },
        text_lg: {
            ...Typography.subtitle,
        },
        textDisabled: {
            color: colors.textHint,
        },
    });

export default AppButton;
