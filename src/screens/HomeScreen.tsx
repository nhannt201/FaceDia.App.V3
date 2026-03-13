import React, {
  useEffect,
  useCallback,
  useState,
  useMemo,
  useRef,
} from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  RefreshControl,
  TouchableOpacity,
  Linking,
} from 'react-native';
import LottieView from 'lottie-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import { useDispatch, useSelector } from 'react-redux';
import { Lock, ShieldCheck, ClipboardList } from 'lucide-react-native';
import { useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, BorderRadius } from '@/theme/spacing';
import { ScreenName } from '@/navigation/ScreenName';
import { DisclaimerBanner, ScanHistoryList, AppButton } from '@/components';
import {
  RootState,
  AppDispatch,
  loadPersistedSettings,
  store,
} from '@/store/store';
import { setHistory, deleteHistoryItem } from '@/store/slices/scanSlice';
import { setLanguage } from '@/store/slices/settingsSlice';
import { setModelAvailable, setModelLoaded } from '@/store/slices/chatSlice';
import { scanStorage, settingsStorage } from '@/services/storage';
import { initModels } from '@/services/mlService';
import {
  isModelAvailable as checkModelAvailable,
  initChat,
  generateHomeSubtitle,
  generateHistorySummary,
} from '@/services/chatService';
import { ScanHistoryItem } from '@/types';
import { useTypewriter } from '@/utils/useTypewriter';

const getTimeGreeting = (t: any): string => {
  const hour = new Date().getHours();
  if (hour < 12) return t('home.greetMorning');
  if (hour < 14) return t('home.greetNoon');
  if (hour < 18) return t('home.greetAfternoon');
  return t('home.greetEvening');
};

const getRandomSubtitle = (t: any, seed = 0): string => {
  const keys = [
    'home.subtitle',
    'home.subtitle2',
    'home.subtitle3',
    'home.subtitle4',
  ];
  const key = keys[Math.abs(seed) % keys.length];
  return t(key);
};

const hasMeaningfulAiText = (text: string): boolean =>
  text.replace(/\s+/g, ' ').trim().length >= 8;

const buildHistorySummarySource = (
  history: ScanHistoryItem[],
  language: string,
  t: any,
) => {
  const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const recent = history.filter(
    (item: ScanHistoryItem) => item.timestamp >= thirtyDaysAgo,
  );

  if (recent.length === 0) {
    return { recent, input: '', signature: 'empty' };
  }

  const summaryInput = recent
    .map(
      (item: ScanHistoryItem, i: number) =>
        `${language === 'vi' ? 'Lần' : 'Scan'} ${i + 1}: ${t(
          `acneTypes.${item.topAcneType}`,
        )} ${item.topAcnePercent}%`,
    )
    .join('. ');

  return {
    recent,
    input: `${recent.length} ${
      language === 'vi' ? 'lần quét trong 30 ngày' : 'scans in 30 days'
    }. ${summaryInput}.`,
    signature: JSON.stringify(
      recent.map(item => [
        item.id,
        item.timestamp,
        item.topAcneType,
        item.topAcnePercent,
      ]),
    ),
  };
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
  const isModelLoaded = useSelector((s: RootState) => s.chat.isModelLoaded);
  const [refreshing, setRefreshing] = useState(false);
  const [aiSubtitle, setAiSubtitle] = useState('');
  const [historySummary, setHistorySummary] = useState('');
  const [historySummaryThinking, setHistorySummaryThinking] = useState('');
  const [historySummaryLoading, setHistorySummaryLoading] = useState(false);
  const [focusRefreshKey, setFocusRefreshKey] = useState(0);
  const lottieRef = useRef<LottieView>(null);
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const greeting = useMemo(() => getTimeGreeting(t), [t]);

  // Typewriter / stream reveal for AI-generated text
  const displayedAiSubtitle = useTypewriter(aiSubtitle, 20);
  const displayedHistorySummary = useTypewriter(historySummary, 15);
  const summaryInlineText = historySummaryThinking || displayedHistorySummary;
  const hasSummaryBody = Boolean(historySummaryThinking || historySummary);
  const isCompactHistorySummaryCard = historySummaryLoading && !hasSummaryBody;
  const historySummarySource = buildHistorySummarySource(history, language, t);
  const recentHistory = historySummarySource.recent;
  const historySummaryInput = historySummarySource.input;
  const historySummarySignature = historySummarySource.signature;

  const subtitle = displayedAiSubtitle || getRandomSubtitle(t, focusRefreshKey);

  // Generate AI subtitle when model is loaded
  useEffect(() => {
    if (!isModelLoaded) return;
    let cancelled = false;
    const run = async () => {
      for (let attempt = 0; attempt < 2 && !cancelled; attempt++) {
        setAiSubtitle('');
        const gen = generateHomeSubtitle(language, {
          responseQuality,
          reasoning: reasoningEnabled,
        });
        const text = await gen.promise.catch(() => '');
        if (cancelled) return;
        if (hasMeaningfulAiText(text)) {
          setAiSubtitle(text);
          return;
        }
      }
    };
    run().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isModelLoaded, language, reasoningEnabled, responseQuality, focusRefreshKey]);

  // Generate history summary when model is loaded and history exists
  useEffect(() => {
    if (!isModelLoaded || history.length === 0) {
      setHistorySummary('');
      setHistorySummaryThinking('');
      setHistorySummaryLoading(false);
      return;
    }
    if (recentHistory.length === 0) {
      setHistorySummary('');
      setHistorySummaryThinking('');
      setHistorySummaryLoading(false);
      return;
    }

    let cancelled = false;
    const run = async () => {
      setHistorySummaryLoading(true);
      for (let attempt = 0; attempt < 2 && !cancelled; attempt++) {
        setHistorySummaryThinking('');
        const gen = generateHistorySummary(historySummaryInput, language, {
          responseQuality,
          reasoning: reasoningEnabled,
          onThinking: (thinking: string) => {
            if (!cancelled) setHistorySummaryThinking(thinking);
          },
        });
        const text = await gen.promise.catch(() => '');
        if (cancelled) return;
        if (hasMeaningfulAiText(text)) {
          setHistorySummaryThinking('');
          setHistorySummary(text);
          setHistorySummaryLoading(false);
          return;
        }
      }
      if (!cancelled) {
        setHistorySummaryThinking('');
        setHistorySummaryLoading(false);
      }
    };
    run().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [
    isModelLoaded,
    history.length,
    historySummaryInput,
    historySummarySignature,
    language,
    responseQuality,
    reasoningEnabled,
  ]);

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

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  // Initialize persisted settings and ML models
  useEffect(() => {
    const init = async () => {
      // Restore persisted settings first
      await loadPersistedSettings();
      const storeLang = (store.getState() as RootState).settings.language;
      const i18nLang = i18n.language === 'vi' ? 'vi' : 'en';
      if (storeLang !== i18nLang) {
        // If user explicitly chose a language (persisted), apply it to i18n.
        // Otherwise sync store to match system-detected language.
        const persisted = await settingsStorage.load();
        if (persisted?.language) {
          i18n.changeLanguage(storeLang);
        } else {
          dispatch(setLanguage(i18nLang as 'en' | 'vi'));
        }
      }

      await initModels();

      // Check if currently selected chat model is available
      // (Download is handled centrally by App.tsx auto-download)
      const model = (store.getState() as RootState).settings.chatModel;
      const available = await checkModelAvailable(model);
      dispatch(setModelAvailable(available));
      if (available) {
        const loaded = await initChat(model);
        dispatch(setModelLoaded(loaded));
      }
    };
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        {/* Header */}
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

        {/* Scan Button */}
        <View style={styles.scanSection}>
          <AppButton
            title={t('home.scanButton')}
            onPress={handleScan}
            size="lg"
            style={styles.scanBtn}
          />
        </View>

        {/* Quick Info Row */}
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

        {/* Disclaimer */}
        <View style={styles.section}>
          <DisclaimerBanner />
        </View>

        {/* AI History Summary */}
        {(historySummary.length > 0 || historySummaryLoading) && (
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
                    isCompactHistorySummaryCard && styles.summaryStatusRowCompact,
                  ]}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={[styles.summaryStatusText, { color: colors.textHint }]}>
                    {t('home.historySummaryRefreshing')}
                  </Text>
                </View>
              ) : null}
              {hasSummaryBody ? (
                <Text
                  style={[
                    historySummaryThinking
                      ? styles.summaryThinkingText
                      : styles.summaryText,
                    {
                      color: historySummaryThinking
                        ? colors.textSecondary
                        : colors.textPrimary,
                    },
                  ]}>
                  {summaryInlineText}
                </Text>
              ) : null}
            </View>
          </View>
        )}

        {/* History */}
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
    summaryThinkingText: {
      ...Typography.small,
      lineHeight: 18,
      fontStyle: 'italic',
      flexShrink: 1,
      minWidth: 0,
    },
  });

export default HomeScreen;
