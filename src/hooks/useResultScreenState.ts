import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
    Dimensions,
    GestureResponderEvent,
    Image,
    PanResponder,
    ScrollView,
    View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { resolveQualityParams } from '@/configs/llm';
import { clearChat } from '@/store/slices/chatSlice';
import { AppDispatch, RootState } from '@/store/store';
import { DetectionDetail, ScanResult } from '@/types';
import { initChat, getLoadedModelSize, llmQueue, sendMessage } from '@/services/chatService';
import {
    buildScanOverviewMessage,
    buildZoneEvalMessage,
} from '@/configs/prompts';
import { getCachedDevicePerf } from '@/utils/devicePerf';
import { setKeepScreenOn } from '@/utils/keepScreenOn';
import { ScreenName } from '@/navigation/ScreenName';
import { Spacing } from '@/theme/spacing';
import {
    getCachedAiOverview,
    setCachedAiOverview,
    getCachedZoneEval,
    setCachedZoneEval,
} from '@/services/prefetchCache';

const LOUPE_RADIUS = 60;

const hasMeaningfulAiText = (text: string): boolean =>
    text.replace(/\s+/g, ' ').trim().length >= 12;

interface UseResultScreenStateOptions {
    navigation: any;
    result?: ScanResult;
}

export function useResultScreenState({
    navigation,
    result,
}: UseResultScreenStateOptions) {
    const { t } = useTranslation();
    const dispatch = useDispatch<AppDispatch>();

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

    const hasAcne = Boolean(result?.average?.length);
    const [showOverlay, setShowOverlay] = useState(true);
    const [selectedDetection, setSelectedDetection] =
        useState<DetectionDetail | null>(null);
    const [imageLayout, setImageLayout] = useState({ width: 0, height: 0 });
    const [aiEvalText, setAiEvalText] = useState('');
    const [aiEvalLoading, setAiEvalLoading] = useState(false);
    const [aiOverviewText, setAiOverviewText] = useState('');
    const [aiOverviewLoading, setAiOverviewLoading] = useState(false);
    const [inspectMode, setInspectMode] = useState(false);
    const [loupePos, setLoupePos] = useState<{ x: number; y: number } | null>(
        null,
    );
    const [nearbyDet, setNearbyDet] = useState<DetectionDetail | null>(null);

    const evalAbortRef = useRef(false);
    const overviewAbortRef = useRef(false);
    const overviewCompleteRef = useRef(false);
    const aiEvalScrollRef = useRef<ScrollView>(null);
    const imageContainerRef = useRef<View>(null);
    const imageOriginRef = useRef({ x: 0, y: 0 });

    // Cancel background LLM jobs when the user navigates away from this screen
    // so the newly-focused screen (e.g. Home) can start its own jobs immediately.
    useFocusEffect(
        useCallback(() => {
            return () => {
                llmQueue.cancelBackground();
            };
        }, []),
    );

    const screenWidth = Dimensions.get('window').width - Spacing.lg * 2;
    const analysisMaxTokens = resolveQualityParams(
        responseQuality,
        getCachedDevicePerf()?.tier ?? 'mid',
    ).resultAnalysisMaxTokens;

    const imageDisplayHeight = useMemo(() => {
        if (imageLayout.width > 0 && imageLayout.height > 0) {
            const aspect = imageLayout.height / imageLayout.width;
            return Math.min(Math.round(screenWidth * aspect), 480);
        }

        return 360;
    }, [imageLayout, screenWidth]);

    const imgTransform = useMemo(() => {
        if (imageLayout.width === 0 || imageLayout.height === 0) {
            return null;
        }

        const scaleX = screenWidth / imageLayout.width;
        const scaleY = imageDisplayHeight / imageLayout.height;
        const scale = Math.min(scaleX, scaleY);
        const offsetX = (screenWidth - imageLayout.width * scale) / 2;
        const offsetY = (imageDisplayHeight - imageLayout.height * scale) / 2;

        return { scale, offsetX, offsetY };
    }, [imageDisplayHeight, imageLayout, screenWidth]);

    const zoneIndex = useMemo(() => {
        if (!selectedDetection || !result?.details) return -1;
        return result.details.indexOf(selectedDetection);
    }, [selectedDetection, result?.details]);

    const findNearby = useCallback(
        (touchX: number, touchY: number) => {
            if (!imgTransform || !result?.details.length) {
                return null;
            }

            let closest: DetectionDetail | null = null;
            let minDist = Infinity;

            for (const det of result.details) {
                const cx =
                    det.box.x * imgTransform.scale +
                    imgTransform.offsetX +
                    (det.box.width * imgTransform.scale) / 2;
                const cy =
                    det.box.y * imgTransform.scale +
                    imgTransform.offsetY +
                    (det.box.height * imgTransform.scale) / 2;
                const dist = Math.sqrt((touchX - cx) ** 2 + (touchY - cy) ** 2);
                const hitRadius =
                    (Math.max(det.box.width, det.box.height) * imgTransform.scale) / 2 +
                    LOUPE_RADIUS;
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
                    // Keep the last inspected position visible.
                },
            }),
        [handleInspectTouch, inspectMode],
    );

    const measureImageContainer = useCallback(() => {
        imageContainerRef.current?.measureInWindow((x, y) => {
            imageOriginRef.current = { x, y };
        });
    }, []);

    const handleImageLayout = useCallback(() => {
        if (!result?.imageUri) {
            return;
        }

        Image.getSize(result.imageUri, (width, height) => {
            setImageLayout({ width, height });
        });
    }, [result?.imageUri]);

    const handleToggleInspectMode = useCallback(() => {
        setInspectMode(prev => !prev);
        setLoupePos(null);
        setNearbyDet(null);
    }, []);

    const handleAskAI = useCallback(() => {
        const acneScanData = result?.average.map(item => ({
            type: item.type,
            percent: item.percent,
        })) ?? [];
        dispatch(clearChat());
        navigation.navigate(ScreenName.CHAT, { acneScanData });
    }, [dispatch, navigation, result?.average]);

    useEffect(() => {
        setKeepScreenOn(true);

        return () => {
            setKeepScreenOn(false);
        };
    }, []);

    useEffect(() => {
        if (!aiEvalEnabled || !isModelLoaded || !hasAcne || !result) {
            setAiOverviewText('');
            setAiOverviewLoading(false);
            return;
        }

        if (selectedDetection) {
            return;
        }

        // Show cached overview for this result immediately if available
        const cachedOverview = result ? getCachedAiOverview(result.id) : null;
        if (cachedOverview && hasMeaningfulAiText(cachedOverview)) {
            setAiOverviewText(cachedOverview);
            setAiOverviewLoading(false);
        }

        if (overviewCompleteRef.current) {
            // Already refreshed this session — cached content is current
            return;
        }

        overviewAbortRef.current = false;
        if (!cachedOverview) {
            setAiOverviewText('');
            setAiOverviewLoading(true);
        }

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
            const ready = await initChat(getLoadedModelSize() ?? chatModel, { profile: 'analysis' });
            if (!ready || overviewAbortRef.current) {
                if (!overviewAbortRef.current) {
                    setAiOverviewLoading(false);
                }
                return;
            }

            let success = false;
            for (
                let attempt = 0;
                attempt < 2 && !overviewAbortRef.current;
                attempt++
            ) {
                let latestVisibleText = '';
                // Only clear the displayed text on a retry (attempt > 0), or on the
                // first attempt when no cached content was shown. This prevents the
                // cache from flashing blank before streaming begins.
                if (attempt > 0 || !cachedOverview) {
                    setAiOverviewText('');
                }

                const { promise } = sendMessage(
                    [{ role: 'user', content: overviewPrompt }],
                    language,
                    (token: string) => {
                        latestVisibleText = token;
                        if (!overviewAbortRef.current) {
                            setAiOverviewText(token);
                        }
                    },
                    {
                        maxTokens: analysisMaxTokens,
                        responseQuality,
                        targetLanguage: language,
                        reasoning: reasoningEnabled,
                    },
                );
                await promise.catch(() => '');

                if (hasMeaningfulAiText(latestVisibleText)) {
                    success = true;
                    if (result) setCachedAiOverview(result.id, latestVisibleText);
                    break;
                }
            }

            if (overviewAbortRef.current) {
                return;
            }

            overviewCompleteRef.current = success;
            setAiOverviewLoading(false);
        };

        runOverview().catch(() => {
            if (!overviewAbortRef.current) {
                setAiOverviewLoading(false);
            }
        });

        return () => {
            overviewAbortRef.current = true;
        };
    }, [
        aiEvalEnabled,
        analysisMaxTokens,
        chatModel,
        hasAcne,
        isModelLoaded,
        language,
        reasoningEnabled,
        responseQuality,
        result,
        selectedDetection,
        t,
    ]);

    useEffect(() => {
        if (!selectedDetection || !aiEvalEnabled || !isModelLoaded) {
            setAiEvalText('');
            setAiEvalLoading(false);
            return;
        }

        evalAbortRef.current = false;

        // Show cached zone eval for this result + zone immediately
        const cachedEval = result && zoneIndex >= 0
            ? getCachedZoneEval(result.id, zoneIndex)
            : null;
        if (cachedEval && hasMeaningfulAiText(cachedEval)) {
            setAiEvalText(cachedEval);
            setAiEvalLoading(false);
        } else {
            setAiEvalText('');
            setAiEvalLoading(true);
        }

        const types = selectedDetection.classifications
            .map(
                cls =>
                    t(`acneTypes.${cls.type}`, { defaultValue: cls.type }) +
                    ` (${cls.percent.toFixed(1)}%)`,
            )
            .join(', ');
        const confidence = ((selectedDetection.box.confidence || 0) * 100).toFixed(
            0,
        );
        const userContent = buildZoneEvalMessage(types, confidence, language);

        const runAiEval = async () => {
            const ready = await initChat(getLoadedModelSize() ?? chatModel, { profile: 'analysis' });
            if (!ready || evalAbortRef.current) {
                if (!evalAbortRef.current) {
                    setAiEvalLoading(false);
                }
                return;
            }

            for (let attempt = 0; attempt < 2 && !evalAbortRef.current; attempt++) {
                let latestVisibleText = '';
                // Only clear on retry or when no cache was shown initially.
                if (attempt > 0 || !cachedEval) {
                    setAiEvalText('');
                }

                const { promise } = sendMessage(
                    [{ role: 'user', content: userContent }],
                    language,
                    (token: string) => {
                        latestVisibleText = token;
                        if (!evalAbortRef.current) {
                            setAiEvalText(token);
                        }
                    },
                    {
                        maxTokens: analysisMaxTokens,
                        responseQuality,
                        targetLanguage: language,
                        reasoning: reasoningEnabled,
                    },
                );
                await promise.catch(() => '');

                if (hasMeaningfulAiText(latestVisibleText)) {
                    if (result && zoneIndex >= 0) {
                        setCachedZoneEval(result.id, zoneIndex, latestVisibleText);
                    }
                    break;
                }
            }

            if (!evalAbortRef.current) {
                setAiEvalLoading(false);
            }
        };

        runAiEval().catch(() => {
            if (!evalAbortRef.current) {
                setAiEvalLoading(false);
            }
        });

        return () => {
            evalAbortRef.current = true;
            llmQueue.cancelAll();
        };
    }, [
        aiEvalEnabled,
        analysisMaxTokens,
        chatModel,
        isModelLoaded,
        language,
        reasoningEnabled,
        responseQuality,
        result,
        selectedDetection,
        t,
        zoneIndex,
    ]);

    useEffect(() => {
        if (!aiEvalText) {
            return;
        }

        requestAnimationFrame(() => {
            aiEvalScrollRef.current?.scrollToEnd({ animated: true });
        });
    }, [aiEvalText]);

    return {
        aiEvalEnabled,
        aiEvalLoading,
        aiEvalScrollRef,
        aiEvalText,
        aiOverviewLoading,
        aiOverviewText,
        handleAskAI,
        handleImageLayout,
        handleToggleInspectMode,
        hasAcne,
        imageContainerRef,
        imageDisplayHeight,
        imageLayout,
        imgTransform,
        inspectMode,
        isModelLoaded,
        loupePos,
        measureImageContainer,
        nearbyDet,
        noAcneSummaryText: t('result.noAcne'),
        panHandlers: panResponder.panHandlers,
        screenWidth,
        selectedDetection,
        setSelectedDetection,
        showOverlay,
        setShowOverlay,
    };
}
