import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
    generateHistorySummary,
    generateHomeSubtitle,
    getLoadedModelSize,
    initChat,
    llmQueue,
} from '@/services/chatService';
import {
    getCachedSubtitle,
    getCachedHistorySummary,
    setCachedSubtitle,
    setCachedHistorySummary,
} from '@/services/prefetchCache';
import { ChatModelSize, ResponseQuality, ScanHistoryItem } from '@/types';
import { useTypewriter } from '@/utils/useTypewriter';

const hasMeaningfulAiText = (text: string): boolean =>
    text.replace(/\s+/g, ' ').trim().length >= 8;

const getRandomSubtitle = (t: any, seed = 0): string => {
    const keys = [
        'home.subtitle',
        'home.subtitle2',
        'home.subtitle3',
        'home.subtitle4',
    ];
    const key = keys[Math.abs(seed) % keys.length];
    return t(key);
};

const buildHistorySummarySource = (
    history: ScanHistoryItem[],
    language: string,
    t: any,
) => {
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const recent = history
        .filter((item: ScanHistoryItem) => item.timestamp >= thirtyDaysAgo)
        .sort((a, b) => b.timestamp - a.timestamp);

    if (recent.length === 0) {
        return { recent, input: '', signature: 'empty' };
    }

    const summaryInput = recent
        .map(
            (item: ScanHistoryItem, index: number) =>
                `${language === 'vi' ? 'Lần' : 'Scan'} ${index + 1}: ${t(
                    `acneTypes.${item.topAcneType}`,
                )} ${item.topAcnePercent}%`,
        )
        .join('. ');

    return {
        recent,
        input: `${recent.length} ${language === 'vi' ? 'lần quét trong 30 ngày' : 'scans in 30 days'}. ${summaryInput}.`,
        signature: JSON.stringify(
            recent.map(item => [
                item.id,
                item.timestamp,
                item.topAcneType,
                item.topAcnePercent,
            ]),
        ),
    };
};

const buildFallbackHistorySummary = (
    recent: ScanHistoryItem[],
    language: string,
    t: any,
): string => {
    if (recent.length === 0) {
        return '';
    }

    const latest = recent[0];
    const isClean = latest.totalDetections === 0;
    const latestLabel = isClean
        ? t('result.noAcne')
        : t(`acneTypes.${latest.topAcneType}`, {
            defaultValue: latest.topAcneType,
        });

    if (recent.length === 1) {
        return isClean
            ? t('home.insightOneClean')
            : t('home.insightOneAcne', {
                type: latestLabel.toLowerCase(),
                percent: latest.topAcnePercent.toFixed(1),
            });
    }

    return isClean
        ? t('home.insightMultiClean', { count: recent.length })
        : t('home.insightMultiAcne', {
            type: latestLabel.toLowerCase(),
            percent: latest.topAcnePercent.toFixed(1),
            count: recent.length,
        });
};

const stripReasoningLeak = (text: string, language: string): string => {
    const trimmed = text.trim();
    if (!trimmed) {
        return '';
    }

    const lines = trimmed
        .split('\n')
        .map(line => line.trim())
        .filter(Boolean);
    const markerPattern =
        language === 'vi'
            ? /^(suy nghi|suy nghĩ|phan tich|phân tích|lap luan|lập luận|thinking|analysis|reasoning)\s*[:.-]?/i
            : /^(thinking|analysis|reasoning)\s*[:.-]?/i;

    while (lines.length > 0 && markerPattern.test(lines[0])) {
        lines.shift();
    }

    // Strip blockquote lines (lines starting with '>') — the model sometimes
    // wraps disclaimer/note text in blockquote markdown even when told not to.
    const cleaned = lines.filter(line => !/^>/.test(line));

    return cleaned.join('\n').trim();
};

interface UseHomeInsightsOptions {
    chatModel: ChatModelSize;
    focusRefreshKey: number;
    history: ScanHistoryItem[];
    isModelLoaded: boolean;
    language: 'en' | 'vi';
    reasoningEnabled: boolean;
    responseQuality: ResponseQuality;
    t: any;
}

export function useHomeInsights({
    chatModel,
    focusRefreshKey,
    history,
    isModelLoaded,
    language,
    reasoningEnabled,
    responseQuality,
    t,
}: UseHomeInsightsOptions) {
    const [aiSubtitle, setAiSubtitle] = useState('');
    const [historySummary, setHistorySummary] = useState('');
    const [historySummaryThinking, setHistorySummaryThinking] = useState('');
    const [historySummaryLoading, setHistorySummaryLoading] = useState(false);

    // Tracks whether the Home screen is currently in the foreground.
    // Set false on blur so async runs that outlast the focus check bail out early,
    // and so we cancel background LLM jobs when another screen takes focus.
    const isFocusedRef = useRef(true);
    useFocusEffect(
        useCallback(() => {
            isFocusedRef.current = true;
            return () => {
                isFocusedRef.current = false;
                // Cancel any background LLM jobs started by this screen so the
                // newly-focused screen can start its own jobs without waiting.
                llmQueue.cancelBackground();
            };
        }, []),
    );

    const displayedAiSubtitle = useTypewriter(aiSubtitle, 20);
    const historySummarySource = useMemo(
        () => buildHistorySummarySource(history, language, t),
        [history, language, t],
    );
    const recentHistory = historySummarySource.recent;
    const historySummaryInput = historySummarySource.input;
    const historySummarySignature = historySummarySource.signature;
    const fallbackHistorySummary = useMemo(
        () => buildFallbackHistorySummary(recentHistory, language, t),
        [recentHistory, language, t],
    );

    useEffect(() => {
        // Show cached subtitle immediately regardless of model load state —
        // don't let the !isModelLoaded guard wipe a cached greeting.
        const cached = getCachedSubtitle();
        if (cached && hasMeaningfulAiText(cached)) {
            setAiSubtitle(stripReasoningLeak(cached, language));
        }

        if (!isModelLoaded) {
            // Model not ready — cached content is already shown above; skip generation.
            return;
        }

        let cancelled = false;
        const run = async () => {
            const ready = await initChat(getLoadedModelSize() ?? chatModel, { profile: 'analysis' });
            if (!ready || cancelled) {
                return;
            }

            for (let attempt = 0; attempt < 2 && !cancelled; attempt++) {
                // Don't clear displayed text if we already have cached content
                if (!cached && isFocusedRef.current) {
                    setAiSubtitle('');
                }
                const generation = generateHomeSubtitle(language, {
                    responseQuality,
                    reasoning: reasoningEnabled,
                });
                const text = await generation.promise.catch(() => '');
                if (cancelled) {
                    return;
                }
                const cleanedText = stripReasoningLeak(text, language);
                if (hasMeaningfulAiText(cleanedText)) {
                    // Always update the cache so the next visit shows the fresh result.
                    setCachedSubtitle(cleanedText);
                    // Only push to UI when no cached content was already displayed.
                    if (!cached && isFocusedRef.current) {
                        setAiSubtitle(cleanedText);
                    }
                    return;
                }
            }
        };

        run().catch(() => { });
        return () => {
            cancelled = true;
        };
    }, [
        chatModel,
        focusRefreshKey,
        isModelLoaded,
        language,
        reasoningEnabled,
        responseQuality,
    ]);

    useEffect(() => {
        // Show cached summary immediately regardless of model load state.
        const cachedSummary = getCachedHistorySummary(historySummarySignature);
        if (cachedSummary && hasMeaningfulAiText(cachedSummary)) {
            setHistorySummary(stripReasoningLeak(cachedSummary, language));
            setHistorySummaryLoading(false);
        }

        if (!isModelLoaded || recentHistory.length === 0) {
            // Skip generation but don't wipe cached content that's already showing.
            if (!cachedSummary) {
                setHistorySummary('');
                setHistorySummaryThinking('');
                setHistorySummaryLoading(false);
            }
            return;
        }

        let cancelled = false;
        const run = async () => {
            const ready = await initChat(getLoadedModelSize() ?? chatModel, { profile: 'analysis' });
            if (!ready || cancelled) {
                if (!cachedSummary) setHistorySummaryLoading(false);
                return;
            }

            let hasStartedVisibleOutput = false;
            if (!cachedSummary) {
                // Only show loading spinner and clear text when there's no cached content.
                setHistorySummaryThinking('');
                setHistorySummaryLoading(true);
                setHistorySummary('');
            }

            for (let attempt = 0; attempt < 2 && !cancelled; attempt++) {
                const generation = generateHistorySummary(
                    historySummaryInput,
                    language,
                    {
                        responseQuality,
                        reasoning: reasoningEnabled,
                        onThinking: (thinking: string) => {
                            if (!cancelled && reasoningEnabled && !hasStartedVisibleOutput && !cachedSummary) {
                                setHistorySummaryThinking(thinking);
                            }
                        },
                        onToken: (text: string) => {
                            // When cached content is displayed, run silently — don't overwrite it.
                            if (cancelled || cachedSummary) {
                                return;
                            }
                            hasStartedVisibleOutput = true;
                            setHistorySummaryThinking('');
                            // Strip blockquote / disclaimer lines during streaming so
                            // they never appear in the UI even briefly.
                            setHistorySummary(stripReasoningLeak(text, language));
                        },
                    },
                );
                const text = await generation.promise.catch(() => '');
                if (cancelled) {
                    return;
                }
                const cleanedText = stripReasoningLeak(text, language);
                if (hasMeaningfulAiText(cleanedText)) {
                    // Always update the cache so the result is ready for the next visit.
                    setCachedHistorySummary(cleanedText, historySummarySignature);
                    // Only push to UI when no cached content was already displayed.
                    if (!cachedSummary) {
                        setHistorySummary(cleanedText);
                        setHistorySummaryThinking('');
                        setHistorySummaryLoading(false);
                    }
                    return;
                }
            }

            if (!cancelled && !cachedSummary) {
                setHistorySummaryLoading(false);
            }
        };

        run().catch(() => { });
        return () => {
            cancelled = true;
        };
    }, [
        chatModel,
        focusRefreshKey,
        historySummaryInput,
        historySummarySignature,
        isModelLoaded,
        language,
        reasoningEnabled,
        recentHistory.length,
        responseQuality,
    ]);

    const subtitle = displayedAiSubtitle || getRandomSubtitle(t, focusRefreshKey);
    const isShowingHistorySummaryThinking = Boolean(
        historySummaryThinking.trim(),
    );
    const summaryInlineText = isShowingHistorySummaryThinking
        ? historySummaryThinking
        : historySummary
            ? historySummary
            : fallbackHistorySummary;

    return {
        hasSummaryBody: Boolean(summaryInlineText),
        historySummaryLoading,
        isCompactHistorySummaryCard: historySummaryLoading && !historySummary,
        isShowingHistorySummaryThinking,
        recentHistory,
        subtitle,
        summaryInlineText,
    };
}
