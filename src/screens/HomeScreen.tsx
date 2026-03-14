import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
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
        historySummaryLoading,
        isCompactHistorySummaryCard,
        isShowingHistorySummaryThinking,
        recentHistory,
        subtitle,
        summaryInlineText,
    } = useHomeInsights({
        focusRefreshKey,
        history,
        isModelLoaded,
        language,
        reasoningEnabled,
        responseQuality,
        t,
    });

    const loadHistory = useCallback(async () => {
        const items = await scanStorage.getHistory();
        dispatch(setHistory(items));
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

                {(recentHistory.length > 0 || historySummaryLoading) && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>
                            {t('home.historySummaryTitle')}
                        </Text>
                        <View
                            style={[
                                styles.summaryCard,
                                isCompactHistorySummaryCard && styles.summaryCardCompact,
                                { backgroundColor: colors.surface, borderColor: colors.border },
                            ]}>
                            {historySummaryLoading ? (
                                <View
                                    style={[
                                        styles.summaryStatusRow,
                                        isCompactHistorySummaryCard &&
                                        styles.summaryStatusRowCompact,
                                    ]}>
                                    <ActivityIndicator size="small" color={colors.primary} />
                                    <Text
                                        style={[
                                            styles.summaryStatusText,
                                            { color: colors.textHint },
                                        ]}>
                                        {t('home.historySummaryRefreshing')}
                                    </Text>
                                </View>
                            ) : null}
                            {hasSummaryBody ? (
                                <Text
                                    style={[
                                        styles.summaryText,
                                        {
                                            color: isShowingHistorySummaryThinking
                                                ? colors.textHint
                                                : colors.textPrimary,
                                        },
                                    ]}>
                                    {summaryInlineText}
                                </Text>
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
        summaryCardCompact: {
            paddingVertical: Spacing.sm,
        },
        summaryStatusRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: Spacing.sm,
            marginBottom: Spacing.sm,
        },
        summaryStatusRowCompact: {
            marginBottom: 0,
        },
        summaryStatusText: {
            ...Typography.small,
        },
        summaryText: {
            ...Typography.caption,
            lineHeight: 20,
            flexShrink: 1,
            minWidth: 0,
        },
    });

export default HomeScreen;
