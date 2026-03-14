import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
    Alert,
    Linking,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import LottieView from 'lottie-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { ClipboardList, Lock, ShieldCheck } from 'lucide-react-native';
import { AppButton, ScanHistoryList } from '@/components';
import { useHomeInsights } from '@/hooks/useHomeInsights';
import { ScreenName } from '@/navigation/ScreenName';
import { scanStorage } from '@/services/storage';
import { deleteHistoryItem, setHistory } from '@/store/slices/scanSlice';
import { AppDispatch, RootState } from '@/store/store';
import { ColorPalette } from '@/theme/colors';
import { BorderRadius, Spacing } from '@/theme/spacing';
import { useThemeColors } from '@/theme/ThemeProvider';
import { Typography } from '@/theme/typography';
import { ScanHistoryItem } from '@/types';

const getTimeGreeting = (t: any): string => {
    const hour = new Date().getHours();
    if (hour < 12) return t('home.greetMorning');
    if (hour < 14) return t('home.greetNoon');
    if (hour < 18) return t('home.greetAfternoon');
    return t('home.greetEvening');
};

const HomeScreen = () => {
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<StackNavigationProp<any>>();
    const { t } = useTranslation();
    const dispatch = useDispatch<AppDispatch>();
    const history = useSelector((state: RootState) => state.scan.history);
    const language = useSelector((state: RootState) => state.settings.language);
    const responseQuality = useSelector(
        (state: RootState) => state.settings.responseQuality,
    );
    const chatModel = useSelector((state: RootState) => state.settings.chatModel);
    const reasoningEnabled = useSelector(
        (state: RootState) => state.settings.reasoningEnabled,
    );
    const isModelLoaded = useSelector(
        (state: RootState) => state.chat.isModelLoaded,
    );
    const [refreshing, setRefreshing] = useState(false);
    const [focusRefreshKey, setFocusRefreshKey] = useState(0);
    const lottieRef = useRef<LottieView>(null);
    const colors = useThemeColors();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const greeting = useMemo(() => getTimeGreeting(t), [t]);
    const {
        hasSummaryBody,
        isShowingHistorySummaryThinking,
        recentHistory,
        subtitle,
        summaryInlineText,
    } = useHomeInsights({
        chatModel,
        focusRefreshKey,
        history,
        isModelLoaded,
        language,
        reasoningEnabled,
        responseQuality,
        t,
    });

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

    const renderSummaryMarkdown = useCallback(
        (text: string, textColor: string, isThinking = false) => {
            const cleaned = text.replace(/\n{3,}/g, '\n\n');
            const lines = cleaned.split('\n');
            const elements: React.ReactNode[] = [];
            const thinkingTextStyle = isThinking && styles.summaryThinkingText;
            const thinkingHeadingStyle = isThinking && styles.summaryThinkingHeading;

            lines.forEach((line, index) => {
                const trimmed = line.trimStart();

                if (trimmed === '') {
                    elements.push(
                        <View key={`gap-${index}`} style={styles.summarySpacer} />,
                    );
                    return;
                }

                if (/^#{1,3}\s/.test(trimmed)) {
                    const heading = trimmed.replace(/^#+\s/, '');
                    elements.push(
                        <Text
                            key={`heading-${index}`}
                            style={[
                                styles.summaryHeading,
                                thinkingHeadingStyle,
                                { color: textColor },
                            ]}>
                            {renderInlineMarkdown(heading, textColor)}
                        </Text>,
                    );
                    return;
                }

                if (/^>\s?/.test(trimmed)) {
                    const content = trimmed.replace(/^>\s?/, '');
                    elements.push(
                        <View
                            key={`blockquote-${index}`}
                            style={[
                                styles.summaryBlockquote,
                                {
                                    borderLeftColor: colors.primary,
                                    backgroundColor: colors.primaryLight,
                                },
                            ]}>
                            <Text
                                style={[
                                    styles.summaryText,
                                    thinkingTextStyle,
                                    { color: textColor },
                                ]}>
                                {renderInlineMarkdown(content, textColor)}
                            </Text>
                        </View>,
                    );
                    return;
                }

                if (/^[-•*]\s/.test(trimmed)) {
                    const content = trimmed.replace(/^[-•*]\s/, '');
                    elements.push(
                        <View key={`bullet-${index}`} style={styles.summaryBulletRow}>
                            <Text
                                style={[styles.summaryBulletMarker, { color: colors.primary }]}>
                                {'\u2022'}
                            </Text>
                            <Text
                                style={[
                                    styles.summaryText,
                                    thinkingTextStyle,
                                    styles.summaryBulletText,
                                    { color: textColor },
                                ]}>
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
                        <View key={`number-${index}`} style={styles.summaryBulletRow}>
                            <Text
                                style={[styles.summaryBulletMarker, { color: colors.primary }]}>
                                {marker}
                            </Text>
                            <Text
                                style={[
                                    styles.summaryText,
                                    thinkingTextStyle,
                                    styles.summaryBulletText,
                                    { color: textColor },
                                ]}>
                                {renderInlineMarkdown(content, textColor)}
                            </Text>
                        </View>,
                    );
                    return;
                }

                elements.push(
                    <Text
                        key={`paragraph-${index}`}
                        style={[
                            styles.summaryText,
                            thinkingTextStyle,
                            { color: textColor },
                        ]}>
                        {renderInlineMarkdown(trimmed, textColor)}
                    </Text>,
                );
            });

            return elements;
        },
        [colors.primary, colors.primaryLight, renderInlineMarkdown, styles],
    );

    const loadHistory = useCallback(async () => {
        try {
            const items = await scanStorage.getHistory();
            dispatch(setHistory(items));
        } catch {
            dispatch(setHistory([]));
        }
    }, [dispatch]);

    useFocusEffect(
        useCallback(() => {
            lottieRef.current?.reset();
            lottieRef.current?.play();
            loadHistory();
            setFocusRefreshKey(key => key + 1);
        }, [loadHistory]),
    );

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await loadHistory();
        setRefreshing(false);
    }, [loadHistory]);

    const handleScan = () => {
        navigation.navigate(ScreenName.SCAN);
    };

    const handleHistoryItemPress = async (item: ScanHistoryItem) => {
        const result = await scanStorage.getResult(item.id);
        if (result) {
            navigation.navigate(ScreenName.RESULT, { result });
        }
    };

    const handleHistoryItemLongPress = (item: ScanHistoryItem) => {
        Alert.alert(t('common.confirm'), t('home.deleteConfirm'), [
            { text: t('common.cancel'), style: 'cancel' },
            {
                text: t('common.delete'),
                style: 'destructive',
                onPress: async () => {
                    await scanStorage.deleteResult(item.id);
                    dispatch(deleteHistoryItem(item.id));
                },
            },
        ]);
    };

    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
                }>
                <View style={styles.header}>
                    <View style={styles.headerTextContainer}>
                        <Text style={styles.appNameText}>{t('app.name')}</Text>
                        <Text style={styles.welcomeText}>{greeting}</Text>
                        <Text style={styles.subtitleText}>{subtitle}</Text>
                    </View>
                    <TouchableOpacity
                        style={styles.logoContainer}
                        onPress={() => {
                            Linking.openURL('market://details?id=com.fivecanh.acnoryx').catch(
                                () =>
                                    Linking.openURL(
                                        'https://play.google.com/store/apps/details?id=com.fivecanh.acnoryx',
                                    ),
                            );
                        }}
                        activeOpacity={0.7}>
                        <LottieView
                            ref={lottieRef}
                            source={require('@/assets/animations/logo.json')}
                            autoPlay
                            loop={false}
                            style={styles.logoImage}
                        />
                    </TouchableOpacity>
                </View>

                <View style={styles.scanSection}>
                    <AppButton
                        title={t('home.scanButton')}
                        onPress={handleScan}
                        size="lg"
                        style={styles.scanBtn}
                    />
                </View>

                <View style={styles.infoRow}>
                    <View style={styles.infoItem}>
                        <View style={styles.infoIcon}>
                            <Lock size={16} color={colors.primary} strokeWidth={1.8} />
                        </View>
                        <Text style={styles.infoLabel}>{t('home.offlineLabel')}</Text>
                    </View>
                    <View style={styles.infoDot} />
                    <View style={styles.infoItem}>
                        <View style={styles.infoIcon}>
                            <ShieldCheck size={16} color={colors.primary} strokeWidth={1.8} />
                        </View>
                        <Text style={styles.infoLabel}>{t('home.privacyLabel')}</Text>
                    </View>
                    <View style={styles.infoDot} />
                    <View style={styles.infoItem}>
                        <View style={styles.infoIcon}>
                            <ClipboardList
                                size={16}
                                color={colors.primary}
                                strokeWidth={1.8}
                            />
                        </View>
                        <Text style={styles.infoLabel}>
                            {t('home.scans', { count: history.length })}
                        </Text>
                    </View>
                </View>

                {recentHistory.length > 0 && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>
                            {t('home.historySummaryTitle')}
                        </Text>
                        <View
                            style={[
                                styles.summaryCard,
                                { backgroundColor: colors.surface, borderColor: colors.border },
                            ]}>
                            {hasSummaryBody ? (
                                <View>
                                    {isShowingHistorySummaryThinking ? (
                                        <Text
                                            style={[
                                                styles.summaryThinkingBadge,
                                                { color: colors.textHint },
                                            ]}>
                                            {t('common.aiThinking')}
                                        </Text>
                                    ) : null}
                                    {renderSummaryMarkdown(
                                        summaryInlineText,
                                        isShowingHistorySummaryThinking
                                            ? colors.textHint
                                            : colors.textPrimary,
                                        isShowingHistorySummaryThinking,
                                    )}
                                </View>
                            ) : null}
                        </View>
                    </View>
                )}

                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>{t('home.historyTitle')}</Text>
                    <ScanHistoryList
                        items={history}
                        onItemPress={handleHistoryItemPress}
                        onItemLongPress={handleHistoryItemLongPress}
                    />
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
        scroll: {
            flex: 1,
        },
        scrollContent: {
            paddingHorizontal: Spacing.lg,
            paddingBottom: 120,
        },
        header: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            paddingTop: Spacing.lg,
            paddingBottom: Spacing.sm,
            gap: Spacing.md,
        },
        headerTextContainer: {
            flex: 1,
            minWidth: 0,
            maxWidth: '68%',
        },
        appNameText: {
            ...Typography.h1,
            color: colors.primary,
            marginBottom: 4,
        },
        welcomeText: {
            ...Typography.subtitle,
            color: colors.textPrimary,
        },
        subtitleText: {
            ...Typography.caption,
            color: colors.textSecondary,
            marginTop: 2,
            flexShrink: 1,
            minWidth: 0,
        },
        logoContainer: {
            width: 100,
            height: 100,
            borderRadius: 50,
            overflow: 'hidden',
        },
        logoImage: {
            width: 100,
            height: 100,
        },
        scanSection: {
            marginTop: Spacing.xl,
        },
        scanBtn: {
            borderRadius: BorderRadius.lg,
        },
        infoRow: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: Spacing.lg,
            paddingVertical: Spacing.md,
        },
        infoItem: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
        },
        infoIcon: {
            opacity: 0.8,
        },
        infoLabel: {
            ...Typography.small,
            color: colors.textSecondary,
        },
        infoDot: {
            width: 3,
            height: 3,
            borderRadius: 1.5,
            backgroundColor: colors.textHint,
            marginHorizontal: Spacing.md,
        },
        section: {
            marginTop: Spacing.xl,
        },
        sectionTitle: {
            ...Typography.subtitle,
            color: colors.textPrimary,
            marginBottom: Spacing.md,
        },
        summaryCard: {
            borderRadius: BorderRadius.lg,
            borderWidth: 1,
            padding: Spacing.md,
        },
        summaryText: {
            ...Typography.caption,
            lineHeight: 20,
            flexShrink: 1,
            minWidth: 0,
        },
        summarySpacer: {
            height: 6,
        },
        summaryHeading: {
            ...Typography.body,
            fontWeight: '700',
            marginBottom: 2,
        },
        summaryThinkingHeading: {
            fontStyle: 'italic',
            opacity: 0.88,
        },
        summaryBlockquote: {
            borderLeftWidth: 3,
            borderRadius: BorderRadius.md,
            paddingVertical: Spacing.sm,
            paddingHorizontal: Spacing.sm,
        },
        summaryBulletRow: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: Spacing.xs,
        },
        summaryBulletMarker: {
            ...Typography.caption,
            fontWeight: '700',
            minWidth: 16,
            lineHeight: 20,
        },
        summaryBulletText: {
            flex: 1,
        },
        summaryThinkingBadge: {
            ...Typography.small,
            fontStyle: 'italic',
            marginBottom: Spacing.xs,
        },
        summaryThinkingText: {
            fontStyle: 'italic',
            opacity: 0.88,
        },
    });

export default HomeScreen;
