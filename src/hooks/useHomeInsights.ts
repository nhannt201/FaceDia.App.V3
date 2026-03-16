import { useEffect, useMemo, useState } from 'react';
import {
    generateHistorySummary,
    generateHomeSubtitle,
    getLoadedModelSize,
    initChat,
} from '@/services/chatService';
import {
    consumeCachedSubtitle,
    consumeCachedHistorySummary,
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

    const displayedAiSubtitle = useTypewriter(aiSubtitle, 20);
    const historySummarySource = useMemo(
        () => buildHistorySummarySource(history, language, t),
        [history, language, t],
    );
    const recentHistory = historySummarySource.recent;
    const historySummaryInput = historySummarySource.input;
    const fallbackHistorySummary = useMemo(
        () => buildFallbackHistorySummary(recentHistory, language, t),
        [recentHistory, language, t],
    );

    useEffect(() => {
        if (!isModelLoaded) {
            setAiSubtitle('');
            return;
        }

        // Check if loading screen pre-fetched a subtitle
        const cached = consumeCachedSubtitle();
        if (cached && hasMeaningfulAiText(cached)) {
            setAiSubtitle(stripReasoningLeak(cached, language));
            return;
        }

        let cancelled = false;
        const run = async () => {
            const ready = await initChat(getLoadedModelSize() ?? chatModel, { profile: 'analysis' });
            if (!ready || cancelled) {
                return;
            }

            for (let attempt = 0; attempt < 2 && !cancelled; attempt++) {
                setAiSubtitle('');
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
                    setAiSubtitle(cleanedText);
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
        if (!isModelLoaded || recentHistory.length === 0) {
            setHistorySummary('');
            setHistorySummaryThinking('');
            setHistorySummaryLoading(false);
            return;
        }

        // Use the summary pre-generated by the loading screen if available (instant display).
        const cachedSummary = consumeCachedHistorySummary();
        if (cachedSummary && hasMeaningfulAiText(cachedSummary)) {
            setHistorySummary(stripReasoningLeak(cachedSummary, language));
            setHistorySummaryLoading(false);
            return;
        }

        let cancelled = false;
        const run = async () => {
            const ready = await initChat(getLoadedModelSize() ?? chatModel, { profile: 'analysis' });
            if (!ready || cancelled) {
                setHistorySummaryLoading(false);
                return;
            }

            let hasStartedVisibleOutput = false;
            setHistorySummaryThinking('');
            setHistorySummaryLoading(true);

            for (let attempt = 0; attempt < 2 && !cancelled; attempt++) {
                const generation = generateHistorySummary(
                    historySummaryInput,
                    language,
                    {
                        responseQuality,
                        reasoning: reasoningEnabled,
                        onThinking: (thinking: string) => {
                            if (!cancelled && reasoningEnabled && !hasStartedVisibleOutput) {
                                setHistorySummaryThinking(thinking);
                            }
                        },
                        onToken: (text: string) => {
                            if (cancelled) {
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
                    setHistorySummary(cleanedText);
                    setHistorySummaryThinking('');
                    setHistorySummaryLoading(false);
                    return;
                }
            }

            if (!cancelled) {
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
