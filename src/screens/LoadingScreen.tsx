import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    NativeModules,
    NativeEventEmitter,
    Animated,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import LottieView from 'lottie-react-native';
import { useThemeColors } from '@/theme/ThemeProvider';
import { Typography } from '@/theme/typography';
import { Spacing, BorderRadius } from '@/theme/spacing';
import { ScreenName } from '@/navigation/ScreenName';
import { RootState, AppDispatch } from '@/store/store';
import {
    setModelAvailable,
    setModelLoaded,
} from '@/store/slices/chatSlice';
import { initModels } from '@/services/mlService';
import {
    initChat,
    isModelAvailable as checkModelFile,
} from '@/services/chatService';

const { AssetPackModule } = NativeModules;

const LoadingScreen: React.FC = () => {
    const navigation = useNavigation<any>();
    const { t } = useTranslation();
    const dispatch = useDispatch<AppDispatch>();
    const colors = useThemeColors();
    const chatModel = useSelector((s: RootState) => s.settings.chatModel);

    const [statusText, setStatusText] = useState('');
    const progressAnim = useRef(new Animated.Value(0)).current;
    const [displayProgress, setDisplayProgress] = useState(0);

    const animateProgress = useCallback(
        (to: number, duration = 400) => {
            Animated.timing(progressAnim, {
                toValue: to,
                duration,
                useNativeDriver: false,
            }).start();
            setDisplayProgress(Math.round(to * 100));
        },
        [progressAnim],
    );

    const loadAllModels = useCallback(async () => {
        try {
            // Step 1: Check model status
            setStatusText(t('loading.checkingModels'));
            animateProgress(0.05);

            const status = await AssetPackModule.getModelsStatus();

            // Step 2: Fetch/decrypt PAD packs as needed
            const emitter = new NativeEventEmitter(AssetPackModule);

            if (__DEV__) {
                // Debug: scan models are in app assets — always ready.
                // Chat model: check if already in filesDir (pushed via adb or Gradle task).
                //   ./gradlew pushChatModelForDebug
                // prepareChatModel() resolves null (non-fatal) if not found.
                if (!status.chatReady) {
                    setStatusText(t('loading.checkingModels'));
                    try {
                        await AssetPackModule.prepareChatModel();
                    } catch {
                        // Non-fatal — scan still works without chat
                    }
                }
            } else {
                // Release: fetch PAD packs then decrypt chat model
                if (!status.scanReady || !status.chatReady) {
                    setStatusText(t('loading.downloadingModels'));
                    const dlSub = emitter.addListener('AssetPackProgress', event => {
                        const p = event.progress ?? 0;
                        animateProgress(0.05 + p * 0.45, 200);
                        setStatusText(
                            t('loading.downloadingModels') +
                            ' ' +
                            Math.round(p * 100) +
                            '%',
                        );
                    });
                    try {
                        await AssetPackModule.fetchModels();
                    } finally {
                        dlSub.remove();
                    }
                }

                // Decrypt/verify chat model (skipped if already up-to-date)
                setStatusText(t('loading.decryptingChat'));
                animateProgress(0.5);
                const decryptSub = emitter.addListener(
                    'ChatModelDecryptProgress',
                    event => {
                        const p = event.progress ?? 0;
                        animateProgress(0.5 + p * 0.1, 100);
                    },
                );
                try {
                    await AssetPackModule.prepareChatModel();
                } catch {
                    // Non-fatal — scan still works without chat
                } finally {
                    decryptSub.remove();
                }
            }

            animateProgress(0.6);
            await loadScanAndNavigate();
        } catch {
            setStatusText(t('loading.error'));
            // Navigate anyway after a delay so the app isn't stuck
            setTimeout(() => navigateToMain(), 2000);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [chatModel]);

    const loadScanAndNavigate = useCallback(async () => {
        // Step 3: Load scan models
        setStatusText(t('loading.loadingScanModels'));
        animateProgress(0.65);
        await initModels();

        // Step 4: Load chat model
        setStatusText(t('loading.loadingChatModel'));
        animateProgress(0.8);

        const chatAvailable = await checkModelFile(chatModel);
        dispatch(setModelAvailable(chatAvailable));

        if (chatAvailable) {
            const loaded = await initChat(chatModel);
            dispatch(setModelLoaded(loaded));
        }

        animateProgress(1.0);
        setStatusText(t('loading.ready'));

        // Brief pause to show 100% then navigate
        setTimeout(() => navigateToMain(), 300);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [chatModel, dispatch]);

    const navigateToMain = useCallback(() => {
        navigation.reset({
            index: 0,
            routes: [{ name: ScreenName.MAIN_TAB }],
        });
    }, [navigation]);

    useEffect(() => {
        loadAllModels();
    }, [loadAllModels]);

    const progressWidth = progressAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['0%', '100%'],
    });

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={styles.content}>
                <LottieView
                    source={require('@/assets/animations/logo.json')}
                    autoPlay
                    loop
                    style={styles.logo}
                />

                <Text style={[styles.appName, { color: colors.textPrimary }]}>
                    Acnoryx
                </Text>

                <View style={styles.progressSection}>
                    <View
                        style={[
                            styles.progressTrack,
                            { backgroundColor: colors.border },
                        ]}>
                        <Animated.View
                            style={[
                                styles.progressFill,
                                {
                                    width: progressWidth,
                                    backgroundColor: colors.primary,
                                },
                            ]}
                        />
                    </View>

                    <Text style={[styles.statusText, { color: colors.textSecondary }]}>
                        {statusText}
                    </Text>

                    <Text style={[styles.percentText, { color: colors.textHint }]}>
                        {displayProgress}%
                    </Text>
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    content: {
        alignItems: 'center',
        width: '80%',
    },
    logo: {
        width: 180,
        height: 180,
    },
    appName: {
        ...Typography.h2,
        marginTop: Spacing.md,
        marginBottom: Spacing.xxxl,
    },
    progressSection: {
        width: '100%',
        alignItems: 'center',
    },
    progressTrack: {
        width: '100%',
        height: 6,
        borderRadius: BorderRadius.full,
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        borderRadius: BorderRadius.full,
    },
    statusText: {
        ...Typography.caption,
        marginTop: Spacing.md,
        textAlign: 'center',
    },
    percentText: {
        ...Typography.caption,
        marginTop: Spacing.xs,
    },
});

export default LoadingScreen;
