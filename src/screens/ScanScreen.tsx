import React, { useState, useMemo } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Alert,
    PermissionsAndroid,
    Platform,
    Image,
    ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useTranslation } from 'react-i18next';
import { useDispatch } from 'react-redux';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { ArrowLeft, Camera, Lightbulb, Focus, Ban } from 'lucide-react-native';
import { useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, BorderRadius, Shadow } from '@/theme/spacing';
import { AppButton } from '@/components';
import { ScreenName } from '@/navigation/ScreenName';
import { AppDispatch } from '@/store/store';
import { startScan, scanSuccess, scanFailed } from '@/store/slices/scanSlice';
import { runInference, generateScanId } from '@/services/mlService';
import { scanStorage } from '@/services/storage';
import { ScanResult } from '@/types';

const ScanScreen = () => {
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<StackNavigationProp<any>>();
    const { t } = useTranslation();
    const dispatch = useDispatch<AppDispatch>();
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const colors = useThemeColors();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const requestCameraPermission = async (): Promise<boolean> => {
        if (Platform.OS !== 'android') return true;
        const result = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.CAMERA,
        );
        return result === PermissionsAndroid.RESULTS.GRANTED;
    };

    const handleTakePhoto = async () => {
        const hasPermission = await requestCameraPermission();
        if (!hasPermission) {
            Alert.alert(t('common.warning'), t('scan.cameraPermissionDenied'));
            return;
        }

        launchCamera(
            {
                mediaType: 'photo',
                quality: 0.8,
                maxWidth: 1024,
                maxHeight: 1024,
                cameraType: 'front',
            },
            response => {
                if (response.assets && response.assets[0]?.uri) {
                    setSelectedImage(response.assets[0].uri);
                }
            },
        );
    };

    const handleChooseFromGallery = () => {
        launchImageLibrary(
            {
                mediaType: 'photo',
                quality: 0.8,
                maxWidth: 1024,
                maxHeight: 1024,
            },
            response => {
                if (response.assets && response.assets[0]?.uri) {
                    setSelectedImage(response.assets[0].uri);
                }
            },
        );
    };

    const handleAnalyze = async () => {
        if (!selectedImage) return;

        setIsAnalyzing(true);
        dispatch(startScan());

        try {
            const { average, details } = await runInference(selectedImage);
            const scanId = generateScanId();

            const result: ScanResult = {
                id: scanId,
                timestamp: Date.now(),
                imageUri: selectedImage,
                thumbnailUri: selectedImage,
                average,
                details,
            };

            await scanStorage.saveResult(result);
            dispatch(scanSuccess(result));
            setIsAnalyzing(false);
            navigation.navigate(ScreenName.RESULT, { result });
        } catch (error) {
            console.error('Scan inference error:', error);
            setIsAnalyzing(false);
            dispatch(scanFailed(String(error)));
            Alert.alert(t('common.error'), String(error));
        }
    };

    const handleGoBack = () => {
        navigation.goBack();
    };

    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={handleGoBack} style={styles.backButton}>
                    <ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{t('scan.title')}</Text>
                <View style={styles.headerSpacer} />
            </View>

            {/* Content */}
            <View style={styles.content}>
                {selectedImage ? (
                    <View style={styles.previewContainer}>
                        <Image
                            source={{ uri: selectedImage }}
                            style={styles.previewImage}
                            resizeMode="contain"
                        />
                        {isAnalyzing && (
                            <View style={styles.analyzingOverlay}>
                                <ActivityIndicator size="large" color={colors.white} />
                                <Text style={styles.analyzingText}>{t('scan.analyzing')}</Text>
                                <Text style={styles.analyzingSubtext}>
                                    {t('scan.pleaseWait')}
                                </Text>
                            </View>
                        )}
                    </View>
                ) : (
                    <View style={styles.placeholderContainer}>
                        <Camera size={48} color={colors.textHint} strokeWidth={1.2} />
                        <Text style={styles.placeholderText}>{t('scan.adjustFace')}</Text>

                        {/* Guide tips */}
                        <View style={styles.tipsContainer}>
                            <View style={styles.tipRow}>
                                <Lightbulb size={16} color={colors.primary} strokeWidth={1.8} />
                                <Text style={styles.tipText}>
                                    {t('scan.preferNaturalLight')}
                                </Text>
                            </View>
                            <View style={styles.tipRow}>
                                <Focus size={16} color={colors.primary} strokeWidth={1.8} />
                                <Text style={styles.tipText}>
                                    {t('scan.ensureFaceInFrame')}
                                </Text>
                            </View>
                            <View style={styles.tipRow}>
                                <Ban size={16} color={colors.primary} strokeWidth={1.8} />
                                <Text style={styles.tipText}>{t('scan.avoidObstacles')}</Text>
                            </View>
                        </View>
                    </View>
                )}
            </View>

            {/* Actions */}
            <View
                style={[styles.actions, { paddingBottom: insets.bottom + Spacing.lg }]}>
                {selectedImage ? (
                    <View style={styles.actionRow}>
                        <AppButton
                            title={t('common.cancel')}
                            variant="secondary"
                            onPress={() => setSelectedImage(null)}
                            style={styles.actionButton}
                            disabled={isAnalyzing}
                        />
                        <AppButton
                            title={t('scan.title')}
                            onPress={handleAnalyze}
                            style={styles.actionButton}
                            loading={isAnalyzing}
                            disabled={isAnalyzing}
                        />
                    </View>
                ) : (
                    <View style={styles.actionRow}>
                        <AppButton
                            title={t('scan.takePhoto')}
                            onPress={handleTakePhoto}
                            style={styles.actionButton}
                        />
                        <AppButton
                            title={t('scan.chooseFromGallery')}
                            variant="secondary"
                            onPress={handleChooseFromGallery}
                            style={styles.actionButton}
                        />
                    </View>
                )}
            </View>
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
        content: {
            flex: 1,
            paddingHorizontal: Spacing.lg,
        },
        previewContainer: {
            flex: 1,
            borderRadius: BorderRadius.xl,
            overflow: 'hidden',
            backgroundColor: colors.black,
        },
        previewImage: {
            width: '100%',
            height: '100%',
        },
        analyzingOverlay: {
            ...StyleSheet.absoluteFillObject,
            backgroundColor: 'rgba(0,0,0,0.6)',
            alignItems: 'center',
            justifyContent: 'center',
        },
        analyzingText: {
            ...Typography.subtitle,
            color: colors.white,
            marginTop: Spacing.lg,
        },
        analyzingSubtext: {
            ...Typography.caption,
            color: 'rgba(255,255,255,0.7)',
            marginTop: Spacing.xs,
        },
        placeholderContainer: {
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.surface,
            borderRadius: BorderRadius.xl,
            padding: Spacing.xl,
        },
        placeholderText: {
            ...Typography.subtitle,
            color: colors.textSecondary,
            textAlign: 'center',
            marginBottom: Spacing.xl,
        },
        tipsContainer: {
            width: '100%',
        },
        tipRow: {
            flexDirection: 'row',
            alignItems: 'center',
            paddingVertical: Spacing.sm,
        },
        tipText: {
            ...Typography.body,
            color: colors.textSecondary,
            flex: 1,
        },
        actions: {
            paddingHorizontal: Spacing.lg,
            paddingTop: Spacing.lg,
        },
        actionRow: {
            flexDirection: 'row',
            gap: Spacing.md,
        },
        actionButton: {
            flex: 1,
        },
    });

export default ScanScreen;
