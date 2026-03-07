import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  PermissionsAndroid,
  Platform,
  Linking,
  Image,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { Camera, Image as ImageIcon, Lock, HardDrive } from 'lucide-react-native';
import { useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing } from '@/theme/spacing';
import { SettingsRow, Card } from '@/components';
import { AppDispatch, RootState } from '@/store/store';
import {
  setLanguage,
  setThemeMode,
  setSensitivity,
  setChatModel,
} from '@/store/slices/settingsSlice';
import { clearHistory } from '@/store/slices/scanSlice';
import { scanStorage } from '@/services/storage';
import { MODEL_CONFIGS } from '@/services/chatService';
import i18n from '@/i18n';
import { ThemeMode, ChatModelSize } from '@/types';
const appVersion: string = require('../../package.json').version;

type PermStatus = 'granted' | 'denied' | 'not_asked';

const SettingsScreen = () => {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const dispatch = useDispatch<AppDispatch>();
  const [showAbout, setShowAbout] = useState(false);
  const [cameraStatus, setCameraStatus] = useState<PermStatus>('not_asked');
  const [galleryStatus, setGalleryStatus] = useState<PermStatus>('not_asked');
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const currentLanguage = i18n.language === 'vi' ? 'vi' : 'en';
  const themeMode = useSelector((state: RootState) => state.settings.themeMode);
  const sensitivity = useSelector(
    (state: RootState) => state.settings.sensitivity,
  );
  const chatModel = useSelector((state: RootState) => state.settings.chatModel);

  const modelSizes: ChatModelSize[] = [
    'small',
    'medium',
    'large',
    'xlarge',
    'xxlarge',
    'xxxlarge',
  ];

  const themeModes: ThemeMode[] = ['system', 'light', 'dark'];
  const themeModeLabels: Record<ThemeMode, string> = {
    system: t('settings.themeSystem'),
    light: t('settings.themeLight'),
    dark: t('settings.themeDark'),
  };

  const handleThemeToggle = () => {
    const currentIndex = themeModes.indexOf(themeMode);
    const nextMode = themeModes[(currentIndex + 1) % themeModes.length];
    dispatch(setThemeMode(nextMode));
  };

  const checkPermissions = useCallback(async () => {
    if (Platform.OS !== 'android') return;

    const cam = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.CAMERA,
    );
    setCameraStatus(cam ? 'granted' : 'denied');

    // READ_MEDIA_IMAGES for API 33+, READ_EXTERNAL_STORAGE for older
    const galleryPerm =
      Platform.Version >= 33
        ? PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES
        : PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE;
    const gal = await PermissionsAndroid.check(galleryPerm);
    setGalleryStatus(gal ? 'granted' : 'denied');
  }, []);

  useEffect(() => {
    checkPermissions();
  }, [checkPermissions]);

  const permStatusLabel = (status: PermStatus): string => {
    switch (status) {
      case 'granted':
        return t('settings.permGranted');
      case 'denied':
        return t('settings.permDenied');
      default:
        return t('settings.permNotAsked');
    }
  };

  const handleOpenSettings = () => {
    Linking.openSettings();
  };

  const handleRequestCamera = async () => {
    if (Platform.OS !== 'android') return;
    if (cameraStatus === 'granted') return;
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.CAMERA,
    );
    setCameraStatus(result === 'granted' ? 'granted' : 'denied');
    if (result === 'never_ask_again') {
      Alert.alert(t('settings.permissions'), t('settings.permCamera'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('settings.openSettings'), onPress: handleOpenSettings },
      ]);
    }
  };

  const handleRequestGallery = async () => {
    if (Platform.OS !== 'android') return;
    if (galleryStatus === 'granted') return;
    const galleryPerm =
      Platform.Version >= 33
        ? PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES
        : PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE;
    const result = await PermissionsAndroid.request(galleryPerm);
    setGalleryStatus(result === 'granted' ? 'granted' : 'denied');
    if (result === 'never_ask_again') {
      Alert.alert(t('settings.permissions'), t('settings.permGallery'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('settings.openSettings'), onPress: handleOpenSettings },
      ]);
    }
  };

  const handleLanguageToggle = () => {
    const newLang = currentLanguage === 'en' ? 'vi' : 'en';
    i18n.changeLanguage(newLang);
    dispatch(setLanguage(newLang));
  };

  const handleClearData = () => {
    Alert.alert(t('common.confirm'), t('settings.clearDataConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.confirm'),
        style: 'destructive',
        onPress: async () => {
          await scanStorage.clearAll();
          dispatch(clearHistory());
          Alert.alert('', t('settings.dataCleared'));
        },
      },
    ]);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Header */}
        <Text style={styles.title}>{t('settings.title')}</Text>

        {/* General Settings */}
        <Card style={styles.card}>
          <SettingsRow
            label={t('settings.language')}
            value={
              currentLanguage === 'vi'
                ? t('settings.vietnamese')
                : t('settings.english')
            }
            onPress={handleLanguageToggle}
          />
          <SettingsRow
            label={t('settings.theme')}
            value={themeModeLabels[themeMode]}
            onPress={handleThemeToggle}
          />
          <View style={styles.sensitivityRow}>
            <View style={styles.sensitivityHeader}>
              <Text style={styles.sensitivityLabel}>
                {t('settings.sensitivity')}
              </Text>
              <Text style={styles.sensitivityValue}>
                {Math.round(sensitivity * 100)}%
              </Text>
            </View>
            <View style={styles.sensitivityButtons}>
              {[0.01, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5].map(val => (
                <TouchableOpacity
                  key={val}
                  onPress={() => dispatch(setSensitivity(val))}
                  style={[
                    styles.sensitivityBtn,
                    sensitivity === val && {
                      backgroundColor: colors.primaryLight,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.sensitivityBtnText,
                      {
                        color:
                          sensitivity === val
                            ? colors.primary
                            : colors.textHint,
                      },
                    ]}>
                    {Math.round(val * 100)}%
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.sensitivityDesc}>
              {t('settings.sensitivityDesc')}
            </Text>
          </View>

          {/* Detection & Classification Model Versions */}
          <View style={styles.sensitivityRow}>
            <View style={styles.sensitivityHeader}>
              <Text style={styles.sensitivityLabel}>
                {t('settings.modelVersions')}
              </Text>
            </View>
            <View style={styles.versionRow}>
              <Text style={styles.versionLabel}>
                {t('settings.detectionModel')}
              </Text>
              <Text style={[styles.versionValue, { color: colors.primary }]}>
                v2.0.0
              </Text>
            </View>
            <View style={styles.versionRow}>
              <Text style={styles.versionLabel}>
                {t('settings.classificationModel')}
              </Text>
              <Text style={[styles.versionValue, { color: colors.primary }]}>
                v1.0.0
              </Text>
            </View>
            <Text style={styles.sensitivityDesc}>
              {t('settings.modelVersionsDesc')}
            </Text>
          </View>

          {/* Chat AI Model Selection */}
          <View style={styles.sensitivityRow}>
            <View style={styles.sensitivityHeader}>
              <Text style={styles.sensitivityLabel}>
                {t('settings.chatModel')}
              </Text>
            </View>
            <View style={styles.modelList}>
              {modelSizes.map(size => (
                <TouchableOpacity
                  key={size}
                  onPress={() => dispatch(setChatModel(size))}
                  style={[
                    styles.modelRow,
                    chatModel === size && {
                      backgroundColor: colors.primaryLight,
                      borderColor: colors.primary,
                    },
                  ]}>
                  <View
                    style={[
                      styles.radioOuter,
                      {
                        borderColor:
                          chatModel === size ? colors.primary : colors.border,
                      },
                    ]}>
                    {chatModel === size && (
                      <View
                        style={[
                          styles.radioInner,
                          { backgroundColor: colors.primary },
                        ]}
                      />
                    )}
                  </View>
                  <View style={styles.modelInfo}>
                    <Text
                      style={[
                        styles.modelRowLabel,
                        {
                          color:
                            chatModel === size
                              ? colors.primary
                              : colors.textPrimary,
                        },
                      ]}>
                      {MODEL_CONFIGS[size].label}
                    </Text>
                    <Text
                      style={[
                        styles.modelRowSize,
                        {
                          color:
                            chatModel === size
                              ? colors.primary
                              : colors.textHint,
                        },
                      ]}>
                      ~
                      {MODEL_CONFIGS[size].sizeMB >= 1000
                        ? `${(MODEL_CONFIGS[size].sizeMB / 1000).toFixed(1)} GB`
                        : `${MODEL_CONFIGS[size].sizeMB} MB`}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.sensitivityDesc}>
              {t('settings.chatModelDesc')}
            </Text>
          </View>
          <SettingsRow
            label={t('settings.clearData')}
            onPress={handleClearData}
            danger
          />
        </Card>

        {/* Permissions */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t('settings.permissions')}</Text>
          </View>
          <SettingsRow
            label={t('settings.permCamera')}
            value={permStatusLabel(cameraStatus)}
            onPress={
              cameraStatus !== 'granted' ? handleRequestCamera : undefined
            }
            noBorder
            rightElement={
              <Camera
                size={18}
                color={
                  cameraStatus === 'granted' ? colors.primary : colors.textHint
                }
                strokeWidth={1.8}
              />
            }
          />
          <View style={styles.permDesc}>
            <Text style={styles.permDescText}>
              {t('settings.permCameraDesc')}
            </Text>
          </View>
          <SettingsRow
            label={t('settings.permGallery')}
            value={permStatusLabel(galleryStatus)}
            onPress={
              galleryStatus !== 'granted' ? handleRequestGallery : undefined
            }
            noBorder
            rightElement={
              <ImageIcon
                size={18}
                color={
                  galleryStatus === 'granted' ? colors.primary : colors.textHint
                }
                strokeWidth={1.8}
              />
            }
          />
          <View style={styles.permDesc}>
            <Text style={styles.permDescText}>
              {t('settings.permGalleryDesc')}
            </Text>
          </View>
          <SettingsRow
            label={t('settings.openSettings')}
            onPress={handleOpenSettings}
          />
        </Card>

        {/* Data Privacy */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t('settings.dataPrivacy')}</Text>
          </View>
          <View style={styles.privacyItem}>
            <Lock
              size={20}
              color={colors.primary}
              strokeWidth={1.8}
              style={styles.privacyIconStyle}
            />
            <View style={styles.privacyContent}>
              <Text style={styles.privacyLabel}>
                {t('settings.noServerComm')}
              </Text>
              <Text style={styles.privacyDesc}>
                {t('settings.noServerCommDesc')}
              </Text>
            </View>
          </View>
          <View style={styles.privacyItem}>
            <HardDrive
              size={20}
              color={colors.primary}
              strokeWidth={1.8}
              style={styles.privacyIconStyle}
            />
            <View style={styles.privacyContent}>
              <Text style={styles.privacyLabel}>
                {t('settings.storedData')}
              </Text>
              <Text style={styles.privacyDesc}>
                {t('settings.storedDataDesc')}
              </Text>
            </View>
          </View>
          <View style={[styles.privacyItem, styles.privacyInfoBox]}>
            <Text style={styles.privacyInfoText}>
              {t('settings.dataPrivacyInfo')}
            </Text>
          </View>
        </Card>

        {/* About Section */}
        <Card style={styles.card}>
          <SettingsRow
            label={t('settings.about')}
            onPress={() => setShowAbout(!showAbout)}
          />
          {showAbout && (
            <View style={styles.aboutContent}>
              {/* App Info */}
              <View style={styles.appInfoHeader}>
                <Image
                  source={require('@/assets/images/ic_launcher.webp')}
                  style={styles.appLogo}
                />
                <Text style={styles.appName}>{t('app.name')}</Text>
                <Text style={styles.appTagline}>{t('app.tagline')}</Text>
              </View>

              {/* Version */}
              <View style={styles.aboutRow}>
                <Text style={styles.aboutLabel}>{t('settings.version')}</Text>
                <Text style={styles.aboutValue}>{appVersion}</Text>
              </View>

              {/* Introduction */}
              <View style={styles.aboutSection}>
                <Text style={styles.aboutSectionTitle}>
                  {t('settings.introduction')}
                </Text>
                <Text style={styles.aboutText}>{t('settings.introText')}</Text>
              </View>

              {/* Privacy */}
              <View style={styles.aboutSection}>
                <Text style={styles.aboutSectionTitle}>
                  {t('settings.privacy')}
                </Text>
                <Text style={styles.aboutText}>
                  {t('settings.privacyText')}
                </Text>
              </View>

              {/* Footer */}
              <Text style={styles.copyright}>
                © {new Date().getFullYear()} 5CANH APPS
              </Text>
            </View>
          )}
        </Card>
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
    title: {
      ...Typography.h2,
      color: colors.textPrimary,
      paddingTop: Spacing.xl,
      paddingBottom: Spacing.lg,
    },
    card: {
      marginBottom: Spacing.lg,
      padding: 0,
      overflow: 'hidden',
    },
    aboutContent: {
      padding: Spacing.lg,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.divider,
    },
    appInfoHeader: {
      alignItems: 'center',
      paddingVertical: Spacing.lg,
    },
    appLogo: {
      width: 64,
      height: 64,
      borderRadius: 16,
      marginBottom: Spacing.sm,
    },
    appName: {
      ...Typography.h3,
      color: colors.primary,
    },
    appTagline: {
      ...Typography.caption,
      color: colors.textSecondary,
      marginTop: 4,
    },
    aboutRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: Spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.divider,
    },
    aboutLabel: {
      ...Typography.bodyMedium,
      color: colors.textPrimary,
    },
    aboutValue: {
      ...Typography.body,
      color: colors.textSecondary,
    },
    aboutSection: {
      paddingVertical: Spacing.md,
    },
    aboutSectionTitle: {
      ...Typography.captionMedium,
      color: colors.textPrimary,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: Spacing.sm,
    },
    aboutText: {
      ...Typography.body,
      color: colors.textSecondary,
      lineHeight: 22,
    },
    copyright: {
      ...Typography.small,
      color: colors.textHint,
      textAlign: 'center',
      marginTop: Spacing.lg,
    },
    sectionHeader: {
      paddingHorizontal: Spacing.lg,
      paddingTop: Spacing.lg,
      paddingBottom: Spacing.sm,
    },
    sectionTitle: {
      ...Typography.captionMedium,
      color: colors.textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    permDesc: {
      paddingHorizontal: Spacing.lg,
      paddingTop: Spacing.xs,
      paddingBottom: Spacing.md,
    },
    permDescText: {
      ...Typography.small,
      color: colors.textHint,
    },
    privacyItem: {
      flexDirection: 'row',
      paddingHorizontal: Spacing.lg,
      paddingVertical: Spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.divider,
    },
    privacyIconStyle: {
      marginRight: Spacing.md,
      marginTop: 2,
    },
    privacyContent: {
      flex: 1,
    },
    privacyLabel: {
      ...Typography.bodyMedium,
      color: colors.textPrimary,
    },
    privacyDesc: {
      ...Typography.small,
      color: colors.textHint,
      marginTop: 2,
    },
    privacyInfoBox: {
      backgroundColor: colors.primaryLight,
      borderRadius: Spacing.sm,
      margin: Spacing.lg,
      borderBottomWidth: 0,
    },
    privacyInfoText: {
      ...Typography.body,
      color: colors.textSecondary,
      lineHeight: 22,
    },
    sensitivityRow: {
      paddingHorizontal: Spacing.lg,
      paddingVertical: Spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.divider,
    },
    sensitivityHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: Spacing.sm,
    },
    sensitivityLabel: {
      ...Typography.bodyMedium,
      color: colors.textPrimary,
    },
    sensitivityValue: {
      ...Typography.bodyMedium,
      color: colors.primary,
    },
    sensitivityButtons: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: Spacing.xs,
    },
    sensitivityBtn: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: Spacing.xs,
      borderRadius: 8,
    },
    sensitivityBtnText: {
      ...Typography.small,
      fontWeight: '600',
    },
    sensitivityDesc: {
      ...Typography.small,
      color: colors.textHint,
      marginTop: Spacing.sm,
    },
    versionRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: Spacing.xs,
    },
    versionLabel: {
      ...Typography.body,
      color: colors.textSecondary,
    },
    versionValue: {
      ...Typography.captionMedium,
      fontWeight: '700',
    },
    modelList: {
      marginTop: Spacing.sm,
      gap: Spacing.xs,
    },
    modelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: Spacing.sm,
      paddingHorizontal: Spacing.md,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
    },
    radioOuter: {
      width: 18,
      height: 18,
      borderRadius: 9,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: Spacing.sm,
    },
    radioInner: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    modelInfo: {
      flex: 1,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    modelRowLabel: {
      ...Typography.captionMedium,
      fontWeight: '600',
    },
    modelRowSize: {
      ...Typography.small,
    },
  });

export default SettingsScreen;
