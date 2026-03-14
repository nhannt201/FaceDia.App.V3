import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Linking, PermissionsAndroid, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { clearHistory } from '@/store/slices/scanSlice';
import {
    setLanguage,
    setSensitivity,
    setThemeMode,
} from '@/store/slices/settingsSlice';
import { AppDispatch, RootState } from '@/store/store';
import { scanStorage } from '@/services/storage';
import { SensitivityPreset, ThemeMode } from '@/types';

export type PermStatus = 'granted' | 'denied' | 'not_asked';

const PRIVACY_POLICY_URL = 'https://5canh.com/privacy_policy.html';
const TERMS_OF_SERVICE_URL = 'https://5canh.com/terms_of_service.html';
const THEME_MODES: ThemeMode[] = ['system', 'light', 'dark'];

export function useSettingsScreenState() {
    const { t } = useTranslation();
    const dispatch = useDispatch<AppDispatch>();
    const [showAbout, setShowAbout] = useState(false);
    const [cameraStatus, setCameraStatus] = useState<PermStatus>('not_asked');
    const [sensitivityPickerOpen, setSensitivityPickerOpen] = useState(false);

    const currentLanguage = useSelector(
        (state: RootState) => state.settings.language,
    );
    const themeMode = useSelector((state: RootState) => state.settings.themeMode);
    const sensitivity = useSelector(
        (state: RootState) => state.settings.sensitivity,
    );

    const sensitivityPresets = useMemo(
        () =>
            [
                { key: 'ultraSensitive', value: 0.01 },
                { key: 'sensitive', value: 0.05 },
                { key: 'balanced', value: 0.15 },
                { key: 'accurate', value: 0.3 },
            ] as const satisfies readonly {
                key: SensitivityPreset;
                value: number;
            }[],
        [],
    );

    const currentPreset =
        sensitivityPresets.find(preset => preset.value === sensitivity) ||
        sensitivityPresets[1];
    const currentPresetKey =
        currentPreset.key.charAt(0).toUpperCase() + currentPreset.key.slice(1);

    const themeModeLabels: Record<ThemeMode, string> = {
        system: t('settings.themeSystem'),
        light: t('settings.themeLight'),
        dark: t('settings.themeDark'),
    };

    const checkPermissions = useCallback(async () => {
        if (Platform.OS !== 'android') {
            return;
        }

        const hasCameraPermission = await PermissionsAndroid.check(
            PermissionsAndroid.PERMISSIONS.CAMERA,
        );
        setCameraStatus(hasCameraPermission ? 'granted' : 'denied');
    }, []);

    useEffect(() => {
        checkPermissions();
    }, [checkPermissions]);

    const permStatusLabel = useCallback(
        (status: PermStatus): string => {
            switch (status) {
                case 'granted':
                    return t('settings.permGranted');
                case 'denied':
                    return t('settings.permDenied');
                default:
                    return t('settings.permNotAsked');
            }
        },
        [t],
    );

    const handleOpenSettings = useCallback(() => {
        Linking.openSettings();
    }, []);

    const handleOpenExternalUrl = useCallback(
        async (url: string) => {
            try {
                await Linking.openURL(url);
            } catch {
                Alert.alert(t('common.error'), t('settings.linkOpenFailed'));
            }
        },
        [t],
    );

    const handleRequestCamera = useCallback(async () => {
        if (Platform.OS !== 'android' || cameraStatus === 'granted') {
            return;
        }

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
    }, [cameraStatus, handleOpenSettings, t]);

    const handleLanguageToggle = useCallback(() => {
        dispatch(setLanguage(currentLanguage === 'en' ? 'vi' : 'en'));
    }, [currentLanguage, dispatch]);

    const handleThemeToggle = useCallback(() => {
        const currentIndex = THEME_MODES.indexOf(themeMode);
        const nextMode = THEME_MODES[(currentIndex + 1) % THEME_MODES.length];
        dispatch(setThemeMode(nextMode));
    }, [dispatch, themeMode]);

    const handleSensitivitySelect = useCallback(
        (value: number) => {
            dispatch(setSensitivity(value));
            setSensitivityPickerOpen(false);
        },
        [dispatch],
    );

    const handleClearData = useCallback(() => {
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
    }, [dispatch, t]);

    return {
        cameraStatus,
        currentLanguage,
        currentPresetKey,
        handleClearData,
        handleLanguageToggle,
        handleOpenExternalUrl,
        handleOpenSettings,
        handleRequestCamera,
        handleSensitivitySelect,
        handleThemeToggle,
        permStatusLabel,
        privacyPolicyUrl: PRIVACY_POLICY_URL,
        sensitivity,
        sensitivityPickerOpen,
        sensitivityPresets,
        setSensitivityPickerOpen,
        setShowAbout,
        showAbout,
        termsOfServiceUrl: TERMS_OF_SERVICE_URL,
        themeMode,
        themeModeLabels,
    };
}
