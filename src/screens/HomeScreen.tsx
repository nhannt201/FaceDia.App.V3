import React, {
  useEffect,
  useCallback,
  useState,
  useMemo,
  useRef,
} from 'react';
import {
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
import { useNavigation } from '@react-navigation/native';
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

const getRandomSubtitle = (t: any): string => {
  const keys = [
    'home.subtitle',
    'home.subtitle2',
    'home.subtitle3',
    'home.subtitle4',
  ];
  const key = keys[Math.floor(Math.random() * keys.length)];
  return t(key);
};

const HomeScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<StackNavigationProp<any>>();
  const { t } = useTranslation();
  const dispatch = useDispatch<AppDispatch>();
  const history = useSelector((state: RootState) => state.scan.history);
  const language = useSelector((state: RootState) => state.settings.language);
  const isModelLoaded = useSelector((s: RootState) => s.chat.isModelLoaded);
  const [refreshing, setRefreshing] = useState(false);
  const [aiSubtitle, setAiSubtitle] = useState('');
  const [historySummary, setHistorySummary] = useState('');
  const lottieRef = useRef<LottieView>(null);
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const greeting = useMemo(() => getTimeGreeting(t), [t]);

  // Typewriter / stream reveal for AI-generated text
  const displayedAiSubtitle = useTypewriter(aiSubtitle, 20);
  const displayedHistorySummary = useTypewriter(historySummary, 15);

  const subtitle = displayedAiSubtitle || getRandomSubtitle(t);

  // Generate AI subtitle when model is loaded
  useEffect(() => {
    if (!isModelLoaded) return;
    let cancelled = false;
    const gen = generateHomeSubtitle(language);
    gen.promise
      .then(s => {
        if (!cancelled && s.length > 0) {
          setAiSubtitle(s);
        }
      })
      .catch(() => { });
    return () => {
      cancelled = true;
      gen.cancel();
    };
  }, [isModelLoaded, language]);

  // Generate history summary when model is loaded and history exists
  useEffect(() => {
    if (!isModelLoaded || history.length === 0) {
      setHistorySummary('');
      return;
    }
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const recent = history.filter(
      (item: ScanHistoryItem) => item.timestamp >= thirtyDaysAgo,
    );
    if (recent.length === 0) {
      setHistorySummary('');
      return;
    }
    const summaryInput = recent
      .map(
        (item: ScanHistoryItem, i: number) =>
          `${language === 'vi' ? 'Lần' : 'Scan'} ${i + 1}: ${t(
            `acneTypes.${item.topAcneType}`,
          )} ${item.topAcnePercent}%`,
      )
      .join('. ');
    const input = `${recent.length} ${language === 'vi' ? 'lần quét trong 30 ngày' : 'scans in 30 days'
      }. ${summaryInput}.`;

    let cancelled = false;
    const gen = generateHistorySummary(input, language);
    gen.promise
      .then(s => {
        if (!cancelled && s.length > 0) {
          setHistorySummary(s);
        }
      })
      .catch(() => { });
    return () => {
      cancelled = true;
      gen.cancel();
    };
  }, [isModelLoaded, history, language, t]);

  const loadHistory = useCallback(async () => {
    const items = await scanStorage.getHistory();
    dispatch(setHistory(items));
  }, [dispatch]);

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
        {historySummary.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              {t('home.historySummaryTitle')}
            </Text>
            <View
              style={[
                styles.summaryCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <Text style={[styles.summaryText, { color: colors.textPrimary }]}>
                {displayedHistorySummary}
              </Text>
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
      alignItems: 'center',
      paddingTop: Spacing.lg,
      paddingBottom: Spacing.sm,
    },
    headerTextContainer: {
      flex: 1,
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
      maxWidth: 240,
    },
    logoContainer: {
      width: 80,
      height: 80,
      borderRadius: 40,
      overflow: 'hidden',
    },
    logoImage: {
      width: 80,
      height: 80,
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
      ...Typography.body,
      lineHeight: 22,
    },
  });

export default HomeScreen;
