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
    getCachedHistorySummary,
    getCachedSubtitle,
    setCachedHistorySummary,
    setCachedSubtitle,
} from '@/services/prefetchCache';
import { ChatModelSize, ResponseQuality, ScanHistoryItem } from '@/types';
import { useTypewriter } from '@/utils/useTypewriter';
import { cleanResponse } from '@/utils/textClean';

const hasMeaningfulAiText = (text: string): boolean =>
    text.replace(/\s+/g, ' ').trim().length >= 8;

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

    const cleaned = lines.filter(line => !/^>/.test(line));
    return cleaned.join('\n').trim();
};

const sanitizeAiText = (text: string, language: string): string =>
    cleanResponse(stripReasoningLeak(text, language));

interface UseHomeInsightsOptions {
    chatModel: ChatModelSize;
    isHomeFocused: boolean;
    history: ScanHistoryItem[];
    isModelLoaded: boolean;
    language: 'en' | 'vi';
    reasoningEnabled: boolean;
    responseQuality: ResponseQuality;
    t: any;
}

export function useHomeInsights({
    chatModel,
    isHomeFocused,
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

    const subtitleGenerationSignatureRef = useRef('');
    const subtitleGenerationInFlightRef = useRef('');
    const summaryGenerationSignatureRef = useRef('');
    const summaryGenerationInFlightRef = useRef('');

    const isFocusedRef = useRef(true);
    useFocusEffect(
        useCallback(() => {
            isFocusedRef.current = true;
            return () => {
                isFocusedRef.current = false;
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

    const subtitleSignature = useMemo(
        () => [language, chatModel, reasoningEnabled, responseQuality].join('|'),
        [language, chatModel, reasoningEnabled, responseQuality],
    );

    useEffect(() => {
        if (!isHomeFocused) {
            return;
        }

        const cached = getCachedSubtitle();
        const cleanCached = cached && hasMeaningfulAiText(cached)
            ? sanitizeAiText(cached, language)
            : '';
        let cancelled = false;

        if (cleanCached && subtitleGenerationSignatureRef.current === subtitleSignature) {
            setAiSubtitle(cleanCached);
        }

        if (subtitleGenerationSignatureRef.current !== subtitleSignature) {
            setAiSubtitle('');
        }

        if (!isModelLoaded) {
            return () => {
                cancelled = true;
            };
        }

        const run = async () => {
            if (subtitleGenerationInFlightRef.current === subtitleSignature) return;
            subtitleGenerationInFlightRef.current = subtitleSignature;

            try {
                const ready = await initChat(getLoadedModelSize() ?? chatModel, { profile: 'analysis' });
                if (!ready || cancelled) {
                    return;
                }

                for (let attempt = 0; attempt < 2 && !cancelled; attempt++) {
                    const generation = generateHomeSubtitle(language, {
                        responseQuality,
                        reasoning: reasoningEnabled,
                    });
                    const text = await generation.promise.catch(() => '');
                    if (cancelled) {
                        return;
                    }
                    const cleanedText = sanitizeAiText(text, language);
                    if (hasMeaningfulAiText(cleanedText)) {
                        subtitleGenerationSignatureRef.current = subtitleSignature;
                        setCachedSubtitle(cleanedText);
                        if (isFocusedRef.current) {
                            setAiSubtitle(cleanedText);
                        }
                        return;
                    }
                }
            } finally {
                if (subtitleGenerationInFlightRef.current === subtitleSignature) {
                    subtitleGenerationInFlightRef.current = '';
                }
            }
        };

        run().catch(() => { });
        return () => {
            cancelled = true;
        };
    }, [
        chatModel,
        isHomeFocused,
        isModelLoaded,
        language,
        reasoningEnabled,
        responseQuality,
        subtitleSignature,
    ]);

    const summarySignature = useMemo(
        () => [historySummarySignature, language, chatModel, reasoningEnabled, responseQuality].join('|'),
        [historySummarySignature, language, chatModel, reasoningEnabled, responseQuality],
    );

    useEffect(() => {
        if (!isHomeFocused) {
            return;
        }

        const cachedSummary = getCachedHistorySummary(historySummarySignature);
        const cleanCachedSummary = cachedSummary && hasMeaningfulAiText(cachedSummary)
            ? sanitizeAiText(cachedSummary, language)
            : '';
        const hasFreshCachedSummary =
            Boolean(cleanCachedSummary) &&
            summaryGenerationSignatureRef.current === summarySignature;
        let cancelled = false;

        if (hasFreshCachedSummary) {
            setHistorySummary(cleanCachedSummary);
            setHistorySummaryThinking('');
            setHistorySummaryLoading(false);
        }

        if (!isModelLoaded || recentHistory.length === 0) {
            setHistorySummary('');
            setHistorySummaryThinking('');
            setHistorySummaryLoading(false);
            return () => {
                cancelled = true;
            };
        }

        const run = async () => {
            if (summaryGenerationInFlightRef.current === summarySignature) return;
            summaryGenerationInFlightRef.current = summarySignature;

            try {
                const ready = await initChat(getLoadedModelSize() ?? chatModel, { profile: 'analysis' });
                if (!ready || cancelled) {
                    return;
                }

                let hasStartedVisibleOutput = false;
                setHistorySummaryThinking('');
                setHistorySummaryLoading(!hasFreshCachedSummary);
                if (!hasFreshCachedSummary) {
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
                                if (!cancelled && reasoningEnabled && !hasStartedVisibleOutput) {
                                    setHistorySummaryThinking(sanitizeAiText(thinking, language));
                                }
                            },
                            onToken: (text: string) => {
                                if (cancelled) return;
                                hasStartedVisibleOutput = true;
                                setHistorySummaryThinking('');
                                setHistorySummary(sanitizeAiText(text, language));
                            },
                        },
                    );
                    const text = await generation.promise.catch(() => '');
                    if (cancelled) {
                        return;
                    }
                    const cleanedText = sanitizeAiText(text, language);
                    if (hasMeaningfulAiText(cleanedText)) {
                        summaryGenerationSignatureRef.current = summarySignature;
                        setCachedHistorySummary(cleanedText, historySummarySignature);
                        setHistorySummary(cleanedText);
                        setHistorySummaryThinking('');
                        setHistorySummaryLoading(false);
                        return;
                    }
                }

                if (!cancelled) {
                    setHistorySummaryLoading(false);
                }
            } finally {
                if (summaryGenerationInFlightRef.current === summarySignature) {
                    summaryGenerationInFlightRef.current = '';
                }
            }
        };

        run().catch(() => { });
        return () => {
            cancelled = true;
        };
    }, [
        chatModel,
        isHomeFocused,
        historySummaryInput,
        historySummarySignature,
        isModelLoaded,
        language,
        reasoningEnabled,
        recentHistory.length,
        responseQuality,
        summarySignature,
    ]);

    const subtitle = displayedAiSubtitle || t('home.subtitle');
    const isShowingHistorySummaryThinking = Boolean(historySummaryThinking.trim());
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
