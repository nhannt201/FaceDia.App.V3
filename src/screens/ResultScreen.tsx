import React, { useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  CheckCircle,
  X,
  Search,
} from 'lucide-react-native';
import { useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, BorderRadius, Shadow } from '@/theme/spacing';
import {
  Card,
  AppButton,
  DisclaimerBanner,
  EncryptedImage,
} from '@/components';
import { useResultScreenState } from '@/hooks/useResultScreenState';
import { ScanResult, ClassificationResult, RootStackParamList } from '@/types';
import type { RouteProp } from '@react-navigation/native';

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

const ResultScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'Result'>>();
  const { t } = useTranslation();
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const result = route.params?.result;
  const {
    aiEvalEnabled,
    aiEvalLoading,
    aiEvalScrollRef,
    aiEvalText,
    aiOverviewLoading,
    aiOverviewText,
    handleAskAI,
    handleImageLayout,
    handleToggleInspectMode,
    hasAcne,
    imageContainerRef,
    imageDisplayHeight,
    imageLayout,
    imgTransform,
    inspectMode,
    isModelLoaded,
    loupePos,
    measureImageContainer,
    nearbyDet,
    noAcneSummaryText,
    panHandlers,
    screenWidth,
    selectedDetection,
    setSelectedDetection,
    showOverlay,
    setShowOverlay,
  } = useResultScreenState({ navigation, result });

  const LOUPE_RADIUS = 60;

  const handleGoBack = () => {
    navigation.goBack();
  };

  const renderInlineMarkdown = useCallback(
    (text: string, textColor: string) => {
      const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
      return parts.map((part, index) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <Text key={index} style={{ fontWeight: '700', color: textColor }}>
              {part.slice(2, -2)}
            </Text>
          );
        }
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          return (
            <Text key={index} style={{ fontStyle: 'italic', color: textColor }}>
              {part.slice(1, -1)}
            </Text>
          );
        }
        return part;
      });
    },
    [],
  );

  const renderAiEvalMarkdown = useCallback(
    (text: string, textColor: string) => {
      const cleaned = text.replace(/\n{3,}/g, '\n\n');
      const lines = cleaned.split('\n');
      const elements: React.ReactNode[] = [];

      lines.forEach((line, index) => {
        const trimmed = line.trimStart();

        if (trimmed === '') {
          elements.push(
            <View key={`space-${index}`} style={styles.aiEvalSpacer} />,
          );
          return;
        }

        if (/^#{1,3}\s/.test(trimmed)) {
          const heading = trimmed.replace(/^#+\s/, '');
          elements.push(
            <Text
              key={`heading-${index}`}
              style={[styles.aiEvalHeading, { color: textColor }]}>
              {renderInlineMarkdown(heading, textColor)}
            </Text>,
          );
          return;
        }

        if (/^>\s?/.test(trimmed)) {
          const content = trimmed.replace(/^>\s?/, '');
          elements.push(
            <View
              key={`bq-${index}`}
              style={[
                styles.aiEvalBlockquote,
                {
                  borderLeftColor: colors.primary,
                  backgroundColor: colors.primaryLight,
                },
              ]}>
              <Text
                style={[
                  styles.aiEvalBlockquoteText,
                  { color: colors.textSecondary },
                ]}>
                {renderInlineMarkdown(content, colors.textSecondary)}
              </Text>
            </View>,
          );
          return;
        }

        if (/^[-•*]\s/.test(trimmed)) {
          const content = trimmed.replace(/^[-•*]\s/, '');
          elements.push(
            <View key={`bullet-${index}`} style={styles.aiEvalBulletRow}>
              <Text style={[styles.aiEvalBullet, { color: colors.primary }]}>
                {'\u2022'}
              </Text>
              <Text style={[styles.aiEvalText, { color: textColor }]}>
                {renderInlineMarkdown(content, textColor)}
              </Text>
            </View>,
          );
          return;
        }

        if (/^\d+[.)]\s/.test(trimmed)) {
          const marker = trimmed.match(/^\d+[.)]/)?.[0] ?? '';
          const content = trimmed.replace(/^\d+[.)]\s/, '');
          elements.push(
            <View key={`number-${index}`} style={styles.aiEvalBulletRow}>
              <Text style={[styles.aiEvalBullet, { color: colors.primary }]}>
                {marker}
              </Text>
              <Text style={[styles.aiEvalText, { color: textColor }]}>
                {renderInlineMarkdown(content, textColor)}
              </Text>
            </View>,
          );
          return;
        }

        elements.push(
          <Text
            key={`text-${index}`}
            style={[styles.aiEvalText, { color: textColor }]}>
            {renderInlineMarkdown(trimmed, textColor)}
          </Text>,
        );
      });

      return elements;
    },
    [renderInlineMarkdown, styles, colors],
  );

  if (!result) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <Text style={styles.errorText}>{t('common.error')}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleGoBack} style={styles.backButton}>
          <ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('result.title')}</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Image Preview with Acne Region Overlay */}
        {result.imageUri && (
          <View
            ref={imageContainerRef}
            onLayout={measureImageContainer}
            style={[styles.imageContainer, { height: imageDisplayHeight }]}>
            {/* Pan-responder layer: image + boxes + loupe (no buttons here) */}
            <View style={StyleSheet.absoluteFill} {...panHandlers}>
              <EncryptedImage
                uri={result.imageUri}
                style={styles.image}
                resizeMode="contain"
                onLoad={handleImageLayout}
              />
              {/* Bounding box overlay */}
              {showOverlay &&
                imageLayout.width > 0 &&
                result.details.map((det, idx) => {
                  if (!imgTransform) return null;
                  const { scale, offsetX, offsetY } = imgTransform;
                  const topType = det.classifications[0]?.type || 'unknown';
                  const boxColor = acneTypeColors[topType] || '#2B90E3';
                  const isHighlighted = inspectMode && nearbyDet === det;

                  return (
                    <TouchableOpacity
                      key={`det-${idx}`}
                      style={[
                        styles.boundingBox,
                        {
                          left: det.box.x * scale + offsetX,
                          top: det.box.y * scale + offsetY,
                          width: det.box.width * scale,
                          height: det.box.height * scale,
                          borderColor: isHighlighted ? '#FFFFFF' : boxColor,
                          backgroundColor: isHighlighted
                            ? `${boxColor}50`
                            : `${boxColor}20`,
                          borderWidth: isHighlighted ? 3 : 2,
                        },
                      ]}
                      onPress={() => !inspectMode && setSelectedDetection(det)}
                      activeOpacity={0.7}
                      disabled={inspectMode}
                    />
                  );
                })}
              {/* Inspection loupe */}
              {inspectMode && loupePos && (
                <View
                  pointerEvents="none"
                  style={[
                    styles.loupe,
                    {
                      left: loupePos.x - LOUPE_RADIUS,
                      top: loupePos.y - LOUPE_RADIUS,
                      width: LOUPE_RADIUS * 2,
                      height: LOUPE_RADIUS * 2,
                      borderRadius: LOUPE_RADIUS,
                      borderColor: nearbyDet ? '#EF4444' : '#FFFFFF',
                    },
                  ]}
                />
              )}
              {/* Inspection tooltip */}
              {inspectMode && loupePos && nearbyDet && (
                <View
                  pointerEvents="none"
                  style={[
                    styles.inspectTooltip,
                    {
                      left: Math.max(
                        4,
                        Math.min(loupePos.x - 80, screenWidth - 164),
                      ),
                      top: Math.max(4, loupePos.y - LOUPE_RADIUS - 50),
                      backgroundColor: colors.surface,
                    },
                  ]}>
                  {nearbyDet.classifications.slice(0, 2).map((cls, i) => (
                    <Text
                      key={i}
                      style={[
                        styles.inspectTooltipText,
                        { color: colors.textPrimary },
                      ]}
                      numberOfLines={1}>
                      {t(`acneTypes.${cls.type}`, { defaultValue: cls.type })}{' '}
                      {cls.percent.toFixed(0)}%
                    </Text>
                  ))}
                </View>
              )}
            </View>

            {/* Buttons rendered outside the panResponder view so they always receive taps */}
            {/* Toggle overlay button */}
            {hasAcne && !inspectMode && (
              <TouchableOpacity
                style={styles.overlayToggle}
                onPress={() => setShowOverlay(!showOverlay)}>
                {showOverlay ? (
                  <EyeOff size={16} color="#FFFFFF" strokeWidth={2} />
                ) : (
                  <Eye size={16} color="#FFFFFF" strokeWidth={2} />
                )}
              </TouchableOpacity>
            )}
            {/* Inspect toggle button */}
            {hasAcne && (
              <TouchableOpacity
                style={[
                  styles.inspectToggle,
                  inspectMode && { backgroundColor: colors.primary },
                ]}
                onPress={handleToggleInspectMode}>
                <Search size={16} color="#FFFFFF" strokeWidth={2} />
              </TouchableOpacity>
            )}
            {/* Detection count badge */}
            <View style={styles.detectionBadge}>
              <Text style={styles.detectionBadgeText}>
                {result.details.length} {t('result.acneAreas')}
              </Text>
            </View>
          </View>
        )}

        {/* Detection Detail Modal */}
        <Modal
          visible={!!selectedDetection}
          transparent
          animationType="fade"
          onRequestClose={() => setSelectedDetection(null)}>
          <View style={styles.modalOverlay}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={() => setSelectedDetection(null)}
            />
            <View
              style={[
                styles.modalContent,
                { backgroundColor: colors.surface },
              ]}>
              <View style={styles.modalHeader}>
                <Text
                  style={[styles.modalTitle, { color: colors.textPrimary }]}>
                  {t('result.details')}
                </Text>
                <TouchableOpacity onPress={() => setSelectedDetection(null)}>
                  <X size={20} color={colors.textSecondary} strokeWidth={2} />
                </TouchableOpacity>
              </View>
              {selectedDetection?.classifications.map((cls, idx) => (
                <View key={`cls-${idx}`} style={styles.modalRow}>
                  <View
                    style={[
                      styles.colorDot,
                      {
                        backgroundColor:
                          acneTypeColors[cls.type] || colors.textHint,
                      },
                    ]}
                  />
                  <Text
                    style={[styles.modalLabel, { color: colors.textPrimary }]}>
                    {t(`acneTypes.${cls.type}`, { defaultValue: cls.type })}
                  </Text>
                  <Text
                    style={[
                      styles.modalPercent,
                      { color: colors.textSecondary },
                    ]}>
                    {cls.percent.toFixed(1)}%
                  </Text>
                </View>
              ))}
              <Text
                style={[styles.modalConfidence, { color: colors.textHint }]}>
                {t('result.confidence', {
                  value: (
                    (selectedDetection?.box.confidence || 0) * 100
                  ).toFixed(0),
                })}
              </Text>
              {/* AI Zone Analysis */}
              {aiEvalEnabled && isModelLoaded && (
                <View style={styles.aiEvalSection}>
                  <Text
                    style={[styles.aiEvalTitle, { color: colors.textPrimary }]}>
                    {t('result.aiEvalTitle')}
                  </Text>
                  {aiEvalLoading && !aiEvalText ? (
                    <View style={styles.aiEvalLoadingRow}>
                      <ActivityIndicator size="small" color={colors.primary} />
                      <Text
                        style={[
                          styles.aiEvalLoadingText,
                          { color: colors.textHint },
                        ]}>
                        {t('result.aiEvalLoading')}
                      </Text>
                    </View>
                  ) : null}
                  {aiEvalText ? (
                    <ScrollView
                      ref={aiEvalScrollRef}
                      style={styles.aiEvalScroll}
                      nestedScrollEnabled
                      keyboardShouldPersistTaps="handled"
                      showsVerticalScrollIndicator>
                      <View style={styles.aiContentWrap}>
                        {renderAiEvalMarkdown(aiEvalText, colors.textSecondary)}
                      </View>
                    </ScrollView>
                  ) : null}
                </View>
              )}
              {aiEvalEnabled && !isModelLoaded && (
                <Text
                  style={[
                    styles.aiEvalUnavailable,
                    { color: colors.textHint },
                  ]}>
                  {t('result.aiEvalUnavailable')}
                </Text>
              )}
            </View>
          </View>
        </Modal>

        {/* Conclusion Card */}
        {!hasAcne && (
          <Card style={styles.conclusionCard}>
            <View style={styles.conclusionHeader}>
              <CheckCircle
                size={20}
                color={colors.primary}
                strokeWidth={2}
                style={{ marginRight: Spacing.sm }}
              />
              <Text style={styles.conclusionTitle}>
                {t('result.conclusion')}
              </Text>
            </View>
            <Text style={styles.conclusionText}>{noAcneSummaryText}</Text>
          </Card>
        )}

        {aiEvalEnabled && isModelLoaded && hasAcne && (
          <Card style={styles.aiOverviewCard}>
            <Text style={styles.aiOverviewTitle}>
              {t('result.aiOverviewTitle')}
            </Text>
            {aiOverviewLoading && !aiOverviewText ? (
              <View style={styles.aiOverviewLoadingRow}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text
                  style={[
                    styles.aiOverviewLoadingText,
                    { color: colors.textHint },
                  ]}>
                  {t('result.aiOverviewLoading')}
                </Text>
              </View>
            ) : null}
            {aiOverviewText ? (
              <View style={styles.aiContentWrap}>
                {renderAiEvalMarkdown(aiOverviewText, colors.textSecondary)}
              </View>
            ) : null}
          </Card>
        )}

        {/* Acne Type Breakdown */}
        {hasAcne && (
          <Card style={styles.breakdownCard}>
            <Text style={styles.breakdownTitle}>
              {t('result.acneTypeBreakdown')}
            </Text>
            {result.average.map((item: ClassificationResult) => (
              <View key={item.type} style={styles.breakdownRow}>
                <View style={styles.breakdownLeft}>
                  <View
                    style={[
                      styles.colorDot,
                      {
                        backgroundColor:
                          acneTypeColors[item.type] || colors.textHint,
                      },
                    ]}
                  />
                  <Text style={styles.breakdownLabel}>
                    {t(`acneTypes.${item.type}`, { defaultValue: item.label })}
                  </Text>
                </View>
                <View style={styles.breakdownRight}>
                  <View style={styles.barContainer}>
                    <View
                      style={[
                        styles.bar,
                        {
                          width: `${Math.min(item.percent, 100)}%`,
                          backgroundColor:
                            acneTypeColors[item.type] || colors.primary,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.breakdownPercent}>
                    {item.percent.toFixed(1)}%
                  </Text>
                </View>
              </View>
            ))}
          </Card>
        )}

        {/* Ask AI Button */}
        {hasAcne && (
          <AppButton
            title={t('result.askAI')}
            onPress={handleAskAI}
            style={styles.askAIButton}
            fullWidth
          />
        )}

        {/* Disclaimer */}
        <DisclaimerBanner />
      </ScrollView>
    </View>
  );
};

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: Spacing.lg,
      paddingVertical: Spacing.md,
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      ...Shadow.sm,
    },
    headerTitle: {
      ...Typography.subtitle,
      color: colors.textPrimary,
    },
    headerSpacer: {
      width: 40,
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: Spacing.lg,
      paddingBottom: Spacing.xxxl,
    },
    imageContainer: {
      borderRadius: BorderRadius.xl,
      overflow: 'hidden',
      backgroundColor: colors.surface,
      marginBottom: Spacing.lg,
    },
    image: {
      width: '100%',
      height: '100%',
    },
    boundingBox: {
      position: 'absolute',
      borderWidth: 2,
      borderRadius: 4,
    },
    overlayToggle: {
      position: 'absolute',
      top: Spacing.md,
      right: Spacing.md,
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: 'rgba(0,0,0,0.6)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    inspectToggle: {
      position: 'absolute',
      top: Spacing.md,
      left: Spacing.md,
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: 'rgba(0,0,0,0.6)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    loupe: {
      position: 'absolute',
      borderWidth: 2.5,
      backgroundColor: 'rgba(255,255,255,0.08)',
    },
    inspectTooltip: {
      position: 'absolute',
      borderRadius: 8,
      paddingHorizontal: Spacing.sm,
      paddingVertical: Spacing.xs,
      minWidth: 120,
      ...Shadow.md,
    },
    inspectTooltipText: {
      ...Typography.small,
      fontWeight: '600',
    },
    detectionBadge: {
      position: 'absolute',
      bottom: Spacing.md,
      right: Spacing.md,
      backgroundColor: 'rgba(0,0,0,0.7)',
      borderRadius: BorderRadius.full,
      paddingHorizontal: Spacing.md,
      paddingVertical: Spacing.xs,
    },
    detectionBadgeText: {
      ...Typography.captionMedium,
      color: colors.white,
    },
    conclusionCard: {
      marginBottom: Spacing.lg,
    },
    conclusionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: Spacing.sm,
    },
    conclusionTitle: {
      ...Typography.subtitle,
      color: colors.textPrimary,
    },
    conclusionText: {
      ...Typography.body,
      color: colors.textSecondary,
      lineHeight: 22,
    },
    breakdownCard: {
      marginBottom: Spacing.lg,
    },
    aiOverviewCard: {
      marginBottom: Spacing.lg,
    },
    aiOverviewTitle: {
      ...Typography.subtitle,
      color: colors.textPrimary,
      marginBottom: Spacing.sm,
    },
    aiOverviewLoadingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.sm,
    },
    aiOverviewLoadingText: {
      ...Typography.small,
    },
    breakdownTitle: {
      ...Typography.subtitle,
      color: colors.textPrimary,
      marginBottom: Spacing.lg,
    },
    breakdownRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: Spacing.md,
    },
    breakdownLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
    },
    colorDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      marginRight: Spacing.sm,
    },
    breakdownLabel: {
      ...Typography.bodyMedium,
      color: colors.textPrimary,
    },
    breakdownRight: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      justifyContent: 'flex-end',
    },
    barContainer: {
      height: 6,
      flex: 1,
      backgroundColor: colors.divider,
      borderRadius: 3,
      marginRight: Spacing.sm,
      overflow: 'hidden',
    },
    bar: {
      height: '100%',
      borderRadius: 3,
    },
    breakdownPercent: {
      ...Typography.captionMedium,
      color: colors.textSecondary,
      width: 50,
      textAlign: 'right',
    },
    askAIButton: {
      marginBottom: Spacing.lg,
    },
    errorText: {
      ...Typography.body,
      color: colors.error,
      textAlign: 'center',
      marginTop: 100,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: Spacing.xl,
    },
    modalContent: {
      width: '100%',
      maxWidth: 340,
      maxHeight: '85%',
      borderRadius: BorderRadius.xl,
      padding: Spacing.lg,
      ...Shadow.lg,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: Spacing.lg,
    },
    modalTitle: {
      ...Typography.subtitle,
    },
    modalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: Spacing.sm,
    },
    modalLabel: {
      ...Typography.bodyMedium,
      flex: 1,
    },
    modalPercent: {
      ...Typography.bodyMedium,
      width: 55,
      textAlign: 'right',
    },
    modalConfidence: {
      ...Typography.small,
      marginTop: Spacing.md,
      textAlign: 'center',
    },
    aiEvalSection: {
      marginTop: Spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.divider,
      paddingTop: Spacing.md,
    },
    aiEvalTitle: {
      ...Typography.captionMedium,
      fontWeight: '700',
      marginBottom: Spacing.sm,
    },
    aiEvalLoadingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.sm,
    },
    aiEvalLoadingText: {
      ...Typography.small,
    },
    aiEvalScroll: {
      maxHeight: 240,
      paddingRight: 4,
    },
    aiContentWrap: {
      width: '100%',
      minWidth: 0,
    },
    aiEvalHeading: {
      ...Typography.captionMedium,
      fontWeight: '700',
      lineHeight: 18,
      marginBottom: 4,
      flexShrink: 1,
    },
    aiEvalBulletRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginBottom: 4,
      width: '100%',
      minWidth: 0,
    },
    aiEvalBullet: {
      ...Typography.small,
      fontWeight: '700',
      minWidth: 18,
      lineHeight: 18,
      color: undefined,
    },
    aiEvalBlockquote: {
      borderLeftWidth: 3,
      borderRadius: 4,
      paddingHorizontal: Spacing.sm,
      paddingVertical: 3,
      marginVertical: 3,
    },
    aiEvalBlockquoteText: {
      ...Typography.small,
      fontStyle: 'italic',
      lineHeight: 18,
      flexShrink: 1,
    },
    aiEvalText: {
      ...Typography.small,
      lineHeight: 18,
      marginBottom: 4,
      flexShrink: 1,
      minWidth: 0,
    },
    aiEvalSpacer: {
      height: 4,
    },
    aiEvalUnavailable: {
      ...Typography.small,
      marginTop: Spacing.md,
      textAlign: 'center',
    },
  });

export default ResultScreen;
