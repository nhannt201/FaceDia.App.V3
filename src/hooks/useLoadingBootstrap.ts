import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, NativeEventEmitter, NativeModules } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useDispatch } from 'react-redux';
import { ScreenName } from '@/navigation/ScreenName';
import { initModels } from '@/services/mlService';
import {
  initChat,
  isModelAvailable as checkModelFile,
} from '@/services/chatService';
import { setModelAvailable, setModelLoaded } from '@/store/slices/chatSlice';
import { setResponseQuality } from '@/store/slices/settingsSlice';
import {
  AppDispatch,
  loadPersistedSettings,
  RootState,
  store,
} from '@/store/store';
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

export function useLoadingBootstrap() {
  const navigation = useNavigation<any>();
  const { t } = useTranslation();
  const dispatch = useDispatch<AppDispatch>();

  const [statusText, setStatusText] = useState('');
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
    const runId = activeRunRef.current + 1;
    activeRunRef.current = runId;
    setHasError(false);
    downloadProgressRef.current = 0;
    progressAnim.setValue(0);
    setDisplayProgress(0);
    hasNavigatedRef.current = false;

    if (navigationTimeoutRef.current) {
      clearTimeout(navigationTimeoutRef.current);
      navigationTimeoutRef.current = null;
    }

    let scanModelsOk = false;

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
      const chatModel = state.settings.chatModel;
      const hasSavedResponseQuality = savedSettings?.responseQuality != null;

      setStatusText(t('loading.verifyingAiFiles'));
      animateProgress(0.05);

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
            DOWNLOAD_PROGRESS_START + combinedProgress * DOWNLOAD_PROGRESS_SPAN,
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
        } finally {
          dlSub.remove();
        }

        return queryModelsStatus();
      };

      const prepareScanModels = async () => {
        setStatusText(t('loading.decryptingScan'));
        animateProgress(0.48);
        const scanSub = emitter.addListener(
          'ScanModelDecryptProgress',
          event => {
            const progress: number = event.progress ?? 0;
            animateProgress(0.48 + progress * 0.12, 100);
          },
        );

        try {
          await AssetPackModule.prepareScanModels();
        } finally {
          scanSub.remove();
        }
      };

      const prepareChatModelFile = async () => {
        setStatusText(t('loading.decryptingChat'));
        animateProgress(0.62);
        const chatSub = emitter.addListener(
          'ChatModelDecryptProgress',
          event => {
            const progress: number = event.progress ?? 0;
            animateProgress(0.62 + progress * 0.1, 100);
          },
        );

        try {
          return await AssetPackModule.prepareChatModel();
        } finally {
          chatSub.remove();
        }
      };

      if (__DEV__) {
        if (!status.chatReady) {
          setStatusText(t('loading.checkingModels'));
          try {
            await AssetPackModule.prepareChatModel();
          } catch {
            // Non-fatal.
          }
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
            setStatusText(t('loading.restoringAiData'));
            animateProgress(0.42);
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
            setStatusText(t('loading.restoringAiData'));
            animateProgress(0.58);
            status = await fetchRequiredPacks(await queryModelsStatus());
            await prepareChatModelFile();
          }
        }
      }

      setStatusText(t('loading.loadingScanModels'));
      animateProgress(0.74);
      scanModelsOk = await initModels();
      if (!scanModelsOk && !__DEV__) {
        setStatusText(t('loading.retryingRecovery'));
        status = await fetchRequiredPacks(await queryModelsStatus());
        await prepareScanModels();
        scanModelsOk = await initModels();
      }
      if (!scanModelsOk) {
        throw new Error('Scan models failed to load');
      }

      setStatusText(t('loading.loadingChatModel'));
      animateProgress(0.88);

      try {
        let chatAvailable = await checkModelFile(chatModel);

        if (!chatAvailable && !__DEV__) {
          setStatusText(t('loading.restoringAiData'));
          status = await fetchRequiredPacks(await queryModelsStatus());
          await prepareChatModelFile();
          chatAvailable = await checkModelFile(chatModel);
        }

        dispatch(setModelAvailable(chatAvailable));
        if (chatAvailable) {
          const loaded = await initChat(chatModel);
          if (!loaded && !__DEV__) {
            setStatusText(t('loading.retryingRecovery'));
            status = await fetchRequiredPacks(await queryModelsStatus());
            await prepareChatModelFile();
            const recoveredAvailable = await checkModelFile(chatModel);
            dispatch(setModelAvailable(recoveredAvailable));
            const recoveredLoaded = recoveredAvailable
              ? await initChat(chatModel)
              : false;
            dispatch(setModelLoaded(recoveredLoaded));
            if (!recoveredLoaded) {
              throw new Error('Chat model failed to load');
            }
          } else {
            dispatch(setModelLoaded(loaded));
          }
        } else if (!__DEV__) {
          throw new Error('Chat model not available');
        } else {
          dispatch(setModelLoaded(false));
        }
      } catch {
        dispatch(setModelAvailable(false));
        dispatch(setModelLoaded(false));
        if (!__DEV__) {
          throw new Error('Chat model bootstrap failed');
        }
      }

      if (!hasSavedResponseQuality) {
        await autoSelectQuality();
      }

      animateProgress(1.0);
      setStatusText(t('loading.ready'));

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
      setStatusText(getLoadingErrorMessage(error, t));
      setHasError(true);
    }
  }, [
    animateProgress,
    autoSelectQuality,
    dispatch,
    navigateToMain,
    progressAnim,
    t,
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
    statusText,
  };
}
