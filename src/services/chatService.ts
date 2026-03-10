/**
 * On-device LLM chat service using llama.rn (llama.cpp React Native binding).
 * Model configs and prompts live in chatConfig.ts.
 */
import { initLlama, LlamaContext } from 'llama.rn';
import { NativeModules, NativeEventEmitter } from 'react-native';
import RNFS from 'react-native-fs';
import type { ChatModelSize } from '@/types';
import {
  MODEL_CONFIGS,
  SKINCARE_KEYWORDS,
  getSystemPrompt,
} from './chatConfig';

export { MODEL_CONFIGS } from './chatConfig';

const { AssetPackModule } = NativeModules;

// ── State ─────────────────────────────────────────────────────────────

let context: LlamaContext | null = null;
let isLoading = false;
let currentModelSize: ChatModelSize | null = null;

function getModelPath(size: ChatModelSize): string {
  return `${RNFS.DocumentDirectoryPath}/${MODEL_CONFIGS[size].filename}`;
}

/**
 * Check if the model file exists in the app's document directory (already copied).
 */
export async function isModelAvailable(size: ChatModelSize): Promise<boolean> {
  return RNFS.exists(getModelPath(size));
}

/**
 * Check if the asset pack is installed (available on device).
 */
export async function isAssetPackAvailable(
  size: ChatModelSize,
): Promise<boolean> {
  try {
    return await AssetPackModule.isPackAvailable(MODEL_CONFIGS[size].packName);
  } catch {
    return false;
  }
}

/**
 * Copy model from the Play Asset Delivery pack to the app's document directory.
 * For install-time packs, the asset is already on device after app installation.
 * Returns true if the model is ready at the document path.
 */
export async function copyModelFromAssetPack(
  size: ChatModelSize,
): Promise<boolean> {
  const dest = getModelPath(size);
  if (await RNFS.exists(dest)) return true;

  const config = MODEL_CONFIGS[size];
  try {
    const path = await AssetPackModule.copyModelToFiles(
      config.packName,
      config.filename,
      config.filename,
    );
    return path != null;
  } catch {
    return false;
  }
}

/**
 * Request download of a fast-follow or on-demand asset pack.
 */
export async function requestOnDemandModel(
  size: ChatModelSize,
  onProgress?: (progress: number) => void,
): Promise<boolean> {
  const config = MODEL_CONFIGS[size];

  // Check if already available
  if (await isAssetPackAvailable(size)) return true;

  try {
    let subscription: any;
    if (onProgress) {
      const eventEmitter = new NativeEventEmitter(AssetPackModule);
      subscription = eventEmitter.addListener('assetPackProgress', event => {
        if (event.packName === config.packName && event.totalBytes > 0) {
          onProgress(event.bytesDownloaded / event.totalBytes);
        }
      });
    }

    const success = await AssetPackModule.requestAssetPack(config.packName);
    subscription?.remove();
    return success;
  } catch {
    return false;
  }
}

export async function initChat(size: ChatModelSize): Promise<boolean> {
  if (context && currentModelSize === size) return true;
  if (isLoading) return false;

  // Release previous model if switching
  if (context && currentModelSize !== size) {
    await releaseChat();
  }

  const modelPath = getModelPath(size);
  if (!(await RNFS.exists(modelPath))) return false;

  const config = MODEL_CONFIGS[size];
  isLoading = true;
  try {
    context = await initLlama({
      model: modelPath,
      n_ctx: config.nCtx,
      n_batch: 256,
      n_threads: 4,
      use_mlock: false,
    });
    currentModelSize = size;
    isLoading = false;
    return true;
  } catch {
    isLoading = false;
    context = null;
    currentModelSize = null;
    return false;
  }
}

export async function releaseChat(): Promise<void> {
  if (context) {
    await context.release();
    context = null;
    currentModelSize = null;
  }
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

/**
 * Build a prompt string using the correct template for the loaded model.
 * Gemma3: <start_of_turn>/<end_of_turn>
 * Qwen3.5: ChatML (<|im_start|>/<|im_end|>)
 */
function buildPrompt(
  systemPrompt: string,
  history: ChatHistoryMessage[],
): { prompt: string; stop: string[] } {
  const recent = history.slice(-10);
  const config = currentModelSize ? MODEL_CONFIGS[currentModelSize] : null;

  if (config?.promptFormat === 'gemma') {
    // Gemma 3 format
    let prompt = `<start_of_turn>user\n${systemPrompt}\n\n`;
    for (let i = 0; i < recent.length; i++) {
      const msg = recent[i];
      if (msg.role === 'user') {
        if (i > 0) prompt += `<start_of_turn>user\n`;
        prompt += `${msg.content}<end_of_turn>\n`;
      } else {
        prompt += `<start_of_turn>model\n${msg.content}<end_of_turn>\n`;
      }
    }
    prompt += '<start_of_turn>model\n';
    return { prompt, stop: ['<end_of_turn>', '<start_of_turn>'] };
  }

  // ChatML format (Qwen3.5, default)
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
  _attempt = 0,
): Promise<string> {
  if (!context) {
    throw new Error('Chat model not initialized. Call initChat() first.');
  }

  const { prompt, stop } = buildPrompt(getSystemPrompt(language), history);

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
      n_predict: 1536,
      temperature: _attempt === 0 ? 0.7 : 0.8,
      top_p: 0.9,
      stop,
    },
    (data: { token: string }) => {
      filteredOnToken(data.token);
    },
  );

  let text = cleanResponse(result.text);

  // Auto-retry once if model replied with empty text (e.g. all-thinking response)
  if (text.length < 10 && _attempt < 1) {
    return sendMessage(history, language, onToken, _attempt + 1);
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
): Promise<string> {
  const typesStr = acneTypes.join(', ');
  const langNote = language === 'vi' ? ' Respond in Vietnamese.' : '';
  const userContent = `I was diagnosed with: ${typesStr}. For each type, explain what it is, causes, and treatments.${langNote}`;

  return sendMessage(
    [{ role: 'user', content: userContent }],
    language,
    onToken,
  );
}

// ── Follow-up suggestions ─────────────────────────────────────────────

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

  try {
    const result = await context.completion({
      prompt,
      n_predict: 150,
      temperature: 0.8,
      top_p: 0.9,
      stop,
    });

    let text = result.text.trim();
    text = cleanResponse(text);

    const lines = text
      .split('\n')
      .map((l: string) => l.replace(/^[\s\-•*\d.)]+/, '').trim())
      .filter((l: string) => l.length > 5 && l.length < 100);

    return lines.slice(0, 3);
  } catch {
    return [];
  }
}
