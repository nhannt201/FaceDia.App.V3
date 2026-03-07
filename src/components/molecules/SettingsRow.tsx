import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing } from '@/theme/spacing';

interface SettingsRowProps {
    label: string;
    value?: string;
    onPress?: () => void;
    rightElement?: React.ReactNode;
    danger?: boolean;
}

const SettingsRow = ({
    label,
    value,
    onPress,
    rightElement,
    danger = false,
}: SettingsRowProps) => {
    const colors = useThemeColors();
    const styles = useMemo(() => createStyles(colors), [colors]);

    return (
        <TouchableOpacity
            style={styles.row}
            onPress={onPress}
            disabled={!onPress}
            activeOpacity={onPress ? 0.6 : 1}>
            <Text style={[styles.label, danger && styles.dangerLabel]}>{label}</Text>
            <View style={styles.right}>
                {value && <Text style={styles.value}>{value}</Text>}
                {rightElement}
                {onPress && <Text style={styles.chevron}>›</Text>}
            </View>
        </TouchableOpacity>
    );
};

const createStyles = (colors: ColorPalette) =>
    StyleSheet.create({
        row: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingVertical: Spacing.lg,
            paddingHorizontal: Spacing.lg,
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: colors.divider,
        },
        label: {
            ...Typography.bodyMedium,
            color: colors.textPrimary,
            flex: 1,
        },
        dangerLabel: {
            color: colors.error,
        },
        right: {
            flexDirection: 'row',
            alignItems: 'center',
        },
        value: {
            ...Typography.body,
            color: colors.textSecondary,
            marginRight: Spacing.sm,
        },
        chevron: {
            fontSize: 20,
            color: colors.textHint,
            marginLeft: Spacing.xs,
        },
    });

export default SettingsRow;
