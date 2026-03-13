import React, {
  useMemo,
  useState,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  Dimensions,
  Modal,
  ActivityIndicator,
  PanResponder,
  GestureResponderEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  AlertTriangle,
  CheckCircle,
  X,
  Search,
} from 'lucide-react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, BorderRadius, Shadow } from '@/theme/spacing';
import { Card, AppButton, DisclaimerBanner } from '@/components';
import { ScreenName } from '@/navigation/ScreenName';
import { clearChat } from '@/store/slices/chatSlice';
import { AppDispatch, RootState } from '@/store/store';
import { ScanResult, ClassificationResult, DetectionDetail } from '@/types';
import { initChat, sendMessage, llmQueue } from '@/services/chatService';
import {
  buildScanOverviewMessage,
  buildZoneEvalMessage,
} from '@/configs/prompts';
import { setKeepScreenOn } from '@/utils/keepScreenOn';

const acneTypeColors: Record<string, string> = {
  blackhead: '#374151',
  whitehead: '#D1D5DB',
  papule: '#EF4444',
  pustule: '#F59E0B',
  nodule: '#92400E',
  cyst: '#7C3AED',
  darkSpot: '#6B7280',
  milia: '#60A5FA',
  scar: '#3B82F6',
};

const hasMeaningfulAiText = (text: string): boolean =>
  text.replace(/\s+/g, ' ').trim().length >= 12;

const ResultScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<StackNavigationProp<any>>();
  const route = useRoute();
  const { t } = useTranslation();
  const dispatch = useDispatch<AppDispatch>();
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const result = (route.params as any)?.result as ScanResult;

  const aiEvalEnabled = useSelector((s: RootState) => s.settings.aiEvalEnabled);
  const isModelLoaded = useSelector((s: RootState) => s.chat.isModelLoaded);
  const chatModel = useSelector((s: RootState) => s.settings.chatModel);
  const language = useSelector((s: RootState) => s.settings.language);
  const responseQuality = useSelector(
    (s: RootState) => s.settings.responseQuality,
  );
  const reasoningEnabled = useSelector(
    (s: RootState) => s.settings.reasoningEnabled,
  );

  const hasAcne = result?.average?.length > 0;
  const [showOverlay, setShowOverlay] = useState(true);
  const [selectedDetection, setSelectedDetection] =
    useState<DetectionDetail | null>(null);
  const [imageLayout, setImageLayout] = useState({ width: 0, height: 0 });

  // AI zone evaluation state
  const [aiEvalText, setAiEvalText] = useState('');
  const [aiEvalThinking, setAiEvalThinking] = useState('');
  const [aiEvalLoading, setAiEvalLoading] = useState(false);
  const evalAbortRef = useRef(false);
  const aiEvalScrollRef = useRef<ScrollView>(null);
  const [aiOverviewText, setAiOverviewText] = useState('');
  const [aiOverviewThinking, setAiOverviewThinking] = useState('');
  const [aiOverviewLoading, setAiOverviewLoading] = useState(false);
  const overviewAbortRef = useRef(false);
  const overviewCompleteRef = useRef(false);

  const screenWidth = Dimensions.get('window').width - Spacing.lg * 2;
  const analysisMaxTokens = useMemo(
    () =>
      responseQuality === 'quality'
        ? 960
        : responseQuality === 'balanced'
          ? 768
          : 560,
    [responseQuality],
  );

  // Dynamic height based on actual image aspect ratio
  const imageDisplayHeight = useMemo(() => {
    if (imageLayout.width > 0 && imageLayout.height > 0) {
      const aspect = imageLayout.height / imageLayout.width;
      return Math.min(Math.round(screenWidth * aspect), 480);
    }
    return 360;
  }, [imageLayout, screenWidth]);

  // --- Inspection ("soi mụn") state ---
  const [inspectMode, setInspectMode] = useState(false);
  const [loupePos, setLoupePos] = useState<{ x: number; y: number } | null>(
    null,
  );
  const [nearbyDet, setNearbyDet] = useState<DetectionDetail | null>(null);
  const imageContainerRef = useRef<View>(null);
  const imageOriginRef = useRef({ x: 0, y: 0 });

  const LOUPE_RADIUS = 60;

  // Compute scale/offset once imageLayout is known
  const imgTransform = useMemo(() => {
    if (imageLayout.width === 0) return null;
    const scaleX = screenWidth / imageLayout.width;
    const scaleY = imageDisplayHeight / imageLayout.height;
    const scale = Math.min(scaleX, scaleY);
    const offsetX = (screenWidth - imageLayout.width * scale) / 2;
    const offsetY = (imageDisplayHeight - imageLayout.height * scale) / 2;
    return { scale, offsetX, offsetY };
  }, [imageLayout, screenWidth, imageDisplayHeight]);

  // Find nearest detection to a touch point (in view coords relative to image container)
  const findNearby = useCallback(
    (touchX: number, touchY: number) => {
      if (!imgTransform || !result?.details.length) return null;
      const { scale, offsetX, offsetY } = imgTransform;
      let closest: DetectionDetail | null = null;
      let minDist = Infinity;
      for (const det of result.details) {
        const cx = det.box.x * scale + offsetX + (det.box.width * scale) / 2;
        const cy = det.box.y * scale + offsetY + (det.box.height * scale) / 2;
        const dist = Math.sqrt((touchX - cx) ** 2 + (touchY - cy) ** 2);
        const hitRadius =
          (Math.max(det.box.width, det.box.height) * scale) / 2 + LOUPE_RADIUS;
        if (dist < hitRadius && dist < minDist) {
          minDist = dist;
          closest = det;
        }
      }
      return closest;
    },
    [imgTransform, result?.details],
  );

  const handleInspectTouch = useCallback(
    (evt: GestureResponderEvent) => {
      const { pageX, pageY } = evt.nativeEvent;
      const ox = pageX - imageOriginRef.current.x;
      const oy = pageY - imageOriginRef.current.y;
      setLoupePos({ x: ox, y: oy });
      setNearbyDet(findNearby(ox, oy));
    },
    [findNearby],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => inspectMode,
        onMoveShouldSetPanResponder: () => inspectMode,
        onPanResponderGrant: evt => {
          handleInspectTouch(evt);
        },
        onPanResponderMove: evt => {
          handleInspectTouch(evt);
        },
        onPanResponderRelease: () => {
          // keep last position visible
        },
      }),
    [inspectMode, handleInspectTouch],
  );

  // Measure image container position on layout
  const measureImageContainer = useCallback(() => {
    imageContainerRef.current?.measureInWindow((x, y) => {
      imageOriginRef.current = { x, y };
    });
  }, []);

  const handleImageLayout = useCallback(() => {
    if (result?.imageUri) {
      Image.getSize(result.imageUri, (w, h) => {
        setImageLayout({ width: w, height: h });
      });
    }
  }, [result?.imageUri]);

  useEffect(() => {
    setKeepScreenOn(true);
    return () => {
      setKeepScreenOn(false);
    };
  }, []);

  useEffect(() => {
    if (!aiEvalEnabled || !isModelLoaded || !hasAcne) {
      setAiOverviewText('');
      setAiOverviewThinking('');
      setAiOverviewLoading(false);
      return;
    }

    // Don't start overview while zone modal is open
    if (selectedDetection) return;
    // Already completed — skip re-run
    if (overviewCompleteRef.current) return;

    overviewAbortRef.current = false;
    setAiOverviewText('');
    setAiOverviewThinking('');
    setAiOverviewLoading(true);

    const summaryTypes = result.average
      .slice(0, 4)
      .map(
        item =>
          `${t(`acneTypes.${item.type}`, { defaultValue: item.label })} (${item.percent.toFixed(1)}%)`,
      )
      .join(', ');
    const overviewPrompt = buildScanOverviewMessage(
      summaryTypes,
      result.details.length,
      hasAcne,
      language,
    );

    const runOverview = async () => {
      const ready = await initChat(chatModel, { profile: 'analysis' });
      if (!ready || overviewAbortRef.current) {
        if (!overviewAbortRef.current) setAiOverviewLoading(false);
        return;
      }

      let success = false;
      for (let attempt = 0; attempt < 2 && !overviewAbortRef.current; attempt++) {
        let latestVisibleText = '';
        setAiOverviewText('');
        setAiOverviewThinking('');

        const { promise } = sendMessage(
          [{ role: 'user', content: overviewPrompt }],
          language,
          (token: string) => {
            latestVisibleText = token;
            if (!overviewAbortRef.current) setAiOverviewText(token);
          },
          {
            maxTokens: analysisMaxTokens,
            responseQuality,
            targetLanguage: language,
            reasoning: reasoningEnabled,
            onThinking: (thinking: string) => {
              if (!overviewAbortRef.current) setAiOverviewThinking(thinking);
            },
          },
        );
        await promise.catch(() => '');

        if (hasMeaningfulAiText(latestVisibleText)) {
          success = true;
          break;
        }
      }

      if (overviewAbortRef.current) {
        return;
      }

      overviewCompleteRef.current = success;
      setAiOverviewLoading(false);
    };

    runOverview();

    return () => {
      overviewAbortRef.current = true;
    };
  }, [
    aiEvalEnabled,
    isModelLoaded,
    chatModel,
    hasAcne,
    result,
    language,
    t,
    selectedDetection,
    responseQuality,
    reasoningEnabled,
  ]);

  // Run AI evaluation when a zone is tapped (if enabled)
  useEffect(() => {
    if (!selectedDetection || !aiEvalEnabled || !isModelLoaded) {
      setAiEvalText('');
      setAiEvalThinking('');
      setAiEvalLoading(false);
      return;
    }

    evalAbortRef.current = false;
    setAiEvalText('');
    setAiEvalThinking('');
    setAiEvalLoading(true);

    const types = selectedDetection.classifications
      .map(
        c =>
          t(`acneTypes.${c.type}`, { defaultValue: c.type }) +
          ` (${c.percent.toFixed(1)}%)`,
      )
      .join(', ');
    const confidence = ((selectedDetection.box.confidence || 0) * 100).toFixed(
      0,
    );
    const userContent = buildZoneEvalMessage(types, confidence, language);

    const runAiEval = async () => {
      const ready = await initChat(chatModel, { profile: 'analysis' });
      if (!ready || evalAbortRef.current) {
        if (!evalAbortRef.current) setAiEvalLoading(false);
        return;
      }

      for (let attempt = 0; attempt < 2 && !evalAbortRef.current; attempt++) {
        let latestVisibleText = '';
        setAiEvalText('');
        setAiEvalThinking('');

        const { promise } = sendMessage(
          [{ role: 'user', content: userContent }],
          language,
          (token: string) => {
            latestVisibleText = token;
            if (!evalAbortRef.current) setAiEvalText(token);
          },
          {
            maxTokens: analysisMaxTokens,
            responseQuality,
            targetLanguage: language,
            reasoning: reasoningEnabled,
            onThinking: (thinking: string) => {
              if (!evalAbortRef.current) setAiEvalThinking(thinking);
            },
          },
        );
        await promise.catch(() => '');

        if (hasMeaningfulAiText(latestVisibleText)) {
          break;
        }
      }

      if (!evalAbortRef.current) setAiEvalLoading(false);
    };

    runAiEval();

    return () => {
      evalAbortRef.current = true;
      llmQueue.cancelAll();
    };
  }, [
    selectedDetection,
    aiEvalEnabled,
    isModelLoaded,
    chatModel,
    language,
    t,
    responseQuality,
    reasoningEnabled,
  ]);

  useEffect(() => {
    if (!aiEvalText) return;

    requestAnimationFrame(() => {
      aiEvalScrollRef.current?.scrollToEnd({ animated: true });
    });
  }, [aiEvalText]);

  const conclusionText = useMemo(() => {
    if (!hasAcne) return t('result.noAcne');
    const types = result.average
      .slice(0, 3)
      .map(a => t(`acneTypes.${a.type}`, { defaultValue: a.label }));
    const joined =
      types.length <= 1
        ? types[0]
        : types.slice(0, -1).join(', ') +
        t('result.and') +
        types[types.length - 1];
    return `${t('result.possibleYouHave')}${joined}.`;
  }, [hasAcne, result, t]);

  const handleGoBack = () => {
    navigation.goBack();
  };

  const handleAskAI = useCallback(() => {
    const acneTypes = result.average.map(a => a.type);
    dispatch(clearChat());
    navigation.navigate(ScreenName.CHAT, { acneTypes });
  }, [result, navigation, dispatch]);

  const renderInlineMarkdown = useCallback(
    (text: string, textColor: string) => {
      const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
      return parts.map((part, index) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <Text key={index} style={{ fontWeight: '700', color: textColor }}>
              {part.slice(2, -2)}
            </Text>
          );
        }
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          return (
            <Text key={index} style={{ fontStyle: 'italic', color: textColor }}>
              {part.slice(1, -1)}
            </Text>
          );
        }
        return part;
      });
    },
    [],
  );

  const renderAiEvalMarkdown = useCallback(
    (text: string, textColor: string) => {
      const cleaned = text.replace(/\n{3,}/g, '\n\n');
      const lines = cleaned.split('\n');
      const elements: React.ReactNode[] = [];

      lines.forEach((line, index) => {
        const trimmed = line.trimStart();

        if (trimmed === '') {
          elements.push(<View key={`space-${index}`} style={styles.aiEvalSpacer} />);
          return;
        }

        if (/^#{1,3}\s/.test(trimmed)) {
          const heading = trimmed.replace(/^#+\s/, '');
          elements.push(
            <Text
              key={`heading-${index}`}
              style={[styles.aiEvalHeading, { color: textColor }]}>
              {renderInlineMarkdown(heading, textColor)}
            </Text>,
          );
          return;
        }

        if (/^>\s?/.test(trimmed)) {
          const content = trimmed.replace(/^>\s?/, '');
          elements.push(
            <View
              key={`bq-${index}`}
              style={[styles.aiEvalBlockquote, { borderLeftColor: colors.primary, backgroundColor: colors.primaryLight }]}>
              <Text style={[styles.aiEvalBlockquoteText, { color: colors.textSecondary }]}>
                {renderInlineMarkdown(content, colors.textSecondary)}
              </Text>
            </View>,
          );
          return;
        }

        if (/^[-•*]\s/.test(trimmed)) {
          const content = trimmed.replace(/^[-•*]\s/, '');
          elements.push(
            <View key={`bullet-${index}`} style={styles.aiEvalBulletRow}>
              <Text style={[styles.aiEvalBullet, { color: colors.primary }]}>{'\u2022'}</Text>
              <Text style={[styles.aiEvalText, { color: textColor }]}>
                {renderInlineMarkdown(content, textColor)}
              </Text>
            </View>,
          );
          return;
        }

        if (/^\d+[.)]\s/.test(trimmed)) {
          const marker = trimmed.match(/^\d+[.)]/)?.[0] ?? '';
          const content = trimmed.replace(/^\d+[.)]\s/, '');
          elements.push(
            <View key={`number-${index}`} style={styles.aiEvalBulletRow}>
              <Text style={[styles.aiEvalBullet, { color: colors.primary }]}>
                {marker}
              </Text>
              <Text style={[styles.aiEvalText, { color: textColor }]}>
                {renderInlineMarkdown(content, textColor)}
              </Text>
            </View>,
          );
          return;
        }

        elements.push(
          <Text
            key={`text-${index}`}
            style={[styles.aiEvalText, { color: textColor }]}>
            {renderInlineMarkdown(trimmed, textColor)}
          </Text>,
        );
      });

      return elements;
    },
    [renderInlineMarkdown, styles, colors],
  );

  if (!result) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <Text style={styles.errorText}>{t('common.error')}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleGoBack} style={styles.backButton}>
          <ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('result.title')}</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Image Preview with Acne Region Overlay */}
        {result.imageUri && (
          <View
            ref={imageContainerRef}
            onLayout={measureImageContainer}
            style={[styles.imageContainer, { height: imageDisplayHeight }]}>
            {/* Pan-responder layer: image + boxes + loupe (no buttons here) */}
            <View style={StyleSheet.absoluteFill} {...panResponder.panHandlers}>
              <Image
                source={{ uri: result.imageUri }}
                style={styles.image}
                resizeMode="contain"
                onLoad={handleImageLayout}
              />
              {/* Bounding box overlay */}
              {showOverlay &&
                imageLayout.width > 0 &&
                result.details.map((det, idx) => {
                  if (!imgTransform) return null;
                  const { scale, offsetX, offsetY } = imgTransform;
                  const topType = det.classifications[0]?.type || 'unknown';
                  const boxColor = acneTypeColors[topType] || '#2B90E3';
                  const isHighlighted = inspectMode && nearbyDet === det;

                  return (
                    <TouchableOpacity
                      key={`det-${idx}`}
                      style={[
                        styles.boundingBox,
                        {
                          left: det.box.x * scale + offsetX,
                          top: det.box.y * scale + offsetY,
                          width: det.box.width * scale,
                          height: det.box.height * scale,
                          borderColor: isHighlighted ? '#FFFFFF' : boxColor,
                          backgroundColor: isHighlighted
                            ? `${boxColor}50`
                            : `${boxColor}20`,
                          borderWidth: isHighlighted ? 3 : 2,
                        },
                      ]}
                      onPress={() => !inspectMode && setSelectedDetection(det)}
                      activeOpacity={0.7}
                      disabled={inspectMode}
                    />
                  );
                })}
              {/* Inspection loupe */}
              {inspectMode && loupePos && (
                <View
                  pointerEvents="none"
                  style={[
                    styles.loupe,
                    {
                      left: loupePos.x - LOUPE_RADIUS,
                      top: loupePos.y - LOUPE_RADIUS,
                      width: LOUPE_RADIUS * 2,
                      height: LOUPE_RADIUS * 2,
                      borderRadius: LOUPE_RADIUS,
                      borderColor: nearbyDet ? '#EF4444' : '#FFFFFF',
                    },
                  ]}
                />
              )}
              {/* Inspection tooltip */}
              {inspectMode && loupePos && nearbyDet && (
                <View
                  pointerEvents="none"
                  style={[
                    styles.inspectTooltip,
                    {
                      left: Math.max(
                        4,
                        Math.min(loupePos.x - 80, screenWidth - 164),
                      ),
                      top: Math.max(4, loupePos.y - LOUPE_RADIUS - 50),
                      backgroundColor: colors.surface,
                    },
                  ]}>
                  {nearbyDet.classifications.slice(0, 2).map((cls, i) => (
                    <Text
                      key={i}
                      style={[
                        styles.inspectTooltipText,
                        { color: colors.textPrimary },
                      ]}
                      numberOfLines={1}>
                      {t(`acneTypes.${cls.type}`, { defaultValue: cls.type })}{' '}
                      {cls.percent.toFixed(0)}%
                    </Text>
                  ))}
                </View>
              )}
            </View>

            {/* Buttons rendered outside the panResponder view so they always receive taps */}
            {/* Toggle overlay button */}
            {hasAcne && !inspectMode && (
              <TouchableOpacity
                style={styles.overlayToggle}
                onPress={() => setShowOverlay(!showOverlay)}>
                {showOverlay ? (
                  <EyeOff size={16} color="#FFFFFF" strokeWidth={2} />
                ) : (
                  <Eye size={16} color="#FFFFFF" strokeWidth={2} />
                )}
              </TouchableOpacity>
            )}
            {/* Inspect toggle button */}
            {hasAcne && (
              <TouchableOpacity
                style={[
                  styles.inspectToggle,
                  inspectMode && { backgroundColor: colors.primary },
                ]}
                onPress={() => {
                  setInspectMode(prev => !prev);
                  setLoupePos(null);
                  setNearbyDet(null);
                }}>
                <Search size={16} color="#FFFFFF" strokeWidth={2} />
              </TouchableOpacity>
            )}
            {/* Detection count badge */}
            <View style={styles.detectionBadge}>
              <Text style={styles.detectionBadgeText}>
                {result.details.length} {t('result.acneAreas')}
              </Text>
            </View>
          </View>
        )}

        {/* Detection Detail Modal */}
        <Modal
          visible={!!selectedDetection}
          transparent
          animationType="fade"
          onRequestClose={() => setSelectedDetection(null)}>
          <View style={styles.modalOverlay}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={() => setSelectedDetection(null)}
            />
            <View
              style={[
                styles.modalContent,
                { backgroundColor: colors.surface },
              ]}>
              <View style={styles.modalHeader}>
                <Text
                  style={[styles.modalTitle, { color: colors.textPrimary }]}>
                  {t('result.details')}
                </Text>
                <TouchableOpacity onPress={() => setSelectedDetection(null)}>
                  <X size={20} color={colors.textSecondary} strokeWidth={2} />
                </TouchableOpacity>
              </View>
              {selectedDetection?.classifications.map((cls, idx) => (
                <View key={`cls-${idx}`} style={styles.modalRow}>
                  <View
                    style={[
                      styles.colorDot,
                      {
                        backgroundColor:
                          acneTypeColors[cls.type] || colors.textHint,
                      },
                    ]}
                  />
                  <Text
                    style={[styles.modalLabel, { color: colors.textPrimary }]}>
                    {t(`acneTypes.${cls.type}`, { defaultValue: cls.type })}
                  </Text>
                  <Text
                    style={[
                      styles.modalPercent,
                      { color: colors.textSecondary },
                    ]}>
                    {cls.percent.toFixed(1)}%
                  </Text>
                </View>
              ))}
              <Text
                style={[styles.modalConfidence, { color: colors.textHint }]}>
                {t('result.confidence', {
                  value: (
                    (selectedDetection?.box.confidence || 0) * 100
                  ).toFixed(0),
                })}
              </Text>
              {/* AI Zone Analysis */}
              {aiEvalEnabled && isModelLoaded && (
                <View style={styles.aiEvalSection}>
                  <Text
                    style={[styles.aiEvalTitle, { color: colors.textPrimary }]}>
                    {t('result.aiEvalTitle')}
                  </Text>
                  {aiEvalLoading && !aiEvalText ? (
                    <View style={styles.aiEvalLoadingRow}>
                      <ActivityIndicator size="small" color={colors.primary} />
                      <Text
                        style={[
                          styles.aiEvalLoadingText,
                          { color: colors.textHint },
                        ]}>
                        {t('result.aiEvalLoading')}
                      </Text>
                    </View>
                  ) : null}
                  {aiEvalText ? (
                    <ScrollView
                      ref={aiEvalScrollRef}
                      style={styles.aiEvalScroll}
                      nestedScrollEnabled
                      keyboardShouldPersistTaps="handled"
                      showsVerticalScrollIndicator>
                      <View style={styles.aiContentWrap}>
                        {renderAiEvalMarkdown(aiEvalText, colors.textSecondary)}
                      </View>
                    </ScrollView>
                  ) : null}
                </View>
              )}
              {aiEvalEnabled && !isModelLoaded && (
                <Text
                  style={[
                    styles.aiEvalUnavailable,
                    { color: colors.textHint },
                  ]}>
                  {t('result.aiEvalUnavailable')}
                </Text>
              )}
            </View>
          </View>
        </Modal>

        {/* Conclusion Card */}
        <Card style={styles.conclusionCard}>
          <View style={styles.conclusionHeader}>
            {hasAcne ? (
              <AlertTriangle
                size={20}
                color={colors.warning}
                strokeWidth={2}
                style={{ marginRight: Spacing.sm }}
              />
            ) : (
              <CheckCircle
                size={20}
                color={colors.primary}
                strokeWidth={2}
                style={{ marginRight: Spacing.sm }}
              />
            )}
            <Text style={styles.conclusionTitle}>{t('result.conclusion')}</Text>
          </View>
          <Text style={styles.conclusionText}>{conclusionText}</Text>
        </Card>

        {/* Acne Type Breakdown */}
        {hasAcne && (
          <Card style={styles.breakdownCard}>
            <Text style={styles.breakdownTitle}>{t('result.details')}</Text>
            {result.average.map((item: ClassificationResult) => (
              <View key={item.type} style={styles.breakdownRow}>
                <View style={styles.breakdownLeft}>
                  <View
                    style={[
                      styles.colorDot,
                      {
                        backgroundColor:
                          acneTypeColors[item.type] || colors.textHint,
                      },
                    ]}
                  />
                  <Text style={styles.breakdownLabel}>
                    {t(`acneTypes.${item.type}`, { defaultValue: item.label })}
                  </Text>
                </View>
                <View style={styles.breakdownRight}>
                  <View style={styles.barContainer}>
                    <View
                      style={[
                        styles.bar,
                        {
                          width: `${Math.min(item.percent, 100)}%`,
                          backgroundColor:
                            acneTypeColors[item.type] || colors.primary,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.breakdownPercent}>
                    {item.percent.toFixed(1)}%
                  </Text>
                </View>
              </View>
            ))}
          </Card>
        )}

        {aiEvalEnabled && isModelLoaded && hasAcne && (
          <Card style={styles.aiOverviewCard}>
            <Text style={styles.aiOverviewTitle}>
              {t('result.aiOverviewTitle')}
            </Text>
            {aiOverviewLoading && !aiOverviewText ? (
              <View style={styles.aiOverviewLoadingRow}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text
                  style={[
                    styles.aiOverviewLoadingText,
                    { color: colors.textHint },
                  ]}>
                  {t('result.aiOverviewLoading')}
                </Text>
              </View>
            ) : null}
            {aiOverviewText ? (
              <View style={styles.aiContentWrap}>
                {renderAiEvalMarkdown(aiOverviewText, colors.textSecondary)}
              </View>
            ) : null}
          </Card>
        )}

        {/* Ask AI Button */}
        {hasAcne && (
          <AppButton
            title={t('result.askAI')}
            onPress={handleAskAI}
            style={styles.askAIButton}
            fullWidth
          />
        )}

        {/* Disclaimer */}
        <DisclaimerBanner />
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
    scroll: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: Spacing.lg,
      paddingBottom: Spacing.xxxl,
    },
    imageContainer: {
      borderRadius: BorderRadius.xl,
      overflow: 'hidden',
      backgroundColor: colors.black,
      marginBottom: Spacing.lg,
    },
    image: {
      width: '100%',
      height: '100%',
    },
    boundingBox: {
      position: 'absolute',
      borderWidth: 2,
      borderRadius: 4,
    },
    overlayToggle: {
      position: 'absolute',
      top: Spacing.md,
      right: Spacing.md,
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: 'rgba(0,0,0,0.6)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    inspectToggle: {
      position: 'absolute',
      top: Spacing.md,
      left: Spacing.md,
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: 'rgba(0,0,0,0.6)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    loupe: {
      position: 'absolute',
      borderWidth: 2.5,
      backgroundColor: 'rgba(255,255,255,0.08)',
    },
    inspectTooltip: {
      position: 'absolute',
      borderRadius: 8,
      paddingHorizontal: Spacing.sm,
      paddingVertical: Spacing.xs,
      minWidth: 120,
      ...Shadow.md,
    },
    inspectTooltipText: {
      ...Typography.small,
      fontWeight: '600',
    },
    detectionBadge: {
      position: 'absolute',
      bottom: Spacing.md,
      right: Spacing.md,
      backgroundColor: 'rgba(0,0,0,0.7)',
      borderRadius: BorderRadius.full,
      paddingHorizontal: Spacing.md,
      paddingVertical: Spacing.xs,
    },
    detectionBadgeText: {
      ...Typography.captionMedium,
      color: colors.white,
    },
    conclusionCard: {
      marginBottom: Spacing.lg,
    },
    conclusionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: Spacing.sm,
    },
    conclusionTitle: {
      ...Typography.subtitle,
      color: colors.textPrimary,
    },
    conclusionText: {
      ...Typography.body,
      color: colors.textSecondary,
      lineHeight: 22,
    },
    breakdownCard: {
      marginBottom: Spacing.lg,
    },
    aiOverviewCard: {
      marginBottom: Spacing.lg,
    },
    aiOverviewTitle: {
      ...Typography.subtitle,
      color: colors.textPrimary,
      marginBottom: Spacing.sm,
    },
    aiOverviewLoadingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.sm,
    },
    aiOverviewLoadingText: {
      ...Typography.small,
    },
    breakdownTitle: {
      ...Typography.subtitle,
      color: colors.textPrimary,
      marginBottom: Spacing.lg,
    },
    breakdownRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: Spacing.md,
    },
    breakdownLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
    },
    colorDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      marginRight: Spacing.sm,
    },
    breakdownLabel: {
      ...Typography.bodyMedium,
      color: colors.textPrimary,
    },
    breakdownRight: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      justifyContent: 'flex-end',
    },
    barContainer: {
      height: 6,
      flex: 1,
      backgroundColor: colors.divider,
      borderRadius: 3,
      marginRight: Spacing.sm,
      overflow: 'hidden',
    },
    bar: {
      height: '100%',
      borderRadius: 3,
    },
    breakdownPercent: {
      ...Typography.captionMedium,
      color: colors.textSecondary,
      width: 50,
      textAlign: 'right',
    },
    askAIButton: {
      marginBottom: Spacing.lg,
    },
    errorText: {
      ...Typography.body,
      color: colors.error,
      textAlign: 'center',
      marginTop: 100,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: Spacing.xl,
    },
    modalContent: {
      width: '100%',
      maxWidth: 340,
      maxHeight: '85%',
      borderRadius: BorderRadius.xl,
      padding: Spacing.lg,
      ...Shadow.lg,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: Spacing.lg,
    },
    modalTitle: {
      ...Typography.subtitle,
    },
    modalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: Spacing.sm,
    },
    modalLabel: {
      ...Typography.bodyMedium,
      flex: 1,
    },
    modalPercent: {
      ...Typography.bodyMedium,
      width: 55,
      textAlign: 'right',
    },
    modalConfidence: {
      ...Typography.small,
      marginTop: Spacing.md,
      textAlign: 'center',
    },
    aiEvalSection: {
      marginTop: Spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.divider,
      paddingTop: Spacing.md,
    },
    aiEvalTitle: {
      ...Typography.captionMedium,
      fontWeight: '700',
      marginBottom: Spacing.sm,
    },
    aiEvalLoadingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.sm,
    },
    aiEvalLoadingText: {
      ...Typography.small,
    },
    aiEvalScroll: {
      maxHeight: 240,
      paddingRight: 4,
    },
    aiContentWrap: {
      width: '100%',
      minWidth: 0,
    },
    aiEvalHeading: {
      ...Typography.captionMedium,
      fontWeight: '700',
      lineHeight: 18,
      marginBottom: 4,
      flexShrink: 1,
    },
    aiEvalBulletRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginBottom: 4,
      width: '100%',
      minWidth: 0,
    },
    aiEvalBullet: {
      ...Typography.small,
      fontWeight: '700',
      minWidth: 18,
      lineHeight: 18,
      color: undefined,
    },
    aiEvalBlockquote: {
      borderLeftWidth: 3,
      borderRadius: 4,
      paddingHorizontal: Spacing.sm,
      paddingVertical: 3,
      marginVertical: 3,
    },
    aiEvalBlockquoteText: {
      ...Typography.small,
      fontStyle: 'italic',
      lineHeight: 18,
      flexShrink: 1,
    },
    aiEvalText: {
      ...Typography.small,
      lineHeight: 18,
      marginBottom: 4,
      flexShrink: 1,
      minWidth: 0,
    },
    aiEvalSpacer: {
      height: 4,
    },
    aiEvalUnavailable: {
      ...Typography.small,
      marginTop: Spacing.md,
      textAlign: 'center',
    },
  });

export default ResultScreen;
