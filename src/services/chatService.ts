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
  QUALITY_PARAMS,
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
export { MODEL_CONFIG } from '@/configs/llm';
export type { ChatRuntimeProfile } from '@/configs/llm';
export type { ChatHistoryMessage } from '@/configs/prompts';
export {
  isModelAvailable,
  deleteModel,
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

  if (
    context &&
    (currentModelSize !== size || currentRuntimeProfile !== profile)
  ) {
    await releaseChat();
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

  const qp = QUALITY_PARAMS[quality];

  const nPredict = options?.maxTokens ?? (MODEL_CONFIG.nCtx <= 1024 ? 400 : 768);

  // ── In-stream loop / repetition detection ─────────────────────────
  // Qwen3 0.8B can enter thinking loops and never emit <|im_end|>.
  // If a 25-char tail pattern repeats ≥ 4 times in the last 600 chars
  // we kill the completion immediately so the user sees a usable answer.
  const LOOP_MIN_LEN    = 150;
  const LOOP_WINDOW     = 25;
  const LOOP_MAX_REPEAT = 4;
  const LOOP_SEARCH_LEN = 600;
  let loopDetected = false;

  // Stream filter: strip thinking tags
  let inThinkingBlock = false;
  let accumulated = '';
  const filteredOnToken = (token: string) => {
    if (signal?.aborted || loopDetected) return;
    if (token.includes('<think>')) {
      inThinkingBlock = true;
      return;
    }
    if (token.includes('</think>')) {
      inThinkingBlock = false;
      return;
    }
    if (!inThinkingBlock) {
      accumulated += token;
      onToken?.(cleanResponse(accumulated));

      // Loop detection — only check once we have enough text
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
    }
  };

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

  const text = cleanResponse(result.text);

  // Retry once for empty responses (no language/relevance checks)
  if (text.length < 10 && !signal?.aborted && !loopDetected) {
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
    return cleanResponse(retryResult.text);
  }

  return text;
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
  return llmQueue.enqueue(jobId, signal =>
    completeRaw(history, language, onToken, options, signal),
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
): { promise: Promise<string[]>; cancel: () => void } {
  const jobId = `suggestions_${Date.now()}`;
  return llmQueue.enqueue<string[]>(jobId, async signal => {
    if (!context || signal.aborted) return [];

    const { systemPrompt, userContent } = buildSuggestionsPrompt(lastReply, language);
    const { prompt, stop } = buildPrompt(systemPrompt, [
      { role: 'user', content: userContent },
    ]);

    try {
      const result = await context.completion({
        prompt,
        n_predict: 100,
        temperature: 0.8,
        top_p: 0.9,
        stop,
      });

      const text = cleanResponse(result.text.trim());
      const lines = text
        .split('\n')
        .map((l: string) => l.replace(/^[\s\-•*\d.)]+/, '').trim())
        .filter((l: string) => l.length > 5 && l.length < 100);

      return lines.slice(0, 3);
    } catch {
      return [];
    }
  });
}

/**
 * Generate a short home screen subtitle via LLM (queued, fast).
 */
export function generateHomeSubtitle(
  language: string = 'en',
): { promise: Promise<string>; cancel: () => void } {
  const jobId = `subtitle_${Date.now()}`;
  return llmQueue.enqueue<string>(jobId, async signal => {
    if (!context || signal.aborted) return '';

    const { systemPrompt, userContent } = buildHomeSubtitlePrompt(language);
    const { prompt, stop } = buildPrompt(systemPrompt, [
      { role: 'user', content: userContent },
    ]);

    try {
      const result = await context.completion({
        prompt,
        n_predict: 60,
        temperature: 0.9,
        top_p: 0.9,
        stop,
      });
      return cleanResponse(result.text.trim()).split('\n')[0].trim();
    } catch {
      return '';
    }
  });
}

/**
 * Generate dynamic chat questions via LLM (queued, fast).
 */
export function generateDynamicQuestions(
  language: string = 'en',
): { promise: Promise<string[]>; cancel: () => void } {
  const jobId = `questions_${Date.now()}`;
  return llmQueue.enqueue<string[]>(jobId, async signal => {
    if (!context || signal.aborted) return [];

    const { systemPrompt, userContent } = buildDynamicQuestionsPrompt(language);
    const { prompt, stop } = buildPrompt(systemPrompt, [
      { role: 'user', content: userContent },
    ]);

    try {
      const result = await context.completion({
        prompt,
        n_predict: 120,
        temperature: 0.9,
        top_p: 0.9,
        stop,
      });
      const text = cleanResponse(result.text.trim());
      const lines = text
        .split('\n')
        .map((l: string) => l.replace(/^[\s\-•*\d.)]+/, '').trim())
        .filter((l: string) => l.length > 5 && l.length < 100);
      return lines.slice(0, 4);
    } catch {
      return [];
    }
  });
}

/**
 * Generate a scan history summary via LLM (queued).
 */
export function generateHistorySummary(
  historySummary: string,
  language: string = 'en',
): { promise: Promise<string>; cancel: () => void } {
  const jobId = `history_${Date.now()}`;
  return llmQueue.enqueue<string>(jobId, async signal => {
    if (!context || signal.aborted) return '';

    const { systemPrompt, userContent } = buildHistorySummaryPrompt(
      historySummary,
      language,
    );
    const { prompt, stop } = buildPrompt(systemPrompt, [
      { role: 'user', content: userContent },
    ]);

    try {
      const result = await context.completion({
        prompt,
        n_predict: 200,
        temperature: 0.7,
        top_p: 0.9,
        stop,
      });
      return cleanResponse(result.text.trim());
    } catch {
      return '';
    }
  });
}
