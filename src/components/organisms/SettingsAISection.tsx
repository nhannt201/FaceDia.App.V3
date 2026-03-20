import React, {
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  NativeEventEmitter,
  NativeModules,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import {
  ChevronDown,
  ChevronUp,
  Check,
  Lock,
  Download,
} from 'lucide-react-native';
import { useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing } from '@/theme/spacing';
import { SettingsRow } from '@/components';
import { AppDispatch, RootState } from '@/store/store';
import {
  setAiEvalEnabled,
  setReasoningEnabled,
  setResponseQuality,
  setChatModel,
} from '@/store/slices/settingsSlice';
import { setModelAvailable, setModelLoaded } from '@/store/slices/chatSlice';
import { ResponseQuality, ChatModelSize } from '@/types';
import {
  getChatVariantStatuses,
  downloadAndPrepareChatVariant,
} from '@/services/modelManager';
import {
  getDevicePerf,
  isChatModelAllowed,
  type DevicePerfConfig,
  getFreshAvailMemMB,
} from '@/utils/devicePerf';
import { ScreenName } from '@/navigation/ScreenName';

const { AssetPackModule } = NativeModules;

const qualityKeys: ResponseQuality[] = ['fast', 'balanced', 'quality'];
// Ordered from smallest to largest.
const modelSizeOrder: ChatModelSize[] = [
  'acnoryx_fast',
  'acnoryx_standard',
  'acnoryx_max',
];

// Desc i18n key per variant (avoids brittle string manipulation)
const MODEL_LABEL_I18N: Record<ChatModelSize, string> = {
  acnoryx_fast: 'settings.modelFast',
  acnoryx_standard: 'settings.modelStandard',
  acnoryx_max: 'settings.modelMax',
};
const MODEL_DESC_I18N: Record<ChatModelSize, string> = {
  acnoryx_fast: 'settings.modelFastDesc',
  acnoryx_standard: 'settings.modelStandardDesc',
  acnoryx_max: 'settings.modelMaxDesc',
};

const DOWNLOADING_VARIANT_KEY = '@acnoryx_downloading_variant';

const SettingsAISection = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch<AppDispatch>();
  const navigation = useNavigation<any>();
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const aiEvalEnabled = useSelector(
    (state: RootState) => state.settings.aiEvalEnabled,
  );
  const responseQuality = useSelector(
    (state: RootState) => state.settings.responseQuality,
  );
  const reasoningEnabled = useSelector(
    (state: RootState) => state.settings.reasoningEnabled,
  );
  const chatModel = useSelector((state: RootState) => state.settings.chatModel);

  const [qualityPickerOpen, setQualityPickerOpen] = useState(false);
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  const [perf, setPerf] = useState<DevicePerfConfig | null>(null);
  // null = not yet fetched; avoid locking all models before the async read completes.
  const [availMemMB, setAvailMemMB] = useState<number | null>(null);
  const [variantStatuses, setVariantStatuses] = useState<
    Partial<Record<ChatModelSize, boolean>>
  >({});
  const [downloadingSize, setDownloadingSize] = useState<ChatModelSize | null>(
    null,
  );
  const [downloadPhase, setDownloadPhase] = useState<
    'download' | 'decrypt' | null
  >(null);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const cancelDownloadRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    getDevicePerf().then(setPerf);
  }, []);

  // Fetch current free RAM separately — available memory changes as other
  // apps run, so we always re-query it fresh (not rely on the cached tier config).
  useEffect(() => {
    getFreshAvailMemMB().then(setAvailMemMB);
  }, []);

  // Auto-downgrade selected model when current free RAM is insufficient.
  // e.g. user picked acnoryx_max earlier but now other apps consumed memory.
  useEffect(() => {
    if (availMemMB === null) return; // not loaded yet
    if (!isChatModelAllowed(chatModel, { availMemMB })) {
      const fallback: ChatModelSize = isChatModelAllowed('acnoryx_standard', {
        availMemMB,
      })
        ? 'acnoryx_standard'
        : 'acnoryx_fast';
      dispatch(setChatModel(fallback));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [availMemMB]);

  const loadVariantStatuses = useCallback(async () => {
    try {
      const statuses = await getChatVariantStatuses();
      setVariantStatuses(statuses);
    } catch {
      // ignored
    }
  }, []);

  useEffect(() => {
    loadVariantStatuses();
  }, [loadVariantStatuses]);

  // Resume an interrupted download that was in progress before the app restarted
  useEffect(() => {
    AsyncStorage.getItem(DOWNLOADING_VARIANT_KEY)
      .then(saved => {
        if (!saved) return;
        const size = saved as ChatModelSize;
        setDownloadingSize(size);
        setDownloadPhase('download');
        setDownloadProgress(0);
        const { promise, cancel } = downloadAndPrepareChatVariant(size, p => {
          setDownloadPhase(p.phase);
          setDownloadProgress(p.progress);
        });
        cancelDownloadRef.current = cancel;
        promise
          .then(path => {
            if (path) {
              setVariantStatuses(prev => ({ ...prev, [size]: true }));
              applyModelChange(size);
            }
          })
          .catch(() => {})
          .finally(() => {
            AsyncStorage.removeItem(DOWNLOADING_VARIANT_KEY);
            setDownloadingSize(null);
            setDownloadPhase(null);
            setDownloadProgress(0);
            cancelDownloadRef.current = null;
          });
      })
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!downloadingSize) return;
    const emitter = new NativeEventEmitter(AssetPackModule);
    const sub = emitter.addListener(
      'AssetPackProgress',
      (event: { packName?: string; progress?: number }) => {
        const packName = event.packName ?? '';
        const isOurPack =
          (downloadingSize === 'acnoryx_standard' &&
            packName.includes('standard')) ||
          (downloadingSize === 'acnoryx_max' && packName.includes('max'));
        if (isOurPack && typeof event.progress === 'number') {
          setDownloadPhase('download');
          setDownloadProgress(event.progress);
        }
      },
    );
    return () => sub.remove();
  }, [downloadingSize]);

  const allowed = perf?.allowedQualities ?? qualityKeys;
  const currentQualityKey =
    responseQuality.charAt(0).toUpperCase() + responseQuality.slice(1);

  const modelSummaryLabel = useCallback(
    (size: ChatModelSize) => t(MODEL_LABEL_I18N[size]),
    [t],
  );

  const modelDescriptionLabel = useCallback(
    (size: ChatModelSize) => t(MODEL_DESC_I18N[size]),
    [t],
  );

  const isModelOptionAllowed = useCallback(
    (size: ChatModelSize) => {
      // While the RAM value is still loading, don't lock anything.
      if (availMemMB === null) return true;
      return isChatModelAllowed(size, { availMemMB });
    },
    [availMemMB],
  );

  const applyModelChange = useCallback(
    (size: ChatModelSize) => {
      if (size === chatModel) {
        return;
      }

      dispatch(setChatModel(size));
      dispatch(setModelAvailable(false));
      dispatch(setModelLoaded(false));
      navigation.reset({
        index: 0,
        routes: [{ name: ScreenName.LOADING }],
      });
    },
    [chatModel, dispatch, navigation],
  );

  const handleModelSelect = useCallback(
    async (size: ChatModelSize) => {
      if (downloadingSize) return; // block while downloading
      if (!isModelOptionAllowed(size)) return;
      setModelPickerOpen(false);
      if (size === chatModel) return;

      // In dev mode, all variants are pushed via adb — no download needed.
      const isInstalled =
        __DEV__ || (variantStatuses[size] ?? size === 'acnoryx_fast');

      if (!isInstalled) {
        // Start background download
        setDownloadingSize(size);
        setDownloadPhase('download');
        setDownloadProgress(0);
        await AsyncStorage.setItem(DOWNLOADING_VARIANT_KEY, size);

        const { promise, cancel } = downloadAndPrepareChatVariant(size, p => {
          setDownloadPhase(p.phase);
          setDownloadProgress(p.progress);
        });
        cancelDownloadRef.current = cancel;
        let shouldApplyModel = false;

        try {
          const path = await promise;
          if (path) {
            setVariantStatuses(prev => ({ ...prev, [size]: true }));
            shouldApplyModel = true;
          } else {
            Alert.alert(t('common.error'), t('settings.modelDownloadFailed'));
          }
        } catch {
          Alert.alert(t('common.error'), t('settings.modelDownloadFailed'));
        } finally {
          await AsyncStorage.removeItem(DOWNLOADING_VARIANT_KEY);
          setDownloadingSize(null);
          setDownloadPhase(null);
          setDownloadProgress(0);
          cancelDownloadRef.current = null;
        }

        if (shouldApplyModel) {
          applyModelChange(size);
        }
      } else {
        applyModelChange(size);
      }
    },
    [
      downloadingSize,
      isModelOptionAllowed,
      variantStatuses,
      chatModel,
      t,
      applyModelChange,
    ],
  );

  return (
    <>
      <SettingsRow
        label={t('settings.aiEval')}
        value={aiEvalEnabled ? t('settings.on') : t('settings.off')}
        onPress={() => dispatch(setAiEvalEnabled(!aiEvalEnabled))}
      />

      <SettingsRow
        label={t('settings.reasoning')}
        value={reasoningEnabled ? t('settings.on') : t('settings.off')}
        onPress={() => dispatch(setReasoningEnabled(!reasoningEnabled))}
      />

      {/* â”€â”€ Chat Model Quality Picker â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <View style={styles.row}>
        <TouchableOpacity
          style={styles.dropdownTrigger}
          onPress={() =>
            !downloadingSize && setModelPickerOpen(!modelPickerOpen)
          }
          activeOpacity={downloadingSize ? 1 : 0.7}>
          <View style={styles.flex1}>
            <Text style={styles.label}>{t('settings.chatModelQuality')}</Text>
            <Text style={[styles.dropdownValue, { color: colors.primary }]}>
              {modelSummaryLabel(chatModel)}
            </Text>
            <Text style={styles.dropdownHint}>
              {modelDescriptionLabel(chatModel)}
            </Text>
          </View>
          {downloadingSize ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : modelPickerOpen ? (
            <ChevronUp size={20} color={colors.textHint} strokeWidth={2} />
          ) : (
            <ChevronDown size={20} color={colors.textHint} strokeWidth={2} />
          )}
        </TouchableOpacity>

        {modelPickerOpen && (
          <View style={styles.list}>
            {modelSizeOrder.map(size => {
              const isActive = chatModel === size;
              const installed =
                __DEV__ || (variantStatuses[size] ?? size === 'acnoryx_fast');
              const isDownloading = downloadingSize === size;
              const isAllowedModel = isModelOptionAllowed(size);
              return (
                <TouchableOpacity
                  key={size}
                  onPress={() => handleModelSelect(size)}
                  disabled={!!downloadingSize || !isAllowedModel}
                  style={[
                    styles.option,
                    isActive && {
                      backgroundColor: colors.primaryLight,
                      borderColor: colors.primary,
                    },
                    !isAllowedModel && styles.optionDisabled,
                    !!downloadingSize &&
                      !isDownloading &&
                      styles.optionDisabled,
                  ]}>
                  <View style={styles.optionInfo}>
                    <View style={styles.flex1}>
                      <View style={styles.optionLabelRow}>
                        <Text
                          style={[
                            styles.optionLabel,
                            {
                              color: isActive
                                ? colors.primary
                                : colors.textPrimary,
                            },
                          ]}>
                          {modelSummaryLabel(size)}
                        </Text>
                        {!isAllowedModel && (
                          <Lock
                            size={13}
                            color={colors.textHint}
                            strokeWidth={2}
                            style={{ marginLeft: 4 }}
                          />
                        )}
                      </View>
                      <Text
                        style={[
                          styles.optionDesc,
                          {
                            color: !isAllowedModel
                              ? colors.textHint
                              : isActive
                                ? colors.primary
                                : colors.textHint,
                          },
                        ]}>
                        {!isAllowedModel
                          ? t('settings.modelNeedMoreRAM')
                          : modelDescriptionLabel(size)}
                      </Text>
                    </View>
                    {isActive && installed && (
                      <Check
                        size={18}
                        color={colors.primary}
                        strokeWidth={2.5}
                      />
                    )}
                    {!isAllowedModel && !isDownloading
                      ? null
                      : !installed &&
                        !isDownloading && (
                          <Download
                            size={16}
                            color={colors.textHint}
                            strokeWidth={2}
                          />
                        )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
        {downloadingSize && (
          <View style={styles.downloadProgressWrapper}>
            <Text style={styles.downloadProgressLabel}>
              {downloadPhase === 'decrypt'
                ? t('settings.modelDecrypting')
                : t('settings.modelDownloading')}{' '}
              {Math.round(downloadProgress * 100)}%
            </Text>
            <View style={styles.progressBar}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width:
                      `${Math.round(downloadProgress * 100)}%` as `${number}%`,
                    backgroundColor: colors.primary,
                  },
                ]}
              />
            </View>
          </View>
        )}
      </View>

      {/* ─── Response Quality Picker ────────────────────────────────────────── */}
      <View style={styles.row}>
        <TouchableOpacity
          style={styles.dropdownTrigger}
          onPress={() => setQualityPickerOpen(!qualityPickerOpen)}
          activeOpacity={0.7}>
          <View style={styles.flex1}>
            <Text style={styles.label}>{t('settings.responseQuality')}</Text>
            <Text style={[styles.dropdownValue, { color: colors.primary }]}>
              {t(`settings.quality${currentQualityKey}`)}
            </Text>
          </View>
          {qualityPickerOpen ? (
            <ChevronUp size={20} color={colors.textHint} strokeWidth={2} />
          ) : (
            <ChevronDown size={20} color={colors.textHint} strokeWidth={2} />
          )}
        </TouchableOpacity>
        {qualityPickerOpen && (
          <View style={styles.list}>
            {qualityKeys.map(key => {
              const isActive = responseQuality === key;
              const isAllowed = allowed.includes(key);
              const keyLabel = key.charAt(0).toUpperCase() + key.slice(1);
              return (
                <TouchableOpacity
                  key={key}
                  onPress={() => {
                    if (!isAllowed) return;
                    dispatch(setResponseQuality(key));
                    setQualityPickerOpen(false);
                  }}
                  disabled={!isAllowed}
                  style={[
                    styles.option,
                    isActive && {
                      backgroundColor: colors.primaryLight,
                      borderColor: colors.primary,
                    },
                    !isAllowed && styles.optionDisabled,
                  ]}>
                  <View style={styles.optionInfo}>
                    <View style={styles.flex1}>
                      <View style={styles.optionLabelRow}>
                        <Text
                          style={[
                            styles.optionLabel,
                            {
                              color: !isAllowed
                                ? colors.textHint
                                : isActive
                                  ? colors.primary
                                  : colors.textPrimary,
                            },
                          ]}>
                          {t(`settings.quality${keyLabel}`)}
                        </Text>
                        {!isAllowed && (
                          <Lock
                            size={13}
                            color={colors.textHint}
                            strokeWidth={2}
                            style={{ marginLeft: 4 }}
                          />
                        )}
                      </View>
                      <Text
                        style={[
                          styles.optionDesc,
                          {
                            color: !isAllowed
                              ? colors.textHint
                              : isActive
                                ? colors.primary
                                : colors.textHint,
                          },
                        ]}>
                        {!isAllowed
                          ? t('settings.qualityNeedMoreRAM')
                          : t(`settings.quality${keyLabel}Desc`)}
                      </Text>
                    </View>
                    {isActive && isAllowed && (
                      <Check
                        size={18}
                        color={colors.primary}
                        strokeWidth={2.5}
                      />
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>
    </>
  );
};

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: {
      paddingHorizontal: Spacing.lg,
      paddingVertical: Spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.divider,
    },
    dropdownTrigger: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    flex1: {
      flex: 1,
    },
    label: {
      ...Typography.bodyMedium,
      color: colors.textPrimary,
    },
    dropdownValue: {
      ...Typography.caption,
      marginTop: 2,
    },
    dropdownHint: {
      ...Typography.small,
      color: colors.textHint,
      marginTop: 2,
    },
    list: {
      marginTop: Spacing.sm,
      gap: Spacing.xs,
    },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: Spacing.sm,
      paddingHorizontal: Spacing.md,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
    },
    optionDisabled: {
      opacity: 0.5,
    },
    optionInfo: {
      flex: 1,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    optionLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    optionLabel: {
      ...Typography.captionMedium,
      fontWeight: '600',
    },
    optionDesc: {
      ...Typography.small,
      marginTop: 2,
    },
    optionStatusLabel: {
      ...Typography.small,
      marginTop: 2,
      fontStyle: 'italic',
    },
    progressBar: {
      height: 3,
      borderRadius: 2,
      backgroundColor: '#e0e0e0',
      marginTop: 4,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      borderRadius: 2,
    },
    downloadProgressWrapper: {
      marginTop: Spacing.sm,
    },
    downloadProgressLabel: {
      ...Typography.small,
      color: colors.textSecondary,
      marginBottom: 4,
    },
    desc: {
      ...Typography.small,
      color: colors.textHint,
      marginTop: Spacing.sm,
    },
    deviceRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    deviceValue: {
      ...Typography.captionMedium,
      fontWeight: '700',
    },
  });

export default SettingsAISection;
