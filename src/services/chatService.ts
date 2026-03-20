/**
 * On-device LLM chat service using llama.rn (llama.cpp React Native binding).
 *
 * Configs live in @/configs/llm and @/configs/prompts.
 * Model files are managed by @/services/modelManager.
 * All LLM calls go through @/services/llmQueue for sequential execution.
 */
import { initLlama, LlamaContext } from 'llama.rn';
import RNFS from 'react-native-fs';
import type { ChatModelSize, ResponseQuality } from '@/types';
import {
  MODEL_CONFIG,
  CHAT_BATCH_SIZES,
  HISTORY_SUMMARY_LLM_PARAMS,
  resolveQualityParams,
  type ChatRuntimeProfile,
} from '@/configs/llm';
import {
  getSystemPrompt,
  buildPrompt,
  buildAcneInfoMessage,
  buildSuggestionsPrompt,
  buildHomeSubtitlePrompt,
  buildDynamicQuestionsPrompt,
  buildHistorySummaryPrompt,
  type ChatHistoryMessage,
} from '@/configs/prompts';
import { getModelPath } from '@/services/modelManager';
import { llmQueue } from '@/services/llmQueue';
import { getDevicePerf, type DevicePerfConfig } from '@/utils/devicePerf';
import { cleanResponse } from '@/utils/textClean';

// Re-exports for convenience
export { MODEL_CONFIG, MODEL_CONFIGS } from '@/configs/llm';
export type { ChatRuntimeProfile } from '@/configs/llm';
export type { ChatHistoryMessage } from '@/configs/prompts';
export {
  isModelAvailable,
  deleteModel,
  downloadAndPrepareChatVariant,
  getChatVariantStatuses,
} from '@/services/modelManager';
export { llmQueue } from '@/services/llmQueue';

// ── Init options ──────────────────────────────────────────────────────

export interface InitChatOptions {
  profile?: ChatRuntimeProfile;
}

export interface SendMessageOptions {
  maxTokens?: number;
  responseQuality?: ResponseQuality;
  targetLanguage?: 'en' | 'vi';
  reasoning?: boolean;
  onThinking?: (text: string) => void;
}

export interface AuxiliaryGenerationOptions {
  maxTokens?: number;
  responseQuality?: ResponseQuality;
  reasoning?: boolean;
  onToken?: (text: string) => void;
  onThinking?: (text: string) => void;
}

export interface QuickGenerationOptions {
  maxTokens?: number;
  responseQuality?: ResponseQuality;
}

// ── State ─────────────────────────────────────────────────────────────

let context: LlamaContext | null = null;
let isLoading = false;
let currentModelSize: ChatModelSize | null = null;
let currentRuntimeProfile: ChatRuntimeProfile | null = null;
let pendingInit: {
  size: ChatModelSize;
  profile: ChatRuntimeProfile;
  promise: Promise<boolean>;
} | null = null;

// ── Init / Release ────────────────────────────────────────────────────

export async function initChat(
  size: ChatModelSize,
  options?: InitChatOptions,
): Promise<boolean> {
  const profile = options?.profile ?? 'chat';
  const baseBatch = CHAT_BATCH_SIZES[profile];

  const perf: DevicePerfConfig = await getDevicePerf();
  const batchSize = Math.max(256, Math.round(baseBatch * perf.batchMultiplier));
  const nThreads = perf.nThreads;

  if (
    context &&
    currentModelSize === size &&
    currentRuntimeProfile === profile
  ) {
    return true;
  }

  if (
    isLoading &&
    pendingInit?.size === size &&
    pendingInit.profile === profile
  ) {
    return pendingInit.promise;
  }

  if (isLoading && pendingInit) {
    await pendingInit.promise;
  }

  if (context) {
    if (currentModelSize === size && currentRuntimeProfile !== profile) {
      // Same model — only profile changed (e.g. 'chat' ↔ 'analysis').
      // Profile only determines n_batch which is fixed when initLlama() was
      // called; releasing the context to "switch" profile is unnecessary AND
      // dangerous: if background LLM jobs (subtitle / dynamic-questions) are
      // still in flight the native lm_ggml_threadpool_free() tries to
      // pthread_join already-active worker threads and calls abort() → SIGABRT.
      currentRuntimeProfile = profile;
      return true;
    }
    if (currentModelSize !== size) {
      // Different model: must reload. Cancel all pending / running LLM jobs
      // and wait for the native completion to actually finish before releasing
      // the context — otherwise lm_ggml_threadpool_free tries to pthread_join
      // still-running worker threads and calls abort() → SIGABRT.
      llmQueue.cancelAll(); // abort signal fires → stopCompletion() via listener
      await llmQueue.waitForIdle(4000); // wait for native thread to wind down
      await releaseChat();
    }
  }

  const modelPath = await getModelPath(size);
  if (!(await RNFS.exists(modelPath))) return false;

  isLoading = true;

  const doLoad = async (): Promise<boolean> => {
    try {
      context = await initLlama({
        model: modelPath,
        n_ctx: MODEL_CONFIG.nCtx,
        n_batch: batchSize,
        n_threads: nThreads,
        use_mlock: false,
      });
      currentModelSize = size;
      currentRuntimeProfile = profile;
      return true;
    } catch {
      context = null;
      currentModelSize = null;
      currentRuntimeProfile = null;
      return false;
    } finally {
      isLoading = false;
      pendingInit = null;
    }
  };

  const promise = doLoad();
  pendingInit = { size, profile, promise };
  return promise;
}

export async function releaseChat(): Promise<void> {
  if (context) {
    await context.release();
    context = null;
    currentModelSize = null;
  }
  currentRuntimeProfile = null;
  pendingInit = null;
}

export function isChatReady(): boolean {
  return context !== null;
}

export function getLoadedModelSize(): ChatModelSize | null {
  return currentModelSize;
}

export function stopGeneration(): void {
  if (context) {
    context.stopCompletion();
  }
}

// ── Core completion (internal — callers should use queued versions) ───

async function completeRaw(
  history: ChatHistoryMessage[],
  language: string,
  onToken?: (token: string) => void,
  options?: SendMessageOptions,
  signal?: AbortSignal,
): Promise<string> {
  if (!context) {
    throw new Error('Chat model not initialized. Call initChat() first.');
  }

  const targetLanguage = options?.targetLanguage ?? (language as 'en' | 'vi');

  const quality = options?.responseQuality ?? 'balanced';
  const reasoning = options?.reasoning ?? false;

  const { prompt, stop } = buildPrompt(
    getSystemPrompt(targetLanguage, quality, reasoning),
    history,
    MODEL_CONFIG.nCtx,
  );

  const perf = await getDevicePerf();
  const qp = resolveQualityParams(quality, perf.tier);

  const nPredict = options?.maxTokens ?? qp.chatMaxTokens;

  // ── In-stream loop / repetition detection ─────────────────────────
  // Qwen3 0.8B can enter thinking loops and never emit <|im_end|>.
  // If a 25-char tail pattern repeats ≥ 4 times in the last 600 chars
  // we kill the completion immediately so the user sees a usable answer.
  const LOOP_MIN_LEN = 150;
  const LOOP_WINDOW = 25;
  const LOOP_MAX_REPEAT = 4;
  const LOOP_SEARCH_LEN = 600;
  let loopDetected = false;

  // Stream filter: strip thinking tags, collect thinking content separately.
  // Tags can arrive split across chunks or mixed with regular text, so parse incrementally.
  // Start false — the loop handles bare </think> (model omits opening tag) by routing
  // everything before the close tag into thinking content.
  let inThinkingBlock = false;
  let accumulated = '';
  let thinkingAccumulated = '';
  let parseBuffer = '';
  const onThinking = options?.reasoning ? options?.onThinking : undefined;

  const pushVisibleText = (text: string) => {
    if (!text) return;
    accumulated += text;
    onToken?.(cleanResponse(accumulated));

    if (!loopDetected && accumulated.length > LOOP_MIN_LEN) {
      const tail = accumulated.slice(-LOOP_SEARCH_LEN);
      const window = tail.slice(-LOOP_WINDOW).trim();
      if (window.length >= Math.floor(LOOP_WINDOW * 0.6)) {
        const escaped = window.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const matches = tail.match(new RegExp(escaped, 'g'));
        if (matches && matches.length >= LOOP_MAX_REPEAT) {
          loopDetected = true;
          context?.stopCompletion();
        }
      }
    }
  };

  const pushThinkingText = (text: string) => {
    if (!text) return;
    thinkingAccumulated += text;
    onThinking?.(cleanResponse(thinkingAccumulated));

    // Detect repetition loops inside <think> blocks — the model can spin forever
    // in hidden reasoning without ever emitting visible text.
    if (!loopDetected && thinkingAccumulated.length > LOOP_MIN_LEN) {
      const tail = thinkingAccumulated.slice(-LOOP_SEARCH_LEN);
      const window = tail.slice(-LOOP_WINDOW).trim();
      if (window.length >= Math.floor(LOOP_WINDOW * 0.6)) {
        const escaped = window.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const matches = tail.match(new RegExp(escaped, 'g'));
        if (matches && matches.length >= LOOP_MAX_REPEAT) {
          loopDetected = true;
          context?.stopCompletion();
        }
      }
    }
  };

  const filteredOnToken = (token: string) => {
    if (signal?.aborted || loopDetected) return;

    parseBuffer += token;

    while (parseBuffer.length > 0) {
      const openIdx = parseBuffer.indexOf('<think>');
      const closeIdx = parseBuffer.indexOf('</think>');

      if (inThinkingBlock) {
        if (closeIdx === -1) {
          const safeLen = Math.max(0, parseBuffer.length - '</think>'.length);
          if (safeLen === 0) break;
          pushThinkingText(parseBuffer.slice(0, safeLen));
          parseBuffer = parseBuffer.slice(safeLen);
          break;
        }

        pushThinkingText(parseBuffer.slice(0, closeIdx));
        parseBuffer = parseBuffer.slice(closeIdx + '</think>'.length);
        inThinkingBlock = false;
        continue;
      }

      // Bare </think> before any <think>: the model emitted thinking without the opening tag.
      // Route everything before </think> to thinking content, then continue as visible text.
      if (closeIdx !== -1 && (openIdx === -1 || closeIdx < openIdx)) {
        pushThinkingText(parseBuffer.slice(0, closeIdx));
        parseBuffer = parseBuffer.slice(closeIdx + '</think>'.length);
        continue;
      }

      if (openIdx === -1) {
        const safeLen = Math.max(0, parseBuffer.length - '<think>'.length);
        if (safeLen === 0) break;
        pushVisibleText(parseBuffer.slice(0, safeLen));
        parseBuffer = parseBuffer.slice(safeLen);
        break;
      }

      pushVisibleText(parseBuffer.slice(0, openIdx));
      parseBuffer = parseBuffer.slice(openIdx + '<think>'.length);
      inThinkingBlock = true;
    }
  };

  const flushRemainingBuffer = () => {
    if (!parseBuffer) return;
    if (inThinkingBlock) {
      const trailing = parseBuffer.replace(/<\/?think>/g, '');
      pushThinkingText(trailing);
    } else {
      const trailing = parseBuffer.replace(/<\/?think>/g, '');
      pushVisibleText(trailing);
    }
    parseBuffer = '';
  };

  // Stop native completion immediately when the abort signal fires so the
  // llmQueue can start the next higher-priority job without waiting out
  // the current generation token budget.
  const abortListener = () => context?.stopCompletion();
  signal?.addEventListener('abort', abortListener);

  try {
    const result = await context.completion(
      {
        prompt,
        n_predict: nPredict,
        temperature: qp.temperature,
        top_p: qp.top_p,
        penalty_repeat: qp.penalty_repeat,
        min_p: qp.min_p,
        stop,
      },
      (data: { token: string }) => {
        filteredOnToken(data.token);
      },
    );

    flushRemainingBuffer();

    const text = cleanResponse(result.text);

    // Detect generic deflections: model refuses/ignores the question instead of answering.
    // A response counts as a deflection when it is short AND starts with a refusal opener.
    const looksLikeDeflection = (t: string): boolean => {
      const s = t.trimStart().toLowerCase();
      return (
        t.length < 150 &&
        /^(xin lỗi|tôi không thể|tôi không biết|i('m| am) (sorry|unable|not able)|i cannot|i don't (have|think)|as an ai)/i.test(
          s,
        )
      );
    };

    // Retry once for empty or deflecting responses
    if (
      (text.length < 10 || looksLikeDeflection(text)) &&
      !signal?.aborted &&
      !loopDetected
    ) {
      accumulated = '';
      thinkingAccumulated = '';
      parseBuffer = '';
      inThinkingBlock = false;
      const retryResult = await context.completion(
        {
          prompt,
          n_predict: nPredict,
          temperature: qp.temperature + 0.1,
          top_p: qp.top_p,
          penalty_repeat: qp.penalty_repeat,
          min_p: qp.min_p,
          stop,
        },
        (data: { token: string }) => {
          filteredOnToken(data.token);
        },
      );
      flushRemainingBuffer();
      return cleanResponse(retryResult.text);
    }

    return cleanResponse(accumulated || text);
  } finally {
    signal?.removeEventListener('abort', abortListener);
  }
}

async function completePromptRaw(
  prompt: string,
  stop: string[],
  qp: {
    temperature: number;
    top_p: number;
    penalty_repeat: number;
    min_p: number;
  },
  nPredict: number,
  onToken?: (token: string) => void,
  onThinking?: (text: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  if (!context) return '';

  const safeOnThinking = onThinking;

  const LOOP_MIN_LEN = 150;
  const LOOP_WINDOW = 25;
  const LOOP_MAX_REPEAT = 4;
  const LOOP_SEARCH_LEN = 600;
  let loopDetected = false;

  // Start false — the loop handles bare </think> (model omits opening tag).
  let inThinkingBlock = false;
  let accumulated = '';
  let thinkingAccumulated = '';
  let parseBuffer = '';

  const pushVisibleText = (text: string) => {
    if (!text) return;
    accumulated += text;
    onToken?.(cleanResponse(accumulated));

    if (!loopDetected && accumulated.length > LOOP_MIN_LEN) {
      const tail = accumulated.slice(-LOOP_SEARCH_LEN);
      const window = tail.slice(-LOOP_WINDOW).trim();
      if (window.length >= Math.floor(LOOP_WINDOW * 0.6)) {
        const escaped = window.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const matches = tail.match(new RegExp(escaped, 'g'));
        if (matches && matches.length >= LOOP_MAX_REPEAT) {
          loopDetected = true;
          context?.stopCompletion();
        }
      }
    }
  };

  const pushThinkingText = (text: string) => {
    if (!text) return;
    thinkingAccumulated += text;
    safeOnThinking?.(cleanResponse(thinkingAccumulated));
  };

  const filteredOnToken = (token: string) => {
    if (signal?.aborted || loopDetected) return;

    parseBuffer += token;

    while (parseBuffer.length > 0) {
      const openIdx = parseBuffer.indexOf('<think>');
      const closeIdx = parseBuffer.indexOf('</think>');

      if (inThinkingBlock) {
        if (closeIdx === -1) {
          const safeLen = Math.max(0, parseBuffer.length - '</think>'.length);
          if (safeLen === 0) break;
          pushThinkingText(parseBuffer.slice(0, safeLen));
          parseBuffer = parseBuffer.slice(safeLen);
          break;
        }

        pushThinkingText(parseBuffer.slice(0, closeIdx));
        parseBuffer = parseBuffer.slice(closeIdx + '</think>'.length);
        inThinkingBlock = false;
        continue;
      }

      // Bare </think> before any <think>: the model emitted thinking without the opening tag.
      // Route everything before </think> to thinking content, then continue as visible text.
      if (closeIdx !== -1 && (openIdx === -1 || closeIdx < openIdx)) {
        pushThinkingText(parseBuffer.slice(0, closeIdx));
        parseBuffer = parseBuffer.slice(closeIdx + '</think>'.length);
        continue;
      }

      if (openIdx === -1) {
        const safeLen = Math.max(0, parseBuffer.length - '<think>'.length);
        if (safeLen === 0) break;
        pushVisibleText(parseBuffer.slice(0, safeLen));
        parseBuffer = parseBuffer.slice(safeLen);
        break;
      }

      pushVisibleText(parseBuffer.slice(0, openIdx));
      parseBuffer = parseBuffer.slice(openIdx + '<think>'.length);
      inThinkingBlock = true;
    }
  };

  const flushRemainingBuffer = () => {
    if (!parseBuffer) return;
    if (inThinkingBlock) {
      const trailing = parseBuffer.replace(/<\/?think>/g, '');
      pushThinkingText(trailing);
    } else {
      const trailing = parseBuffer.replace(/<\/?think>/g, '');
      pushVisibleText(trailing);
    }
    parseBuffer = '';
  };

  const runOnce = async (temperature: number) => {
    const result = await context!.completion(
      {
        prompt,
        n_predict: nPredict,
        temperature,
        top_p: qp.top_p,
        penalty_repeat: qp.penalty_repeat,
        min_p: qp.min_p,
        stop,
      },
      (data: { token: string }) => {
        filteredOnToken(data.token);
      },
    );
    flushRemainingBuffer();
    return cleanResponse(result.text);
  };

  const abortListener = () => context?.stopCompletion();
  signal?.addEventListener('abort', abortListener);

  try {
    const text = await runOnce(qp.temperature);

    if (text.length < 10 && !signal?.aborted && !loopDetected) {
      accumulated = '';
      thinkingAccumulated = '';
      parseBuffer = '';
      inThinkingBlock = false;
      return runOnce(qp.temperature + 0.1);
    }

    return cleanResponse(accumulated || text);
  } finally {
    signal?.removeEventListener('abort', abortListener);
  }
}

// ── Queued public API ─────────────────────────────────────────────────

/**
 * Send a chat message through the LLM queue.
 * Returns { promise, cancel } so callers can await and cancel.
 */
export function sendMessage(
  history: ChatHistoryMessage[],
  language: string,
  onToken?: (token: string) => void,
  options?: SendMessageOptions,
): { promise: Promise<string>; cancel: () => void } {
  const jobId = `chat_${Date.now()}`;
  return llmQueue.enqueue(
    jobId,
    signal => completeRaw(history, language, onToken, options, signal),
    'interactive',
  );
}

/**
 * Generate acne information from scan results (queued).
 */
export function getAcneInfo(
  acneTypes: string[],
  language: string,
  onToken?: (token: string) => void,
  options?: SendMessageOptions,
): { promise: Promise<string>; cancel: () => void } {
  const userContent = buildAcneInfoMessage(acneTypes, language);
  return sendMessage(
    [{ role: 'user', content: userContent }],
    language,
    onToken,
    options,
  );
}

/**
 * Generate follow-up suggestions (queued, fast).
 */
export function generateSuggestions(
  lastReply: string,
  language: string = 'en',
  options?: QuickGenerationOptions,
): { promise: Promise<string[]>; cancel: () => void } {
  const jobId = `suggestions_${Date.now()}`;
  return llmQueue.enqueue<string[]>(
    jobId,
    async signal => {
      if (!context || signal.aborted) return [];

      const quality = options?.responseQuality ?? 'balanced';
      const perf = await getDevicePerf();
      const qp = resolveQualityParams(quality, perf.tier);

      const { systemPrompt, userContent } = buildSuggestionsPrompt(
        lastReply,
        language,
      );
      const { prompt, stop } = buildPrompt(systemPrompt, [
        { role: 'user', content: userContent },
      ]);

      try {
        const result = await context.completion({
          prompt,
          n_predict: options?.maxTokens ?? qp.suggestionsMaxTokens,
          temperature: qp.temperature,
          top_p: qp.top_p,
          penalty_repeat: qp.penalty_repeat,
          min_p: qp.min_p,
          stop,
        });

        const text = cleanResponse(result.text.trim());
        const lines = text
          .split('\n')
          .map((l: string) => l.replace(/^[\s\-•*\d.)]+/, '').trim())
          .map((l: string) =>
            l
              .replace(/\*\*([^*]+)\*\*/g, '$1')
              .replace(/\*([^*]+)\*/g, '$1')
              .replace(/^#+\s*/, '')
              .replace(/`([^`]+)`/g, '$1'),
          )
          .filter((l: string) => l.length > 5 && l.length < 100);

        return lines.slice(0, 3);
      } catch {
        return [];
      }
    },
    'background',
  );
}

/**
 * Generate a short home screen subtitle via LLM (queued, fast).
 */
export function generateHomeSubtitle(
  language: string = 'en',
  options?: AuxiliaryGenerationOptions,
): { promise: Promise<string>; cancel: () => void } {
  const jobId = `subtitle_${Date.now()}`;
  return llmQueue.enqueue<string>(
    jobId,
    async signal => {
      if (!context || signal.aborted) return '';

      const { systemPrompt, userContent } = buildHomeSubtitlePrompt(
        language,
        options?.reasoning ?? false,
      );
      const { prompt, stop } = buildPrompt(systemPrompt, [
        { role: 'user', content: userContent },
      ]);

      const quality = options?.responseQuality ?? 'balanced';
      const perf = await getDevicePerf();
      const qp = resolveQualityParams(quality, perf.tier);
      const maxTokens = options?.maxTokens ?? qp.subtitleMaxTokens;

      try {
        const text = await completePromptRaw(
          prompt,
          stop,
          {
            temperature: qp.temperature,
            top_p: qp.top_p,
            penalty_repeat: qp.penalty_repeat,
            min_p: qp.min_p,
          },
          maxTokens,
          options?.onToken,
          options?.onThinking,
          signal,
        );
        return cleanResponse(text.trim()).split('\n')[0].trim();
      } catch {
        return '';
      }
    },
    'background',
  );
}

/**
 * Generate dynamic chat questions via LLM (queued, fast).
 */
export function generateDynamicQuestions(
  language: string = 'en',
  options?: QuickGenerationOptions,
): {
  promise: Promise<string[]>;
  cancel: () => void;
} {
  const jobId = `questions_${Date.now()}`;
  return llmQueue.enqueue<string[]>(
    jobId,
    async signal => {
      if (!context || signal.aborted) return [];

      const quality = options?.responseQuality ?? 'balanced';
      const perf = await getDevicePerf();
      const qp = resolveQualityParams(quality, perf.tier);

      const { systemPrompt, userContent } =
        buildDynamicQuestionsPrompt(language);
      const { prompt, stop } = buildPrompt(systemPrompt, [
        { role: 'user', content: userContent },
      ]);

      try {
        const result = await context.completion({
          prompt,
          n_predict: options?.maxTokens ?? qp.dynamicQuestionsMaxTokens,
          temperature: qp.temperature,
          top_p: qp.top_p,
          penalty_repeat: qp.penalty_repeat,
          min_p: qp.min_p,
          stop,
        });
        const text = cleanResponse(result.text.trim());
        const lines = text
          .split('\n')
          .map((l: string) => l.replace(/^[\s\-•*\d.)]+/, '').trim())
          .map((l: string) =>
            l
              .replace(/\*\*([^*]+)\*\*/g, '$1')
              .replace(/\*([^*]+)\*/g, '$1')
              .replace(/^#+\s*/, '')
              .replace(/`([^`]+)`/g, '$1'),
          )
          .filter((l: string) => l.length > 5 && l.length < 100);
        return lines.slice(0, 4);
      } catch {
        return [];
      }
    },
    'background',
  );
}

/**
 * Generate a scan history summary via LLM (queued).
 */
export function generateHistorySummary(
  historySummary: string,
  language: string = 'en',
  options?: AuxiliaryGenerationOptions,
): { promise: Promise<string>; cancel: () => void } {
  const jobId = `history_${Date.now()}`;
  return llmQueue.enqueue<string>(
    jobId,
    async signal => {
      if (!context || signal.aborted) return '';

      const { systemPrompt, userContent } = buildHistorySummaryPrompt(
        historySummary,
        language,
        options?.reasoning ?? false,
      );
      const { prompt, stop } = buildPrompt(systemPrompt, [
        { role: 'user', content: userContent },
      ]);

      try {
        return cleanResponse(
          (
            await completePromptRaw(
              prompt,
              stop,
              {
                temperature: HISTORY_SUMMARY_LLM_PARAMS.temperature,
                top_p: HISTORY_SUMMARY_LLM_PARAMS.top_p,
                penalty_repeat: HISTORY_SUMMARY_LLM_PARAMS.penalty_repeat,
                min_p: HISTORY_SUMMARY_LLM_PARAMS.min_p,
              },
              options?.maxTokens ?? HISTORY_SUMMARY_LLM_PARAMS.maxTokens,
              options?.onToken,
              options?.onThinking,
              signal,
            )
          ).trim(),
        );
      } catch {
        return '';
      }
    },
    'background',
  );
}
