import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import LottieView from 'lottie-react-native';
import { CheckCircle, ChevronDown } from 'lucide-react-native';
import { useIsDarkMode, useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, BorderRadius, Shadow } from '@/theme/spacing';
import { ScanHistoryItem } from '@/types';
import { useTranslation } from 'react-i18next';
import { EncryptedImage } from '@/components';

const ITEMS_PER_PAGE = 20;

interface ScanHistoryListProps {
  items: ScanHistoryItem[];
  onItemPress: (item: ScanHistoryItem) => void;
  onItemLongPress?: (item: ScanHistoryItem) => void;
}

const formatDate = (
  timestamp: number,
  t: (key: string, options?: Record<string, unknown>) => string,
): string => {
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

const acneTypeColors: Record<string, string> = {
  comedone: '#D4A574',
  blackhead: '#374151',
  whitehead: '#D1D5DB',
  nodule: '#92400E',
  pustule: '#F59E0B',
  cyst: '#7C3AED',
  skinTag: '#F472B6',
  acne: '#EF4444',
};

const ScanHistoryList = ({
  items,
  onItemPress,
  onItemLongPress,
}: ScanHistoryListProps) => {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const isDark = useIsDarkMode();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [visibleCount, setVisibleCount] = useState(ITEMS_PER_PAGE);

  const visibleItems = useMemo(
    () => items.slice(0, visibleCount),
    [items, visibleCount],
  );
  const hasMore = items.length > visibleCount;

  const handleShowMore = useCallback(() => {
    setVisibleCount(prev => prev + ITEMS_PER_PAGE);
  }, []);

  if (items.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <LottieView
          source={
            isDark
              ? require('@/assets/animations/scandark.json')
              : require('@/assets/animations/scanlight.json')
          }
          autoPlay
          loop
          style={styles.emptyLottie}
        />
        <Text style={styles.emptyText}>{t('home.noHistory')}</Text>
      </View>
    );
  }

  return (
    <View>
      {visibleItems.map(item => {
        const isClean = item.totalDetections === 0;
        const dotColor = isClean
          ? colors.primary
          : acneTypeColors[item.topAcneType] || colors.textHint;

        return (
          <TouchableOpacity
            key={item.id}
            style={styles.item}
            onPress={() => onItemPress(item)}
            onLongPress={() => onItemLongPress?.(item)}
            activeOpacity={0.7}>
            <View style={styles.thumbnailContainer}>
              {item.thumbnailUri ? (
                <EncryptedImage
                  uri={item.thumbnailUri}
                  style={styles.thumbnail}
                />
              ) : (
                <View style={styles.placeholderThumb}>
                  <Text style={styles.placeholderIcon}>📷</Text>
                </View>
              )}
            </View>
            <View style={styles.itemContent}>
              {isClean ? (
                <>
                  <View style={styles.cleanRow}>
                    <CheckCircle
                      size={14}
                      color={colors.primary}
                      strokeWidth={2}
                    />
                    <Text style={[styles.itemType, { color: colors.primary }]}>
                      {t('result.noAcne')}
                    </Text>
                  </View>
                  <Text style={styles.itemMeta}>{t('home.scanClean')}</Text>
                </>
              ) : (
                <>
                  <View style={styles.typeRow}>
                    <View
                      style={[styles.typeDot, { backgroundColor: dotColor }]}
                    />
                    <Text style={styles.itemType}>
                      {t(`acneTypes.${item.topAcneType}`, {
                        defaultValue: item.topAcneType,
                      })}
                    </Text>
                  </View>
                  <Text style={styles.itemMeta}>
                    {item.topAcnePercent.toFixed(1)}% · {item.totalDetections}{' '}
                    {t('result.acneAreas').toLowerCase()}
                  </Text>
                </>
              )}
            </View>
            <Text style={styles.itemDate}>{formatDate(item.timestamp, t)}</Text>
          </TouchableOpacity>
        );
      })}
      {hasMore && (
        <TouchableOpacity
          style={styles.showMoreBtn}
          onPress={handleShowMore}
          activeOpacity={0.7}>
          <ChevronDown size={16} color={colors.primary} strokeWidth={2} />
          <Text style={[styles.showMoreText, { color: colors.primary }]}>
            {t('home.scans', { count: items.length - visibleCount })}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: Spacing.md,
      marginBottom: Spacing.sm,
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
    typeRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    typeDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      marginRight: 6,
    },
    cleanRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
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
    emptyLottie: {
      width: 140,
      height: 140,
      marginBottom: Spacing.md,
    },
    emptyText: {
      ...Typography.body,
      color: colors.textSecondary,
      textAlign: 'center',
      paddingHorizontal: Spacing.xl,
    },
    showMoreBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: Spacing.md,
      gap: 6,
    },
    showMoreText: {
      ...Typography.captionMedium,
      fontWeight: '600',
    },
  });

export default ScanHistoryList;
