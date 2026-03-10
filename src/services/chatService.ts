/**
 * On-device LLM chat service using llama.rn (llama.cpp React Native binding).
 * Model configs and prompts live in chatConfig.ts.
 * Models are downloaded from HuggingFace with resume support.
 */
import { initLlama, LlamaContext } from 'llama.rn';
import RNFS from 'react-native-fs';
import type { ChatModelSize, ResponseQuality } from '@/types';
import {
  MODEL_CONFIGS,
  SKINCARE_KEYWORDS,
  getSystemPrompt,
} from './chatConfig';
import { getDevicePerf, type DevicePerfConfig } from '@/utils/devicePerf';

export { MODEL_CONFIGS } from './chatConfig';

export type ChatRuntimeProfile = 'chat' | 'analysis';

export interface InitChatOptions {
  profile?: ChatRuntimeProfile;
  responseQuality?: ResponseQuality;
}

const CHAT_BATCH_SIZES: Record<ChatRuntimeProfile, number> = {
  chat: 512,
  analysis: 256,
};

/** Temperature & top_p per quality preset */
const QUALITY_PARAMS: Record<
  ResponseQuality,
  { temperature: number; top_p: number; maxTokensMul: number }
> = {
  fast: { temperature: 0.5, top_p: 0.85, maxTokensMul: 0.6 },
  balanced: { temperature: 0.7, top_p: 0.9, maxTokensMul: 1.0 },
  quality: { temperature: 0.8, top_p: 0.95, maxTokensMul: 1.4 },
};

// ── State ─────────────────────────────────────────────────────────────

let context: LlamaContext | null = null;
let isLoading = false;
let currentModelSize: ChatModelSize | null = null;
let currentRuntimeProfile: ChatRuntimeProfile | null = null;
let activeDownloadJobId: number | null = null;

// Pending init promise — allows concurrent callers to await the same load
let pendingInit: {
  size: ChatModelSize;
  profile: ChatRuntimeProfile;
  promise: Promise<boolean>;
} | null = null;

// Singleton download state — prevents duplicate concurrent downloads
let activeDownload: {
  size: ChatModelSize;
  promise: Promise<boolean>;
  listeners: Set<(progress: number) => void>;
} | null = null;

function getModelPath(size: ChatModelSize): string {
  return `${RNFS.DocumentDirectoryPath}/${MODEL_CONFIGS[size].filename}`;
}

function getPartialPath(size: ChatModelSize): string {
  return `${RNFS.DocumentDirectoryPath}/${MODEL_CONFIGS[size].filename}.partial`;
}

/**
 * Check if the model file exists in the app's document directory (fully downloaded).
 */
export async function isModelAvailable(size: ChatModelSize): Promise<boolean> {
  return RNFS.exists(getModelPath(size));
}

/**
 * Download a model from HuggingFace with resume support.
 * Singleton: if a download for the same model is already running,
 * new callers subscribe to the same download's progress instead of
 * starting a duplicate. Continues in background when the screen is off.
 */
export async function downloadModel(
  size: ChatModelSize,
  onProgress?: (progress: number) => void,
): Promise<boolean> {
  const destPath = getModelPath(size);

  // Already fully downloaded
  if (await RNFS.exists(destPath)) return true;

  // If a download for this model is already active, just subscribe
  if (activeDownload && activeDownload.size === size) {
    if (onProgress) activeDownload.listeners.add(onProgress);
    try {
      return await activeDownload.promise;
    } finally {
      if (onProgress) activeDownload?.listeners.delete(onProgress);
    }
  }

  // Cancel any download for a different model
  if (activeDownload && activeDownload.size !== size) {
    cancelDownload();
  }

  const listeners = new Set<(progress: number) => void>();
  if (onProgress) listeners.add(onProgress);

  const doDownload = async (): Promise<boolean> => {
    const config = MODEL_CONFIGS[size];
    const partialPath = getPartialPath(size);
    try {
      let existingBytes = 0;
      if (await RNFS.exists(partialPath)) {
        const stat = await RNFS.stat(partialPath);
        existingBytes = Number(stat.size);
      }

      const headers: Record<string, string> = {};
      if (existingBytes > 0) {
        headers.Range = `bytes=${existingBytes}-`;
      }

      const downloadResult = RNFS.downloadFile({
        fromUrl: config.downloadUrl,
        toFile: partialPath,
        headers,
        background: true,
        discretionary: false,
        begin: () => {},
        progress: res => {
          const totalBytes = existingBytes + res.contentLength;
          const downloadedBytes = existingBytes + res.bytesWritten;
          if (totalBytes > 0) {
            const p = downloadedBytes / totalBytes;
            listeners.forEach(fn => fn(p));
          }
        },
        progressInterval: 500,
        progressDivider: 0,
        resumable: () => {},
        connectionTimeout: 30000,
        readTimeout: 60000,
      });

      activeDownloadJobId = downloadResult.jobId;
      const result = await downloadResult.promise;
      activeDownloadJobId = null;

      if (result.statusCode === 200 || result.statusCode === 206) {
        await RNFS.moveFile(partialPath, destPath);
        return true;
      }
      return false;
    } catch {
      activeDownloadJobId = null;
      return false;
    } finally {
      activeDownload = null;
    }
  };

  const promise = doDownload();
  activeDownload = { size, promise, listeners };
  return promise;
}

/**
 * Cancel an ongoing model download.
 */
export function cancelDownload(): void {
  if (activeDownloadJobId != null) {
    RNFS.stopDownload(activeDownloadJobId);
    activeDownloadJobId = null;
  }
  activeDownload = null;
}

/** Check if a download is currently in progress */
export function isDownloadActive(): boolean {
  return activeDownload !== null;
}

/**
 * Delete a downloaded model to free storage.
 */
export async function deleteModel(size: ChatModelSize): Promise<void> {
  const destPath = getModelPath(size);
  const partialPath = getPartialPath(size);
  if (await RNFS.exists(destPath)) await RNFS.unlink(destPath);
  if (await RNFS.exists(partialPath)) await RNFS.unlink(partialPath);
}

export async function initChat(
  size: ChatModelSize,
  options?: InitChatOptions,
): Promise<boolean> {
  const profile = options?.profile ?? 'chat';
  const baseBatch = CHAT_BATCH_SIZES[profile];

  // Auto-tune based on device RAM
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

  // If already loading the same model, wait for that to finish
  if (
    isLoading &&
    pendingInit?.size === size &&
    pendingInit.profile === profile
  ) {
    return pendingInit.promise;
  }

  // If loading a different model, wait then release
  if (isLoading && pendingInit) {
    await pendingInit.promise;
  }

  // Release previous model if switching
  if (
    context &&
    (currentModelSize !== size || currentRuntimeProfile !== profile)
  ) {
    await releaseChat();
  }

  const modelPath = getModelPath(size);
  if (!(await RNFS.exists(modelPath))) return false;

  const config = MODEL_CONFIGS[size];
  isLoading = true;

  const doLoad = async (): Promise<boolean> => {
    try {
      context = await initLlama({
        model: modelPath,
        n_ctx: config.nCtx,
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

/**
 * Stop the current LLM generation.
 */
export function stopGeneration(): void {
  if (context) {
    context.stopCompletion();
  }
}

/**
 * Quick keyword-based relevance check.
 */
export function isRelevantQuery(text: string, hasHistory: boolean): boolean {
  if (text.length < 15) return true;
  if (hasHistory) return true;
  const lower = text.toLowerCase();
  return SKINCARE_KEYWORDS.some(kw => lower.includes(kw));
}

// ── Chat completion ───────────────────────────────────────────────────

export interface ChatHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface SendMessageOptions {
  maxTokens?: number;
  responseQuality?: ResponseQuality;
  targetLanguage?: 'en' | 'vi';
  verifyRelevance?: boolean;
}

const VIETNAMESE_WORD_HINTS = [
  'toi',
  'minh',
  'mun',
  'da',
  'mat',
  'lam',
  'sao',
  'nao',
  'khong',
  'giup',
  'tri',
  'tham',
  'cham',
  'soc',
  'ngua',
  'viem',
  'dau',
  'den',
  'trang',
] as const;

const MATCH_STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'your',
  'about',
  'what',
  'when',
  'where',
  'which',
  'from',
  'have',
  'does',
  'should',
  'would',
  'could',
  'there',
  'them',
  'they',
  'need',
  'help',
  'please',
  'toi',
  'minh',
  'ban',
  'cua',
  'nhung',
  'khong',
  'lam',
  'sao',
  'nay',
  'khi',
  'cho',
  'voi',
  'mot',
]);

function stripVietnamese(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function detectPreferredLanguage(
  text: string,
  fallback: 'en' | 'vi',
): 'en' | 'vi' {
  const trimmed = text.trim();
  if (!trimmed) return fallback;

  const viPattern =
    /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
  if (viPattern.test(trimmed)) return 'vi';

  const normalized = stripVietnamese(trimmed.toLowerCase());
  const words = normalized.split(/[^a-z]+/).filter(Boolean);
  const viHits = words.filter(word =>
    VIETNAMESE_WORD_HINTS.includes(
      word as (typeof VIETNAMESE_WORD_HINTS)[number],
    ),
  );

  if (viHits.length >= 2) return 'vi';
  return fallback;
}

function getLastUserMessage(history: ChatHistoryMessage[]): string {
  for (let index = history.length - 1; index >= 0; index -= 1) {
    if (history[index].role === 'user') {
      return history[index].content;
    }
  }
  return '';
}

function tokenizeForMatch(text: string): string[] {
  return stripVietnamese(text.toLowerCase())
    .split(/[^a-z0-9]+/)
    .filter(token => token.length >= 3 && !MATCH_STOP_WORDS.has(token));
}

export function verifyResponseMatchesQuestion(
  question: string,
  response: string,
): boolean {
  if (question.trim().length < 10 || response.trim().length < 20) {
    return true;
  }

  const questionTokens = Array.from(new Set(tokenizeForMatch(question)));
  if (questionTokens.length === 0) return true;

  const responseTokens = new Set(tokenizeForMatch(response));
  const overlapCount = questionTokens.filter(token =>
    responseTokens.has(token),
  ).length;

  return overlapCount >= Math.min(2, questionTokens.length);
}

/**
 * Build a prompt string using ChatML template for the loaded model.
 */
function buildPrompt(
  systemPrompt: string,
  history: ChatHistoryMessage[],
  nCtx: number = 2048,
): { prompt: string; stop: string[] } {
  const maxTurns = nCtx <= 1024 ? 2 : 6;
  const recent = history.slice(-maxTurns);

  // ChatML format (Qwen3.5)
  let prompt = `<|im_start|>system\n${systemPrompt}<|im_end|>\n`;
  for (const msg of recent) {
    prompt += `<|im_start|>${msg.role}\n${msg.content}<|im_end|>\n`;
  }
  prompt += '<|im_start|>assistant\n';
  return { prompt, stop: ['<|im_end|>', '<|im_start|>'] };
}

/**
 * Clean up excessive whitespace and formatting artifacts from model output.
 */
function cleanResponse(text: string): string {
  let cleaned = text;
  // Remove thinking tags
  cleaned = cleaned.replace(/<think>[\s\S]*?<\/think>/g, '');
  cleaned = cleaned.replace(/<think>[\s\S]*/g, '');
  // Collapse 3+ newlines to 2
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n');
  // Remove whitespace-only lines
  cleaned = cleaned.replace(/^[ \t]+$/gm, '');
  // Remove leading blank lines
  cleaned = cleaned.replace(/^\n+/, '');
  // Remove trailing blank lines
  cleaned = cleaned.replace(/\n+$/, '');
  return cleaned.trim();
}

/**
 * Send a message with conversation history context.
 */
export async function sendMessage(
  history: ChatHistoryMessage[],
  language: string,
  onToken?: (token: string) => void,
  options?: SendMessageOptions,
  _attempt = 0,
): Promise<string> {
  if (!context) {
    throw new Error('Chat model not initialized. Call initChat() first.');
  }

  const targetLanguage =
    options?.targetLanguage ??
    detectPreferredLanguage(
      getLastUserMessage(history),
      language as 'en' | 'vi',
    );
  const retryInstruction =
    _attempt > 0
      ? `\nRetry constraints: respond fully in ${
          targetLanguage === 'vi' ? 'Vietnamese' : 'English'
        } and answer the latest user request directly.`
      : '';

  const { prompt, stop } = buildPrompt(
    `${getSystemPrompt(targetLanguage)}${retryInstruction}`,
    history,
    currentModelSize ? MODEL_CONFIGS[currentModelSize].nCtx : 2048,
  );

  const quality = options?.responseQuality ?? 'balanced';
  const qp = QUALITY_PARAMS[quality];

  const nPredict = options?.maxTokens
    ? Math.round(options.maxTokens * qp.maxTokensMul)
    : Math.round(
        (currentModelSize && MODEL_CONFIGS[currentModelSize].nCtx <= 1024
          ? 400
          : 768) * qp.maxTokensMul,
      );

  // Filter out thinking tags and clean whitespace from streamed tokens
  let inThinkingBlock = false;
  let accumulated = '';
  const filteredOnToken = (token: string) => {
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
      // Send cleaned version for display
      onToken?.(cleanResponse(accumulated));
    }
  };

  const result = await context.completion(
    {
      prompt,
      n_predict: nPredict,
      temperature: _attempt === 0 ? qp.temperature : qp.temperature + 0.1,
      top_p: qp.top_p,
      stop,
    },
    (data: { token: string }) => {
      filteredOnToken(data.token);
    },
  );

  let text = cleanResponse(result.text);

  // Auto-retry up to 2 times for empty or wrong-language responses
  if (_attempt < 2) {
    if (text.length < 10) {
      return sendMessage(history, language, onToken, options, _attempt + 1);
    }
    if (text.length > 20 && !verifyResponseLanguage(text, targetLanguage)) {
      // Already correct language → keep; wrong → retry with slightly higher temperature
      return sendMessage(history, language, onToken, options, _attempt + 1);
    }
    if (options?.verifyRelevance) {
      const lastUserMessage = getLastUserMessage(history);
      if (!verifyResponseMatchesQuestion(lastUserMessage, text)) {
        return sendMessage(history, language, onToken, options, _attempt + 1);
      }
    }
  }
  return text;
}

/**
 * Generate acne information from scan results.
 */
export async function getAcneInfo(
  acneTypes: string[],
  language: string,
  onToken?: (token: string) => void,
  options?: SendMessageOptions,
): Promise<string> {
  const typesStr = acneTypes.join(', ');
  const langNote = language === 'vi' ? ' Respond in Vietnamese.' : '';
  const userContent = `I was diagnosed with: ${typesStr}. For each type, explain what it is, causes, and treatments.${langNote}`;

  return sendMessage(
    [{ role: 'user', content: userContent }],
    language,
    onToken,
    options,
  );
}

// ── Follow-up suggestions ─────────────────────────────────────────────

/**
 * Heuristic check: does the response match the expected language?
 * For Vietnamese, look for diacritical chars. For English, ensure
 * the text isn't predominantly Vietnamese.
 */
export function verifyResponseLanguage(
  text: string,
  expectedLang: string,
): boolean {
  if (text.length < 20) return true; // too short to judge
  const viPattern =
    /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
  const viMatches = (text.match(viPattern) || []).length;
  const ratio = viMatches / text.length;
  if (expectedLang === 'vi') return ratio > 0.01;
  return ratio < 0.01;
}

/**
 * Use the loaded LLM to generate 3 dynamic follow-up questions
 * based on the last assistant reply. Fast: limited to 150 tokens.
 */
export async function generateSuggestions(
  lastReply: string,
  language: string,
): Promise<string[]> {
  if (!context) return [];

  const excerpt = lastReply.slice(0, 400).replace(/\n+/g, ' ').trim();
  const langNote =
    language === 'vi' ? 'Write in Vietnamese.' : 'Write in English.';

  const sysPrompt =
    'You are a skincare assistant. Generate concise follow-up questions.';
  const userContent = `Based on this skincare answer: "${excerpt}"\n\nWrite exactly 3 short follow-up questions (one per line, no numbering). ${langNote}`;

  const { prompt, stop } = buildPrompt(sysPrompt, [
    { role: 'user', content: userContent },
  ]);

  const run = async (attempt = 0): Promise<string[]> => {
    try {
      const result = await context!.completion({
        prompt,
        n_predict: 100,
        temperature: 0.8 + attempt * 0.1,
        top_p: 0.9,
        stop,
      });

      let text = result.text.trim();
      text = cleanResponse(text);

      // Retry if wrong language (up to 2 times)
      if (
        attempt < 2 &&
        text.length > 20 &&
        !verifyResponseLanguage(text, language)
      ) {
        return run(attempt + 1);
      }

      const lines = text
        .split('\n')
        .map((l: string) => l.replace(/^[\s\-•*\d.)]+/, '').trim())
        .filter((l: string) => l.length > 5 && l.length < 100);

      return lines.slice(0, 3);
    } catch {
      return [];
    }
  };
  return run();
}
