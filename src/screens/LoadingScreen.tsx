import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    NativeModules,
    NativeEventEmitter,
    Animated,
    TouchableOpacity,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useDispatch } from 'react-redux';
import LottieView from 'lottie-react-native';
import { RefreshCw } from 'lucide-react-native';
import { useThemeColors } from '@/theme/ThemeProvider';
import { Typography } from '@/theme/typography';
import { Spacing, BorderRadius } from '@/theme/spacing';
import { ScreenName } from '@/navigation/ScreenName';
import {
    RootState,
    AppDispatch,
    loadPersistedSettings,
    store,
} from '@/store/store';
import {
    setModelAvailable,
    setModelLoaded,
} from '@/store/slices/chatSlice';
import { setResponseQuality, setAutoDownloadDone } from '@/store/slices/settingsSlice';
import { initModels } from '@/services/mlService';
import {
    initChat,
    isModelAvailable as checkModelFile,
} from '@/services/chatService';
import { getDevicePerf } from '@/utils/devicePerf';
import { setKeepScreenOn } from '@/utils/keepScreenOn';
import type { ResponseQuality } from '@/types';

const { AssetPackModule } = NativeModules;

const DOWNLOAD_PROGRESS_START = 0.05;
const DOWNLOAD_PROGRESS_SPAN = 0.4;
const ASSET_PACK_STATUS_COMPLETED = 4;

type PackKey = 'scan' | 'chat';

const getLoadingErrorMessage = (
    error: unknown,
    t: (key: string) => string,
): string => {
    const code =
        typeof error === 'object' && error && 'code' in error
            ? String((error as { code?: unknown }).code ?? '')
            : '';

    switch (code) {
        case 'PACK_UNAVAILABLE':
            return t('loading.packUnavailable');
        case 'FAST_FOLLOW_PENDING':
            return t('loading.fastFollowPending');
        case 'WAITING_FOR_WIFI':
            return t('loading.waitingForWifi');
        case 'REQUIRES_USER_CONFIRMATION':
            return t('loading.requiresUserConfirmation');
        case 'INSUFFICIENT_STORAGE':
            return t('loading.insufficientStorage');
        case 'ACCESS_DENIED':
        case 'APP_NOT_OWNED':
        case 'PLAY_STORE_UNAVAILABLE':
            return t('loading.playStoreUnavailable');
        default:
            return t('loading.error');
    }
};

const LoadingScreen: React.FC = () => {
    const navigation = useNavigation<any>();
    const { t } = useTranslation();
    const dispatch = useDispatch<AppDispatch>();
    const colors = useThemeColors();

    const [statusText, setStatusText] = useState('');
    const [hasError, setHasError] = useState(false);
    const progressAnim = useRef(new Animated.Value(0)).current;
    const [displayProgress, setDisplayProgress] = useState(0);
    const attemptRef = useRef(0);
    const downloadProgressRef = useRef(0);
    const hasStartedRef = useRef(false);
    const activeRunRef = useRef(0);
    const navigationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const hasNavigatedRef = useRef(false);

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

    // Auto-select response quality based on device tier on first launch
    const autoSelectQuality = useCallback(async () => {
        try {
            const perf = await getDevicePerf();
            const qualityMap: Record<string, ResponseQuality> = {
                low: 'fast',
                mid: 'balanced',
                high: 'quality',
            };
            const recommended = qualityMap[perf.tier] ?? 'balanced';
            dispatch(setResponseQuality(recommended));
        } catch {
            // Keep current value
        }
    }, [dispatch]);

    const navigateToMain = useCallback(() => {
        navigation.reset({
            index: 0,
            routes: [{ name: ScreenName.MAIN_TAB }],
        });
    }, [navigation]);

    const loadAllModels = useCallback(async () => {
        const runId = activeRunRef.current + 1;
        activeRunRef.current = runId;
        setHasError(false);
        attemptRef.current += 1;
        downloadProgressRef.current = 0;
        progressAnim.setValue(0);
        setDisplayProgress(0);
        hasNavigatedRef.current = false;

        if (navigationTimeoutRef.current) {
            clearTimeout(navigationTimeoutRef.current);
            navigationTimeoutRef.current = null;
        }

        let scanModelsOk = false;

        try {
            await loadPersistedSettings();
            const state = store.getState() as RootState;
            const chatModel = state.settings.chatModel;
            const autoDownloadDone = state.settings.autoDownloadDone;

            // ── Step 1: Check model status ──
            setStatusText(t('loading.checkingModels'));
            animateProgress(0.05);

            let status: any;
            try {
                status = await AssetPackModule.getModelsStatus();
            } catch {
                // If native module fails, assume nothing is ready
                status = {
                    scanReady: false,
                    chatReady: false,
                    scanPackReady: false,
                    chatPackReady: false,
                };
            }

            const emitter = new NativeEventEmitter(AssetPackModule);

            if (__DEV__) {
                // Debug: scan models are in app assets — always ready.
                // Chat model: check filesDir
                if (!status.chatReady) {
                    setStatusText(t('loading.checkingModels'));
                    try {
                        await AssetPackModule.prepareChatModel();
                    } catch {
                        // Non-fatal — scan still works without chat
                    }
                }
            } else {
                // ── Step 2: Download PAD packs if needed ──
                const needScanPack = !status.scanPackReady;
                const needChatPack = !status.chatPackReady;

                if (needScanPack || needChatPack) {
                    const packsToDownload: PackKey[] = [
                        ...(needScanPack ? ['scan' as const] : []),
                        ...(needChatPack ? ['chat' as const] : []),
                    ];
                    const packProgress: Record<PackKey, {
                        progress: number;
                        bytesDownloaded: number;
                        totalBytes: number;
                    }> = {
                        scan: { progress: 0, bytesDownloaded: 0, totalBytes: 0 },
                        chat: { progress: 0, bytesDownloaded: 0, totalBytes: 0 },
                    };
                    const updateCombinedDownloadProgress = () => {
                        const allHaveTotals = packsToDownload.every(
                            pack => packProgress[pack].totalBytes > 0,
                        );
                        const rawCombinedProgress = allHaveTotals
                            ? packsToDownload.reduce(
                                (sum, pack) => sum + packProgress[pack].bytesDownloaded,
                                0,
                            ) /
                            packsToDownload.reduce(
                                (sum, pack) => sum + packProgress[pack].totalBytes,
                                0,
                            )
                            : packsToDownload.reduce(
                                (sum, pack) => sum + packProgress[pack].progress,
                                0,
                            ) / packsToDownload.length;

                        const combinedProgress = Math.max(
                            downloadProgressRef.current,
                            rawCombinedProgress,
                        );
                        downloadProgressRef.current = combinedProgress;

                        setStatusText(
                            `${t('loading.downloadingPacks')} ${Math.round(
                                combinedProgress * 100,
                            )}%`,
                        );
                        animateProgress(
                            DOWNLOAD_PROGRESS_START +
                            combinedProgress * DOWNLOAD_PROGRESS_SPAN,
                            200,
                        );
                    };

                    setStatusText(t('loading.downloadingPacks'));
                    animateProgress(DOWNLOAD_PROGRESS_START);
                    const dlSub = emitter.addListener('AssetPackProgress', event => {
                        const packName: string = event.packName ?? '';
                        const packKey: PackKey | null = packName.includes('scan')
                            ? 'scan'
                            : packName.includes('chat')
                                ? 'chat'
                                : null;
                        if (!packKey || !packsToDownload.includes(packKey)) {
                            return;
                        }

                        const previousPack = packProgress[packKey];
                        const eventTotalBytes = Math.max(event.totalBytes ?? 0, 0);
                        const knownTotalBytes = Math.max(
                            previousPack.totalBytes,
                            eventTotalBytes,
                        );
                        const eventBytesDownloaded = Math.max(
                            event.bytesDownloaded ?? 0,
                            previousPack.bytesDownloaded,
                        );
                        const eventProgress = Math.max(event.progress ?? 0, previousPack.progress);
                        const isCompleted =
                            event.status === ASSET_PACK_STATUS_COMPLETED ||
                            eventProgress >= 1 ||
                            (knownTotalBytes > 0 && eventBytesDownloaded >= knownTotalBytes);

                        packProgress[packKey] = {
                            progress: isCompleted ? 1 : eventProgress,
                            bytesDownloaded: isCompleted
                                ? Math.max(knownTotalBytes, eventBytesDownloaded)
                                : eventBytesDownloaded,
                            totalBytes: knownTotalBytes,
                        };

                        updateCombinedDownloadProgress();
                    });
                    try {
                        await AssetPackModule.fetchModels();
                        packsToDownload.forEach(pack => {
                            packProgress[pack] = {
                                ...packProgress[pack],
                                progress: 1,
                                bytesDownloaded:
                                    packProgress[pack].totalBytes > 0
                                        ? packProgress[pack].totalBytes
                                        : packProgress[pack].bytesDownloaded,
                            };
                        });
                        updateCombinedDownloadProgress();
                    } catch (fetchErr) {
                        dlSub.remove();
                        // If download fails, this is fatal — can't proceed without models
                        throw fetchErr;
                    }
                    dlSub.remove();
                }

                // ── Step 3: Decrypt scan models ──
                if (!status.scanReady) {
                    setStatusText(t('loading.decryptingScan'));
                    animateProgress(0.45);
                    const scanSub = emitter.addListener(
                        'ScanModelDecryptProgress',
                        event => {
                            const p: number = event.progress ?? 0;
                            animateProgress(0.45 + p * 0.1, 100);
                        },
                    );
                    try {
                        await AssetPackModule.prepareScanModels();
                    } catch (scanErr) {
                        scanSub.remove();
                        // Scan model prep failed — fatal
                        throw scanErr;
                    }
                    scanSub.remove();
                }

                // ── Step 4: Decrypt chat model ──
                if (!status.chatReady) {
                    setStatusText(t('loading.decryptingChat'));
                    animateProgress(0.55);
                    const chatSub = emitter.addListener(
                        'ChatModelDecryptProgress',
                        event => {
                            const p: number = event.progress ?? 0;
                            animateProgress(0.55 + p * 0.1, 100);
                        },
                    );
                    try {
                        await AssetPackModule.prepareChatModel();
                    } catch {
                        // Non-fatal — scan still works without chat
                    }
                    chatSub.remove();
                }
            }

            // ── Step 5: Load scan models ──
            setStatusText(t('loading.loadingScanModels'));
            animateProgress(0.65);
            scanModelsOk = await initModels();

            if (!scanModelsOk) {
                throw new Error('Scan models failed to load');
            }

            // ── Step 6: Load chat model (optional) ──
            setStatusText(t('loading.loadingChatModel'));
            animateProgress(0.85);

            try {
                const chatAvailable = await checkModelFile(chatModel);
                dispatch(setModelAvailable(chatAvailable));

                if (chatAvailable) {
                    const loaded = await initChat(chatModel);
                    dispatch(setModelLoaded(loaded));
                }
            } catch {
                // Chat model failure is non-fatal
                dispatch(setModelAvailable(false));
                dispatch(setModelLoaded(false));
            }

            // ── Step 7: Auto-select quality on first launch ──
            if (!autoDownloadDone) {
                await autoSelectQuality();
                dispatch(setAutoDownloadDone(true));
            }

            animateProgress(1.0);
            setStatusText(t('loading.ready'));

            // Brief pause to show 100% then navigate
            navigationTimeoutRef.current = setTimeout(() => {
                if (activeRunRef.current !== runId || hasNavigatedRef.current) {
                    return;
                }
                hasNavigatedRef.current = true;
                navigateToMain();
            }, 300);
        } catch (err) {
            // Critical failure — stay on loading screen, show retry
            const msg = err instanceof Error ? err.message : String(err);
            console.error('[LoadingScreen] loadAllModels failed:', msg);
            setStatusText(getLoadingErrorMessage(err, t));
            setHasError(true);
            // Do NOT navigate — wait for user to retry
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [animateProgress, autoSelectQuality, dispatch, navigateToMain, progressAnim, t]);

    useEffect(() => {
        if (hasStartedRef.current) {
            return;
        }
        hasStartedRef.current = true;
        setKeepScreenOn(true);
        loadAllModels();

        return () => {
            setKeepScreenOn(false);
            activeRunRef.current += 1;
            if (navigationTimeoutRef.current) {
                clearTimeout(navigationTimeoutRef.current);
                navigationTimeoutRef.current = null;
            }
        };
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
                                    backgroundColor: hasError ? colors.error : colors.primary,
                                },
                            ]}
                        />
                    </View>

                    <Text style={[
                        styles.statusText,
                        { color: hasError ? colors.error : colors.textSecondary },
                    ]}>
                        {statusText}
                    </Text>

                    {hasError ? (
                        <TouchableOpacity
                            style={[styles.retryButton, { backgroundColor: colors.primary }]}
                            onPress={loadAllModels}
                            activeOpacity={0.7}>
                            <RefreshCw size={16} color={colors.textInverse} strokeWidth={2.5} />
                            <Text style={[styles.retryText, { color: colors.textInverse }]}>
                                {t('loading.retry')}
                            </Text>
                        </TouchableOpacity>
                    ) : (
                        <Text style={[styles.percentText, { color: colors.textHint }]}>
                            {displayProgress}%
                        </Text>
                    )}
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
    retryButton: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: Spacing.lg,
        paddingHorizontal: Spacing.xl,
        paddingVertical: Spacing.md,
        borderRadius: BorderRadius.full,
        gap: Spacing.sm,
    },
    retryText: {
        ...Typography.captionMedium,
        fontWeight: '600',
    },
});

export default LoadingScreen;
