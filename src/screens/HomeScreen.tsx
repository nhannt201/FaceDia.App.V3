import React, { useEffect, useCallback, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { ScanFace, Lock, ShieldCheck, Camera } from 'lucide-react-native';
import { useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, BorderRadius, Shadow } from '@/theme/spacing';
import { ScreenName } from '@/navigation/ScreenName';
import { DisclaimerBanner, ScanHistoryList, AppButton } from '@/components';
import { RootState, AppDispatch } from '@/store/store';
import { setHistory, deleteHistoryItem } from '@/store/slices/scanSlice';
import { scanStorage } from '@/services/storage';
import { ScanHistoryItem } from '@/types';

const HomeScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<StackNavigationProp<any>>();
  const { t } = useTranslation();
  const dispatch = useDispatch<AppDispatch>();
  const history = useSelector((state: RootState) => state.scan.history);
  const [refreshing, setRefreshing] = useState(false);
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const loadHistory = useCallback(async () => {
    const items = await scanStorage.getHistory();
    dispatch(setHistory(items));
  }, [dispatch]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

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
            <Text style={styles.welcomeText}>{t('home.welcome')}</Text>
            <Text style={styles.subtitleText}>{t('home.subtitle')}</Text>
          </View>
          <View style={styles.logoContainer}>
            <ScanFace size={24} color={colors.primary} strokeWidth={1.8} />
          </View>
        </View>

        {/* Scan CTA Card */}
        <TouchableOpacity
          style={styles.scanCard}
          onPress={handleScan}
          activeOpacity={0.85}>
          <View style={styles.scanCardContent}>
            <View style={styles.scanCardLeft}>
              <Text style={styles.scanCardTitle}>{t('app.name')}</Text>
              <Text style={styles.scanCardSubtitle}>{t('app.tagline')}</Text>
              <View style={styles.scanButtonContainer}>
                <AppButton
                  title={t('home.scanButton')}
                  onPress={handleScan}
                  size="md"
                  style={styles.scanBtn}
                  textStyle={styles.scanBtnText}
                />
              </View>
            </View>
            <Camera size={56} color="rgba(255,255,255,0.9)" strokeWidth={1.2} />
          </View>
        </TouchableOpacity>

        {/* Disclaimer */}
        <View style={styles.section}>
          <DisclaimerBanner />
        </View>

        {/* Quick Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{history.length}</Text>
            <Text style={styles.statLabel}>
              {t('home.scans', { count: history.length })}
            </Text>
          </View>
          <View style={styles.statCard}>
            <Lock size={24} color={colors.primary} strokeWidth={1.8} />
            <Text style={styles.statLabel}>{t('home.offlineLabel')}</Text>
          </View>
          <View style={styles.statCard}>
            <ShieldCheck size={24} color={colors.primary} strokeWidth={1.8} />
            <Text style={styles.statLabel}>{t('home.privacyLabel')}</Text>
          </View>
        </View>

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
      paddingBottom: Spacing.md,
    },
    headerTextContainer: {
      flex: 1,
    },
    welcomeText: {
      ...Typography.h2,
      color: colors.textPrimary,
    },
    subtitleText: {
      ...Typography.body,
      color: colors.textSecondary,
      marginTop: 4,
      maxWidth: 260,
    },
    logoContainer: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    scanCard: {
      backgroundColor: colors.primary,
      borderRadius: BorderRadius.xl,
      padding: Spacing.xl,
      marginTop: Spacing.md,
      ...Shadow.lg,
    },
    scanCardContent: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    scanCardLeft: {
      flex: 1,
    },
    scanCardTitle: {
      ...Typography.h3,
      color: colors.textInverse,
    },
    scanCardSubtitle: {
      ...Typography.caption,
      color: 'rgba(255,255,255,0.8)',
      marginTop: 4,
      marginBottom: Spacing.lg,
    },
    scanButtonContainer: {
      alignSelf: 'flex-start',
    },
    scanBtn: {
      backgroundColor: colors.white,
    },
    scanBtnText: {
      color: colors.primary,
    },
    section: {
      marginTop: Spacing.xl,
    },
    sectionTitle: {
      ...Typography.subtitle,
      color: colors.textPrimary,
      marginBottom: Spacing.md,
    },
    statsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: Spacing.xl,
      gap: Spacing.sm,
    },
    statCard: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.md,
      padding: Spacing.md,
      alignItems: 'center',
      ...Shadow.sm,
    },
    statNumber: {
      ...Typography.h3,
      color: colors.primary,
    },
    statLabel: {
      ...Typography.small,
      color: colors.textSecondary,
      marginTop: 4,
      textAlign: 'center',
    },
  });

export default HomeScreen;
