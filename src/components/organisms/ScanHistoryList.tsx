import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Animated,
} from 'react-native';
import Swipeable from 'react-native-gesture-handler/Swipeable';
import { CheckCircle, ChevronDown, Trash2 } from 'lucide-react-native';
import { useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, BorderRadius, Shadow } from '@/theme/spacing';
import { ScanHistoryItem } from '@/types';
import { useTranslation } from 'react-i18next';

const ITEMS_PER_PAGE = 20;

interface ScanHistoryListProps {
  items: ScanHistoryItem[];
  onItemPress: (item: ScanHistoryItem) => void;
  onItemLongPress?: (item: ScanHistoryItem) => void;
  onItemDelete?: (item: ScanHistoryItem) => void;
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
  onItemDelete,
}: ScanHistoryListProps) => {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [visibleCount, setVisibleCount] = useState(ITEMS_PER_PAGE);
  const swipeableRefs = useRef<Map<string, Swipeable>>(new Map());

  const visibleItems = useMemo(
    () => items.slice(0, visibleCount),
    [items, visibleCount],
  );
  const hasMore = items.length > visibleCount;

  const handleShowMore = useCallback(() => {
    setVisibleCount(prev => prev + ITEMS_PER_PAGE);
  }, []);

  const renderRightActions = useCallback(
    (
      _progress: Animated.AnimatedInterpolation<number>,
      dragX: Animated.AnimatedInterpolation<number>,
      item: ScanHistoryItem,
    ) => {
      const scale = dragX.interpolate({
        inputRange: [-80, -40, 0],
        outputRange: [1, 0.8, 0],
        extrapolate: 'clamp',
      });
      return (
        <TouchableOpacity
          style={[styles.deleteAction, { backgroundColor: colors.error }]}
          onPress={() => {
            swipeableRefs.current.get(item.id)?.close();
            onItemDelete?.(item);
          }}
          activeOpacity={0.7}>
          <Animated.View style={{ transform: [{ scale }] }}>
            <Trash2 size={20} color="#FFFFFF" strokeWidth={2} />
          </Animated.View>
        </TouchableOpacity>
      );
    },
    [colors.error, onItemDelete, styles.deleteAction],
  );

  if (items.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyIcon}>🔍</Text>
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
          <Swipeable
            key={item.id}
            ref={ref => {
              if (ref) {
                swipeableRefs.current.set(item.id, ref);
              } else {
                swipeableRefs.current.delete(item.id);
              }
            }}
            renderRightActions={(progress, dragX) =>
              renderRightActions(progress, dragX, item)
            }
            overshootRight={false}
            friction={2}>
            <TouchableOpacity
              style={styles.item}
              onPress={() => onItemPress(item)}
              onLongPress={() => onItemLongPress?.(item)}
              activeOpacity={0.7}>
              <View style={styles.thumbnailContainer}>
                {item.thumbnailUri ? (
                  <Image
                    source={{ uri: item.thumbnailUri }}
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
                      <Text
                        style={[styles.itemType, { color: colors.primary }]}>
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
              <Text style={styles.itemDate}>
                {formatDate(item.timestamp, t)}
              </Text>
            </TouchableOpacity>
          </Swipeable>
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
      padding: Spacing.md,
      marginBottom: Spacing.sm,
      ...Shadow.sm,
    },
    deleteAction: {
      justifyContent: 'center',
      alignItems: 'center',
      width: 72,
      borderRadius: BorderRadius.md,
      marginBottom: Spacing.sm,
      marginLeft: Spacing.xs,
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
