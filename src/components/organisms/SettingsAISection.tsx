import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { ChevronDown, ChevronUp, Check, Lock } from 'lucide-react-native';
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
} from '@/store/slices/settingsSlice';
import { ResponseQuality } from '@/types';
import { getDevicePerf, type DevicePerfConfig } from '@/utils/devicePerf';
import { AI_VERSIONS } from '@/configs/version';

const qualityKeys: ResponseQuality[] = ['fast', 'balanced', 'quality'];

const SettingsAISection = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch<AppDispatch>();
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

  const [qualityPickerOpen, setQualityPickerOpen] = useState(false);
  const [perf, setPerf] = useState<DevicePerfConfig | null>(null);

  useEffect(() => {
    getDevicePerf().then(setPerf);
  }, []);

  const allowed = perf?.allowedQualities ?? qualityKeys;

  const currentQualityKey =
    responseQuality.charAt(0).toUpperCase() + responseQuality.slice(1);

  const tierLabel = useCallback(
    (p: DevicePerfConfig | null) => {
      if (!p) return '...';
      switch (p.tier) {
        case 'low':
          return t('settings.deviceTierLow');
        case 'mid':
          return t('settings.deviceTierMid');
        case 'high':
          return t('settings.deviceTierHigh');
        case 'ultra':
          return t('settings.deviceTierUltra');
      }
    },
    [t],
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

      {/* Chat Model Version (read-only) */}
      <SettingsRow
        label={t('settings.chatModelVersion')}
        value={AI_VERSIONS.chat}
        noBorder
      />

      {/* Response Quality Picker */}
      <View style={styles.row}>
        <TouchableOpacity
          style={styles.dropdownTrigger}
          onPress={() => setQualityPickerOpen(!qualityPickerOpen)}
          activeOpacity={0.7}>
          <View style={styles.flex1}>
            <Text style={styles.label}>{t('settings.responseQuality')}</Text>
            <Text style={[styles.dropdownValue, { color: colors.primary }]}>
              {t(`settings.quality${currentQualityKey}` as any)}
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
                          {t(`settings.quality${keyLabel}` as any)}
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
                          : t(`settings.quality${keyLabel}Desc` as any)}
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
        <Text style={styles.desc}>{t('settings.responseQualityDesc')}</Text>
      </View>

      {/* Device Performance (read-only) */}
      <View style={styles.row}>
        <View style={styles.deviceRow}>
          <Text style={styles.label}>{t('settings.deviceTier')}</Text>
          {perf ? (
            <Text style={[styles.deviceValue, { color: colors.primary }]}>
              {tierLabel(perf)}
            </Text>
          ) : (
            <ActivityIndicator size="small" color={colors.primary} />
          )}
        </View>
        {perf && (
          <Text style={styles.desc}>
            {Math.round(perf.totalMemMB / 1024)} GB RAM · {perf.cpuCores}{' '}
            {t('settings.cpuCores')} · {perf.nThreads} {t('settings.aiThreads')}
          </Text>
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
