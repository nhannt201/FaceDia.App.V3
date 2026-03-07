import React, { useMemo, useState, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    Image,
    TouchableOpacity,
    Dimensions,
    Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useTranslation } from 'react-i18next';
import {
    ArrowLeft,
    Eye,
    EyeOff,
    AlertTriangle,
    CheckCircle,
    Stethoscope,
    X,
} from 'lucide-react-native';
import { useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, BorderRadius, Shadow } from '@/theme/spacing';
import { Card, AppButton } from '@/components';
import { ScreenName } from '@/navigation/ScreenName';
import { ScanResult, ClassificationResult, DetectionDetail } from '@/types';

const acneTypeColors: Record<string, string> = {
    blackhead: '#374151',
    whitehead: '#D1D5DB',
    papule: '#EF4444',
    pustule: '#F59E0B',
    nodule: '#92400E',
    cyst: '#7C3AED',
    darkSpot: '#6B7280',
    milia: '#60A5FA',
    scar: '#3B82F6',
};

const ResultScreen = () => {
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<StackNavigationProp<any>>();
    const route = useRoute();
    const { t } = useTranslation();
    const colors = useThemeColors();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const result = (route.params as any)?.result as ScanResult;

    const hasAcne = result?.average?.length > 0;
    const [showOverlay, setShowOverlay] = useState(true);
    const [selectedDetection, setSelectedDetection] =
        useState<DetectionDetail | null>(null);
    const [imageLayout, setImageLayout] = useState({ width: 0, height: 0 });

    const screenWidth = Dimensions.get('window').width - Spacing.lg * 2;
    const imageDisplayHeight = 360;

    const handleImageLayout = useCallback(() => {
        if (result?.imageUri) {
            Image.getSize(result.imageUri, (w, h) => {
                setImageLayout({ width: w, height: h });
            });
        }
    }, [result?.imageUri]);

    const conclusionText = useMemo(() => {
        if (!hasAcne) return t('result.noAcne');
        const types = result.average
            .slice(0, 3)
            .map(a => t(`acneTypes.${a.type}`, { defaultValue: a.label }))
            .join(t('result.and'));
        return `${t('result.possibleYouHave')}${types}.`;
    }, [hasAcne, result, t]);

    const handleGoBack = () => {
        navigation.goBack();
    };

    const handleAskAI = () => {
        const acneTypes = result.average.map(a => a.type);
        navigation.navigate(ScreenName.CHAT, { acneTypes });
    };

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
                    <View style={styles.imageContainer}>
                        <Image
                            source={{ uri: result.imageUri }}
                            style={styles.image}
                            resizeMode="cover"
                            onLoad={handleImageLayout}
                        />
                        {/* Bounding box overlay */}
                        {showOverlay &&
                            imageLayout.width > 0 &&
                            result.details.map((det, idx) => {
                                const scaleX = screenWidth / imageLayout.width;
                                const scaleY = imageDisplayHeight / imageLayout.height;
                                const scale = Math.min(scaleX, scaleY);
                                const offsetX = (screenWidth - imageLayout.width * scale) / 2;
                                const offsetY =
                                    (imageDisplayHeight - imageLayout.height * scale) / 2;

                                const topType = det.classifications[0]?.type || 'unknown';
                                const boxColor = acneTypeColors[topType] || '#00C9A7';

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
                                                borderColor: boxColor,
                                            },
                                        ]}
                                        onPress={() => setSelectedDetection(det)}
                                        activeOpacity={0.7}>
                                        <View
                                            style={[styles.boxLabel, { backgroundColor: boxColor }]}>
                                            <Text style={styles.boxLabelText}>
                                                {t(`acneTypes.${topType}`, { defaultValue: topType })}
                                            </Text>
                                        </View>
                                    </TouchableOpacity>
                                );
                            })}
                        {/* Toggle overlay button */}
                        {hasAcne && (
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
                    <TouchableOpacity
                        style={styles.modalOverlay}
                        activeOpacity={1}
                        onPress={() => setSelectedDetection(null)}>
                        <View
                            style={[styles.modalContent, { backgroundColor: colors.surface }]}>
                            <View style={styles.modalHeader}>
                                <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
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
                            <Text style={[styles.modalConfidence, { color: colors.textHint }]}>
                                {t('result.confidence', {
                                    value: (
                                        (selectedDetection?.box.confidence || 0) * 100
                                    ).toFixed(0),
                                })}
                            </Text>
                        </View>
                    </TouchableOpacity>
                </Modal>

                {/* Conclusion Card */}
                <Card style={styles.conclusionCard}>
                    <View style={styles.conclusionHeader}>
                        {hasAcne ? (
                            <AlertTriangle
                                size={20}
                                color="#F59E0B"
                                strokeWidth={2}
                                style={{ marginRight: Spacing.sm }}
                            />
                        ) : (
                            <CheckCircle
                                size={20}
                                color={colors.primary}
                                strokeWidth={2}
                                style={{ marginRight: Spacing.sm }}
                            />
                        )}
                        <Text style={styles.conclusionTitle}>{t('result.conclusion')}</Text>
                    </View>
                    <Text style={styles.conclusionText}>{conclusionText}</Text>
                </Card>

                {/* Acne Type Breakdown */}
                {hasAcne && (
                    <Card style={styles.breakdownCard}>
                        <Text style={styles.breakdownTitle}>{t('result.details')}</Text>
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
                <View style={styles.disclaimerContainer}>
                    <View style={styles.disclaimerRow}>
                        <Stethoscope
                            size={16}
                            color={colors.disclaimerText}
                            strokeWidth={1.8}
                            style={styles.disclaimerIcon}
                        />
                        <Text style={styles.disclaimerTextFlex}>
                            {t('disclaimer.text')}
                        </Text>
                    </View>
                </View>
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
            height: 360,
            borderRadius: BorderRadius.xl,
            overflow: 'hidden',
            backgroundColor: colors.black,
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
        boxLabel: {
            position: 'absolute',
            top: -18,
            left: -2,
            paddingHorizontal: 4,
            paddingVertical: 1,
            borderRadius: 3,
        },
        boxLabelText: {
            ...Typography.small,
            fontSize: 9,
            color: '#FFFFFF',
            fontWeight: '600',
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
        disclaimerContainer: {
            backgroundColor: colors.disclaimerBg,
            borderRadius: BorderRadius.md,
            padding: Spacing.lg,
            marginTop: Spacing.sm,
        },
        disclaimerRow: {
            flexDirection: 'row',
            alignItems: 'flex-start',
        },
        disclaimerIcon: {
            marginRight: Spacing.sm,
            marginTop: 1,
        },
        disclaimerTextFlex: {
            ...Typography.caption,
            color: colors.disclaimerText,
            lineHeight: 18,
            flex: 1,
        },
        askAIButton: {
            marginBottom: Spacing.lg,
        },
        disclaimerText: {
            ...Typography.caption,
            color: colors.disclaimerText,
            lineHeight: 18,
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
            maxWidth: 320,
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
    });

export default ResultScreen;
