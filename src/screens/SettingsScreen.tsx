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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import {
    Camera,
    Image as ImageIcon,
    Lock,
    HardDrive,
    Shield,
} from 'lucide-react-native';
import { useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing } from '@/theme/spacing';
import { SettingsRow, Card } from '@/components';
import { AppDispatch, RootState } from '@/store/store';
import { setLanguage, setThemeMode } from '@/store/slices/settingsSlice';
import { clearHistory } from '@/store/slices/scanSlice';
import { scanStorage } from '@/services/storage';
import i18n from '@/i18n';
import { ThemeMode } from '@/types';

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
                                <Shield size={48} color={colors.primary} strokeWidth={1.5} />
                                <Text style={styles.appName}>{t('app.name')}</Text>
                                <Text style={styles.appTagline}>{t('app.tagline')}</Text>
                            </View>

                            {/* Version */}
                            <View style={styles.aboutRow}>
                                <Text style={styles.aboutLabel}>{t('settings.version')}</Text>
                                <Text style={styles.aboutValue}>0.1.0</Text>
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
            paddingBottom: Spacing.sm,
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
    });

export default SettingsScreen;
