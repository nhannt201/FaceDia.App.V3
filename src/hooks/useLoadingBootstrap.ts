import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, NativeEventEmitter, NativeModules } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useDispatch } from 'react-redux';
import { ScreenName } from '@/navigation/ScreenName';
import {
    initChat,
    isModelAvailable as checkModelFile,
    generateHomeSubtitle,
    generateDynamicQuestions,
    generateHistorySummary,
} from '@/services/chatService';
import {
    setCachedSubtitle,
    setCachedDynamicQuestions,
    setCachedHistorySummary,
} from '@/services/prefetchCache';
import { scanStorage } from '@/services/storage';
import { setModelAvailable, setModelLoaded } from '@/store/slices/chatSlice';
import { setHistory } from '@/store/slices/scanSlice';
import { setResponseQuality } from '@/store/slices/settingsSlice';
import {
    AppDispatch,
    loadPersistedSettings,
    RootState,
    store,
} from '@/store/store';
import { getDevicePerf } from '@/utils/devicePerf';
import { getFallbackChatModel, isChatModelAllowed, getFreshAvailMemMB } from '@/utils/devicePerf';
import { setKeepScreenOn } from '@/utils/keepScreenOn';
import type { ResponseQuality, ScanHistoryItem, ChatModelSize } from '@/types';

const { AssetPackModule } = NativeModules;

const STAGE_PROGRESS = {
    verify: 0.06,
    downloadScanStart: 0.08,
    downloadScanEnd: 0.33,
    downloadChatStart: 0.35,
    downloadChatEnd: 0.58,
    scanPrepareStart: 0.6,
    scanPrepareEnd: 0.8,
    chatPrepareStart: 0.82,
    chatPrepareEnd: 0.94,
    chatVerify: 0.97,
    ready: 1,
} as const;
const ASSET_PACK_STATUS_COMPLETED = 4;

type PackKey = 'scan' | 'chat';

type LoadingBootstrapError = Error & { code?: string };

const createLoadingError = (code: string, message: string): LoadingBootstrapError => {
    const error = new Error(message) as LoadingBootstrapError;
    error.code = code;
    return error;
};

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
        case 'DEBUG_PAYLOAD_MISSING':
            return t('loading.debugPayloadMissing');
        default:
            return t('loading.error');
    }
};

export function useLoadingBootstrap() {
    const navigation = useNavigation<any>();
    const { t } = useTranslation();
    const dispatch = useDispatch<AppDispatch>();

    const [statusText, setStatusText] = useState('');
    const [statusDetailText, setStatusDetailText] = useState('');
    const [statusPercent, setStatusPercent] = useState<number | null>(null);
    const [hasError, setHasError] = useState(false);
    const [displayProgress, setDisplayProgress] = useState(0);
    const progressAnim = useRef(new Animated.Value(0)).current;
    const downloadProgressRef = useRef(0);
    const hasStartedRef = useRef(false);
    const activeRunRef = useRef(0);
    const navigationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
        null,
    );
    const hasNavigatedRef = useRef(false);

    // Keep a ref to the latest t() so retry() always uses current translations
    // without needing t as a useCallback dependency (which would cause the startup
    // useEffect cleanup to fire mid-bootstrap and cancel navigation).
    const tRef = useRef(t);
    useEffect(() => { tRef.current = t; });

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

    const updateOverallProgress = useCallback(
        (progress: number, duration = 400) => {
            const bounded = Math.max(0, Math.min(1, progress));
            animateProgress(bounded, duration);
            setStatusPercent(Math.round(bounded * 100));
        },
        [animateProgress],
    );

    const updateStatus = useCallback(
        (
            text: string,
            options?: { detailText?: string },
        ) => {
            setStatusText(text);
            setStatusDetailText(options?.detailText ?? '');
        },
        [],
    );

    const autoSelectQuality = useCallback(async () => {
        try {
            const perf = await getDevicePerf();
            const recommended = (
                perf.allowedQualities.includes('quality')
                    ? 'quality'
                    : perf.allowedQualities.includes('balanced')
                        ? 'balanced'
                        : 'fast'
            ) as ResponseQuality;
            dispatch(setResponseQuality(recommended));
        } catch {
            // Keep current value.
        }
    }, [dispatch]);

    const navigateToMain = useCallback(() => {
        navigation.reset({
            index: 0,
            routes: [{ name: ScreenName.MAIN_TAB }],
        });
    }, [navigation]);

    const retry = useCallback(async () => {
        // Capture the latest translation function at call time.
        // Using tRef instead of a closure over t ensures this callback
        // does not re-create when i18n language changes, which would
        // otherwise cause the startup useEffect cleanup to increment
        // activeRunRef and silently block navigation.
        // eslint-disable-next-line @typescript-eslint/no-shadow
        const t = tRef.current;
        const runId = activeRunRef.current + 1;
        activeRunRef.current = runId;
        setHasError(false);
        downloadProgressRef.current = 0;
        progressAnim.setValue(0);
        setDisplayProgress(0);
        setStatusDetailText('');
        setStatusPercent(0);
        hasNavigatedRef.current = false;
        // Reset model availability so the UI never shows stale "ready" state
        // from a previous run (important after the user clears app data).
        dispatch(setModelAvailable(false));
        dispatch(setModelLoaded(false));

        if (navigationTimeoutRef.current) {
            clearTimeout(navigationTimeoutRef.current);
            navigationTimeoutRef.current = null;
        }

        const queryModelsStatus = async () => {
            try {
                return await AssetPackModule.getModelsStatus();
            } catch {
                return {
                    scanReady: false,
                    chatReady: false,
                    scanPackReady: false,
                    chatPackReady: false,
                };
            }
        };

        const getErrorCode = (error: unknown): string =>
            typeof error === 'object' && error && 'code' in error
                ? String((error as { code?: unknown }).code ?? '')
                : '';

        const isRecoverableAssetError = (error: unknown): boolean => {
            const code = getErrorCode(error);
            return [
                'NOT_READY',
                'DECRYPT_ERROR',
                'FETCH_ERROR',
                'FETCH_FAILED',
                'FETCH_STATE_ERROR',
                'STATUS_ERROR',
            ].includes(code);
        };

        try {
            const savedSettings = await loadPersistedSettings();
            const state = store.getState() as RootState;
            const perf = await getDevicePerf();
            // Always fetch fresh available RAM — the cached perf.availMemMB can be stale
            // if other apps consumed memory since the last read.
            const freshAvailMB = await getFreshAvailMemMB();
            const perfWithFreshAvail = { ...perf, availMemMB: freshAvailMB };
            const savedChatModel = state.settings.chatModel;
            const hasSavedChatModel = savedSettings?.chatModel != null;
            // Validate the saved model ID is a known variant;
            // old versions used different IDs (acnoryx_08b etc.) which
            // may still be in AsyncStorage if migration didn't run yet.
            const isValidModelId = (id: string): id is ChatModelSize =>
                id === 'acnoryx_fast' || id === 'acnoryx_standard' || id === 'acnoryx_max';
            const chatModel = !hasSavedChatModel || !isValidModelId(savedChatModel)
                ? 'acnoryx_fast'
                : isChatModelAllowed(savedChatModel, perfWithFreshAvail)
                    ? savedChatModel
                    : getFallbackChatModel(perfWithFreshAvail);
            const hasSavedResponseQuality = savedSettings?.responseQuality != null;

            if (chatModel !== savedChatModel) {
                store.dispatch({
                    type: 'settings/setChatModel',
                    payload: chatModel,
                });
            }

            updateStatus(t('loading.verifyingAiFiles'));
            updateOverallProgress(STAGE_PROGRESS.verify);

            let status: any = await queryModelsStatus();

            const emitter = new NativeEventEmitter(AssetPackModule);

            const fetchRequiredPacks = async (currentStatus: any) => {
                const needScanPack = !currentStatus.scanPackReady;
                const needChatPack = !currentStatus.chatPackReady;

                if (!needScanPack && !needChatPack) {
                    return currentStatus;
                }

                const packsToDownload: PackKey[] = [
                    ...(needScanPack ? ['scan' as const] : []),
                    ...(needChatPack ? ['chat' as const] : []),
                ];
                const packProgress: Record<
                    PackKey,
                    { progress: number; bytesDownloaded: number; totalBytes: number }
                > = {
                    scan: { progress: 0, bytesDownloaded: 0, totalBytes: 0 },
                    chat: { progress: 0, bytesDownloaded: 0, totalBytes: 0 },
                };

                const bothPacks = needScanPack && needChatPack;
                // When both packs download, split the bar into two visual
                // segments so the user sees a distinct phase for each model.
                const scanBarStart = STAGE_PROGRESS.downloadScanStart;
                const scanBarEnd = bothPacks
                    ? STAGE_PROGRESS.downloadScanEnd
                    : STAGE_PROGRESS.downloadChatEnd;
                const chatBarStart = bothPacks
                    ? STAGE_PROGRESS.downloadChatStart
                    : STAGE_PROGRESS.downloadScanStart;
                const chatBarEnd = STAGE_PROGRESS.downloadChatEnd;

                const updatePackDownloadProgress = () => {
                    const scanP = packProgress.scan.progress;
                    const chatP = packProgress.chat.progress;

                    if (needScanPack && scanP < 1) {
                        const barPos =
                            scanBarStart + scanP * (scanBarEnd - scanBarStart);
                        updateStatus(t('loading.downloadingScan'), {
                            detailText: `${t('loading.packScan')} ${Math.round(scanP * 100)}%`,
                        });
                        updateOverallProgress(
                            Math.max(downloadProgressRef.current, barPos),
                            200,
                        );
                        downloadProgressRef.current = Math.max(
                            downloadProgressRef.current,
                            barPos,
                        );
                    } else if (needChatPack && chatP < 1) {
                        const barPos =
                            chatBarStart + chatP * (chatBarEnd - chatBarStart);
                        updateStatus(t('loading.downloadingChat'), {
                            detailText: `${t('loading.packChat')} ${Math.round(chatP * 100)}%`,
                        });
                        updateOverallProgress(
                            Math.max(downloadProgressRef.current, barPos),
                            200,
                        );
                        downloadProgressRef.current = Math.max(
                            downloadProgressRef.current,
                            barPos,
                        );
                    } else {
                        const endPos = needChatPack ? chatBarEnd : scanBarEnd;
                        updateOverallProgress(endPos, 200);
                        downloadProgressRef.current = Math.max(
                            downloadProgressRef.current,
                            endPos,
                        );
                    }
                };

                updateStatus(
                    needScanPack
                        ? t('loading.downloadingScan')
                        : t('loading.downloadingChat'),
                    {
                        detailText: needScanPack
                            ? `${t('loading.packScan')} 0%`
                            : `${t('loading.packChat')} 0%`,
                    },
                );
                updateOverallProgress(STAGE_PROGRESS.downloadScanStart);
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
                    const eventProgress = Math.max(
                        event.progress ?? 0,
                        previousPack.progress,
                    );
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

                    updatePackDownloadProgress();
                });

                try {
                    await AssetPackModule.fetchModels();

                    // Verify packs are truly ready (Google Play may still
                    // be downloading in the background after fetchModels resolves,
                    // especially after the user clears app data).
                    let verifyStatus = await queryModelsStatus();
                    const allPacksReady = () =>
                        packsToDownload.every(pack =>
                            pack === 'scan'
                                ? verifyStatus.scanPackReady
                                : verifyStatus.chatPackReady,
                        );

                    if (!allPacksReady()) {
                        updateStatus(t('loading.downloadingPacks'));
                        const maxWaitMs = 10 * 60 * 1000;
                        const start = Date.now();
                        while (
                            runId === activeRunRef.current &&
                            !allPacksReady() &&
                            Date.now() - start < maxWaitMs
                        ) {
                            await new Promise(r => setTimeout(r, 2000));
                            if (runId !== activeRunRef.current) break;
                            verifyStatus = await queryModelsStatus();
                            // Update individual pack progress for those now ready
                            packsToDownload.forEach(pack => {
                                const ready =
                                    pack === 'scan'
                                        ? verifyStatus.scanPackReady
                                        : verifyStatus.chatPackReady;
                                if (ready && packProgress[pack].progress < 1) {
                                    packProgress[pack] = {
                                        ...packProgress[pack],
                                        progress: 1,
                                    };
                                }
                            });
                            updatePackDownloadProgress();
                        }
                    }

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
                    updatePackDownloadProgress();
                } finally {
                    dlSub.remove();
                }

                return queryModelsStatus();
            };

            const prepareScanModels = async () => {
                updateStatus(t('loading.decryptingScan'));
                updateOverallProgress(STAGE_PROGRESS.scanPrepareStart);
                const scanSub = emitter.addListener(
                    'ScanModelDecryptProgress',
                    event => {
                        const overallProgress: number = event.overallProgress ?? event.progress ?? 0;
                        const fileProgress: number = event.fileProgress ?? overallProgress;
                        const currentFile = String(event.file ?? '');
                        const currentLabel =
                            currentFile === 'model.onnx'
                                ? t('loading.scanDetection')
                                : currentFile === 'model.tflite'
                                    ? t('loading.scanClassification')
                                    : t('loading.packScan');
                        updateStatus(t('loading.decryptingScan'), {
                            detailText: `${currentLabel} ${Math.round(fileProgress * 100)}%`,
                        });
                        updateOverallProgress(
                            STAGE_PROGRESS.scanPrepareStart +
                            overallProgress *
                            (STAGE_PROGRESS.scanPrepareEnd -
                                STAGE_PROGRESS.scanPrepareStart),
                            100,
                        );
                    },
                );

                try {
                    await AssetPackModule.prepareScanModels();
                } finally {
                    scanSub.remove();
                }
            };

            const prepareChatModelFile = async () => {
                updateStatus(t('loading.decryptingChat'));
                updateOverallProgress(STAGE_PROGRESS.chatPrepareStart);
                const chatSub = emitter.addListener(
                    'ChatModelDecryptProgress',
                    event => {
                        const progress: number = event.progress ?? 0;
                        updateStatus(t('loading.decryptingChat'), {
                            detailText: `${t('loading.packChat')} ${Math.round(
                                progress * 100,
                            )}%`,
                        });
                        updateOverallProgress(
                            STAGE_PROGRESS.chatPrepareStart +
                            progress *
                            (STAGE_PROGRESS.chatPrepareEnd -
                                STAGE_PROGRESS.chatPrepareStart),
                            100,
                        );
                    },
                );

                try {
                    return await AssetPackModule.prepareChatModel();
                } finally {
                    chatSub.remove();
                }
            };

            if (__DEV__) {
                if (!status.scanPackReady) {
                    throw createLoadingError(
                        'DEBUG_PAYLOAD_MISSING',
                        'Debug encrypted scan payload is missing',
                    );
                }

                if (!status.chatPackReady && !status.chatReady) {
                    throw createLoadingError(
                        'DEBUG_PAYLOAD_MISSING',
                        'Debug encrypted chat payload is missing',
                    );
                }

                if (!status.scanReady) {
                    await prepareScanModels();
                    status = await queryModelsStatus();
                }

                if (!status.chatReady) {
                    updateStatus(t('loading.checkingModels'));
                    await prepareChatModelFile();
                    status = await queryModelsStatus();
                }
            } else {
                status = await fetchRequiredPacks(status);

                if (!status.scanReady) {
                    try {
                        await prepareScanModels();
                    } catch (scanErr) {
                        if (!isRecoverableAssetError(scanErr)) {
                            throw scanErr;
                        }
                        updateStatus(t('loading.restoringAiData'));
                        updateOverallProgress(STAGE_PROGRESS.downloadScanStart);
                        status = await fetchRequiredPacks(await queryModelsStatus());
                        await prepareScanModels();
                    }
                }

                status = await queryModelsStatus();

                if (!status.chatReady) {
                    try {
                        await prepareChatModelFile();
                    } catch (chatErr) {
                        if (!isRecoverableAssetError(chatErr)) {
                            throw chatErr;
                        }
                        updateStatus(t('loading.restoringAiData'));
                        updateOverallProgress(STAGE_PROGRESS.chatPrepareStart);
                        status = await fetchRequiredPacks(await queryModelsStatus());
                        await prepareChatModelFile();
                    }
                }
            }

            status = await queryModelsStatus();
            if (!status.scanReady && !__DEV__) {
                updateStatus(t('loading.retryingRecovery'));
                status = await fetchRequiredPacks(await queryModelsStatus());
                await prepareScanModels();
                status = await queryModelsStatus();
            }
            if (!status.scanReady) {
                throw new Error('Scan model files are not ready');
            }

            updateStatus(t('loading.checkingChatModel'));
            updateOverallProgress(STAGE_PROGRESS.chatVerify);

            // Always verify the install-time fallback model is ready.
            const DEFAULT_CHAT_MODEL: ChatModelSize = 'acnoryx_fast';
            let resolvedChatModel: ChatModelSize = DEFAULT_CHAT_MODEL;

            try {
                let defaultAvailable = await checkModelFile(DEFAULT_CHAT_MODEL);

                if (!defaultAvailable && !__DEV__) {
                    updateStatus(t('loading.restoringAiData'));
                    status = await fetchRequiredPacks(await queryModelsStatus());
                    await prepareChatModelFile();
                    defaultAvailable = await checkModelFile(DEFAULT_CHAT_MODEL);
                }

                dispatch(setModelAvailable(defaultAvailable));
                dispatch(setModelLoaded(defaultAvailable));
                if (!defaultAvailable && __DEV__) {
                    throw createLoadingError(
                        'DEBUG_PAYLOAD_MISSING',
                        'Debug chat payload did not produce a readable model file',
                    );
                }
                if (!defaultAvailable && !__DEV__) {
                    throw new Error('Chat model not available');
                }

                // If user selected a non-default variant and it is already on
                // disk, use it; otherwise silently fall back to the default.
                // For returning users who explicitly chose a variant, keep their
                // preference in Redux so Settings still shows their choice.
                // For NEW users whose variant was auto-selected (no saved
                // preference), update Redux to match the actual loaded model
                // so Settings accurately reflects what's running.
                else if (chatModel !== DEFAULT_CHAT_MODEL) {
                    const variantAvailable = await checkModelFile(chatModel);
                    if (variantAvailable) {
                        resolvedChatModel = chatModel;
                    } else if (!hasSavedChatModel) {
                        store.dispatch({
                            type: 'settings/setChatModel',
                            payload: DEFAULT_CHAT_MODEL,
                        });
                    }
                }
            } catch {
                dispatch(setModelAvailable(false));
                dispatch(setModelLoaded(false));
                throw __DEV__
                    ? createLoadingError(
                        'DEBUG_PAYLOAD_MISSING',
                        'Debug chat payload bootstrap failed',
                    )
                    : new Error('Chat model bootstrap failed');
            }

            if (!hasSavedResponseQuality) {
                await autoSelectQuality();
            }

            // ── Pre-fetch: load chat model into memory and fire LLM ──
            // requests early so results are ready when the user enters
            // Home / Chat screens.
            const currentState = store.getState() as RootState;
            const lang = currentState.settings.language;

            try {
                updateStatus(t('loading.loadingChatModel'));
                const chatReady = await initChat(resolvedChatModel, { profile: 'chat' });
                dispatch(setModelLoaded(chatReady));

                if (chatReady && runId === activeRunRef.current) {
                    // Load scan history into Redux early
                    const historyItems = await scanStorage.getHistory();
                    dispatch(setHistory(historyItems));

                    // Priority 1: always pre-generate the Home greeting subtitle.
                    generateHomeSubtitle(lang)
                        .promise.then(text => setCachedSubtitle(text))
                        .catch(() => { });

                    // Priority 2a: recent history exists → pre-generate Home trend summary card.
                    // Priority 2b: no history yet → pre-generate Chat dynamic questions instead.
                    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
                    const recentItems = (historyItems as ScanHistoryItem[]).filter(
                        item => item.timestamp >= thirtyDaysAgo,
                    );
                    if (recentItems.length > 0) {
                        const summaryItems = recentItems.slice(0, 10);
                        const summaryInput =
                            `${summaryItems.length} ${lang === 'vi' ? 'lần quét trong 30 ngày' : 'scans in 30 days'}. ` +
                            summaryItems
                                .map(
                                    (item, i) =>
                                        `${lang === 'vi' ? 'Lần' : 'Scan'} ${i + 1}: ${t(`acneTypes.${item.topAcneType}`)} ${item.topAcnePercent}%`,
                                )
                                .join('. ') +
                            '.';
                        // Signature must cover ALL recent items (not just the first 10)
                        // to match the signature computed by useHomeInsights.
                        const historySignature = JSON.stringify(
                            recentItems.map((item: ScanHistoryItem) => [
                                item.id, item.timestamp, item.topAcneType, item.topAcnePercent,
                            ]),
                        );
                        generateHistorySummary(summaryInput, lang)
                            .promise.then(text => setCachedHistorySummary(text, historySignature))
                            .catch(() => { });
                    } else {
                        generateDynamicQuestions(lang)
                            .promise.then(qs => setCachedDynamicQuestions(qs))
                            .catch(() => { });
                    }
                }
            } catch {
                // Non-fatal: model will be loaded later by the screens
            }

            updateOverallProgress(STAGE_PROGRESS.ready);
            updateStatus(t('loading.ready'));

            navigationTimeoutRef.current = setTimeout(() => {
                if (activeRunRef.current !== runId || hasNavigatedRef.current) {
                    return;
                }
                hasNavigatedRef.current = true;
                navigateToMain();
            }, 300);
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            console.error('[LoadingScreen] loadAllModels failed:', message);
            updateStatus(getLoadingErrorMessage(error, t));
            setHasError(true);
        }
    }, [
        animateProgress,
        updateOverallProgress,
        autoSelectQuality,
        dispatch,
        navigateToMain,
        progressAnim,
        // t is intentionally omitted: accessed via tRef.current inside retry()
        // so that retry() remains stable across i18n language changes.
        updateStatus,
    ]);

    useEffect(() => {
        if (hasStartedRef.current) {
            return;
        }
        hasStartedRef.current = true;
        setKeepScreenOn(true);
        retry();

        return () => {
            setKeepScreenOn(false);
            activeRunRef.current += 1;
            if (navigationTimeoutRef.current) {
                clearTimeout(navigationTimeoutRef.current);
                navigationTimeoutRef.current = null;
            }
        };
    }, [retry]);

    return {
        displayProgress,
        hasError,
        progressWidth: progressAnim.interpolate({
            inputRange: [0, 1],
            outputRange: ['0%', '100%'],
        }),
        retry,
        statusDetailText,
        statusPercent,
        statusText,
    };
}
