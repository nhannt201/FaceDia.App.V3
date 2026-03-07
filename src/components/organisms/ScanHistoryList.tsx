import React, { useMemo } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    Image,
} from 'react-native';
import { useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, BorderRadius, Shadow } from '@/theme/spacing';
import { ScanHistoryItem } from '@/types';
import { useTranslation } from 'react-i18next';

interface ScanHistoryListProps {
    items: ScanHistoryItem[];
    onItemPress: (item: ScanHistoryItem) => void;
    onItemLongPress?: (item: ScanHistoryItem) => void;
}

const formatDate = (timestamp: number, t: any): string => {
    const now = Date.now();
    const diff = now - timestamp;
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (days === 0) {
        return t('home.today');
    }
    if (days === 1) {
        return t('home.yesterday');
    }
    return t('home.daysAgo', { count: days });
};

const acneTypeEmoji: Record<string, string> = {
    blackhead: '⚫',
    whitehead: '⚪',
    papule: '🔴',
    pustule: '🟡',
    nodule: '🟤',
    cyst: '🟣',
    darkSpot: '🟫',
    milia: '⭕',
    scar: '🔵',
};

const ScanHistoryList = ({
    items,
    onItemPress,
    onItemLongPress,
}: ScanHistoryListProps) => {
    const { t } = useTranslation();
    const colors = useThemeColors();
    const styles = useMemo(() => createStyles(colors), [colors]);

    if (items.length === 0) {
        return (
            <View style={styles.emptyContainer}>
                <Text style={styles.emptyIcon}>🔍</Text>
                <Text style={styles.emptyText}>{t('home.noHistory')}</Text>
            </View>
        );
    }

    const renderItem = ({ item }: { item: ScanHistoryItem }) => (
        <TouchableOpacity
            style={styles.item}
            onPress={() => onItemPress(item)}
            onLongPress={() => onItemLongPress?.(item)}
            activeOpacity={0.7}>
            <View style={styles.thumbnailContainer}>
                {item.thumbnailUri ? (
                    <Image source={{ uri: item.thumbnailUri }} style={styles.thumbnail} />
                ) : (
                    <View style={styles.placeholderThumb}>
                        <Text style={styles.placeholderIcon}>📷</Text>
                    </View>
                )}
            </View>
            <View style={styles.itemContent}>
                <Text style={styles.itemType}>
                    {acneTypeEmoji[item.topAcneType] || '•'}{' '}
                    {t(`acneTypes.${item.topAcneType}`, { defaultValue: item.topAcneType })}
                </Text>
                <Text style={styles.itemMeta}>
                    {item.topAcnePercent.toFixed(1)}% · {item.totalDetections}{' '}
                    {t('result.acneAreas').toLowerCase()}
                </Text>
            </View>
            <Text style={styles.itemDate}>{formatDate(item.timestamp, t)}</Text>
        </TouchableOpacity>
    );

    return (
        <FlatList
            data={items}
            renderItem={renderItem}
            keyExtractor={item => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.list}
        />
    );
};

const createStyles = (colors: ColorPalette) =>
    StyleSheet.create({
        list: {
            paddingBottom: 100,
        },
        item: {
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: colors.surface,
            borderRadius: BorderRadius.md,
            padding: Spacing.md,
            marginBottom: Spacing.sm,
            ...Shadow.sm,
        },
        thumbnailContainer: {
            width: 48,
            height: 48,
            borderRadius: BorderRadius.sm,
            overflow: 'hidden',
            marginRight: Spacing.md,
        },
        thumbnail: {
            width: '100%',
            height: '100%',
        },
        placeholderThumb: {
            width: '100%',
            height: '100%',
            backgroundColor: colors.primaryLight,
            alignItems: 'center',
            justifyContent: 'center',
        },
        placeholderIcon: {
            fontSize: 20,
        },
        itemContent: {
            flex: 1,
        },
        itemType: {
            ...Typography.bodyMedium,
            color: colors.textPrimary,
        },
        itemMeta: {
            ...Typography.caption,
            color: colors.textSecondary,
            marginTop: 2,
        },
        itemDate: {
            ...Typography.small,
            color: colors.textHint,
        },
        emptyContainer: {
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: Spacing.xxxl,
        },
        emptyIcon: {
            fontSize: 48,
            marginBottom: Spacing.lg,
        },
        emptyText: {
            ...Typography.body,
            color: colors.textSecondary,
            textAlign: 'center',
            paddingHorizontal: Spacing.xl,
        },
    });

export default ScanHistoryList;
