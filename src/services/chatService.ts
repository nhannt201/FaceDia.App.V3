/**
 * On-device LLM chat service using llama.rn (llama.cpp React Native binding).
 *
 * Supports multiple model sizes with relevance checking and
 * a dermatology-focused system prompt.
 */
import { initLlama, LlamaContext } from 'llama.rn';
import RNFS from 'react-native-fs';
import type { ChatModelSize } from '@/types';

// ── Model configurations ──────────────────────────────────────────────

interface ModelDef {
  filename: string;
  url: string;
  label: string;
  sizeMB: number;
  nCtx: number;
}

export const MODEL_CONFIGS: Record<ChatModelSize, ModelDef> = {
  small: {
    filename: 'smollm2-360m-instruct-q8_0.gguf',
    url: 'https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct-GGUF/resolve/main/smollm2-360m-instruct-q8_0.gguf',
    label: 'SmolLM2 360M',
    sizeMB: 386,
    nCtx: 1024,
  },
  medium: {
    filename: 'qwen2.5-1.5b-instruct-q4_k_m.gguf',
    url: 'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf',
    label: 'Qwen2.5 1.5B',
    sizeMB: 1050,
    nCtx: 2048,
  },
  large: {
    filename: 'qwen2.5-3b-instruct-q4_k_m.gguf',
    url: 'https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf',
    label: 'Qwen2.5 3B',
    sizeMB: 2000,
    nCtx: 2048,
  },
};

// ── State ─────────────────────────────────────────────────────────────

let context: LlamaContext | null = null;
let isLoading = false;
let downloadJobId: number | null = null;
let currentModelSize: ChatModelSize | null = null;

function getModelPath(size: ChatModelSize): string {
  return `${RNFS.DocumentDirectoryPath}/${MODEL_CONFIGS[size].filename}`;
}

export async function isModelAvailable(size: ChatModelSize): Promise<boolean> {
  return RNFS.exists(getModelPath(size));
}

/**
 * Copy model from Android external storage (e.g. Download folder) to app documents.
 */
export async function copyModelFromDownloads(
  size: ChatModelSize,
): Promise<boolean> {
  const dest = getModelPath(size);
  if (await RNFS.exists(dest)) return true;

  const filename = MODEL_CONFIGS[size].filename;
  const candidates = [
    `${RNFS.DownloadDirectoryPath}/${filename}`,
    `${RNFS.ExternalStorageDirectoryPath}/Download/${filename}`,
  ];

  for (const src of candidates) {
    if (await RNFS.exists(src)) {
      await RNFS.copyFile(src, dest);
      return true;
    }
  }
  return false;
}

/**
 * Download the AI model from HuggingFace.
 * @param onProgress - Callback with progress (0-1)
 */
export async function downloadModel(
  size: ChatModelSize,
  onProgress?: (progress: number) => void,
): Promise<boolean> {
  const dest = getModelPath(size);
  if (await RNFS.exists(dest)) return true;

  const tmpDest = `${dest}.tmp`;

  try {
    const response = RNFS.downloadFile({
      fromUrl: MODEL_CONFIGS[size].url,
      toFile: tmpDest,
      progress: res => {
        if (res.contentLength > 0) {
          onProgress?.(res.bytesWritten / res.contentLength);
        }
      },
      progressDivider: 5,
    });

    downloadJobId = response.jobId;
    const result = await response.promise;
    downloadJobId = null;

    if (result.statusCode === 200) {
      await RNFS.moveFile(tmpDest, dest);
      return true;
    }

    if (await RNFS.exists(tmpDest)) await RNFS.unlink(tmpDest);
    return false;
  } catch {
    downloadJobId = null;
    if (await RNFS.exists(tmpDest)) await RNFS.unlink(tmpDest);
    return false;
  }
}

export function cancelDownload(): void {
  if (downloadJobId !== null) {
    RNFS.stopDownload(downloadJobId);
    downloadJobId = null;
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

// ── Relevance checking ────────────────────────────────────────────────

const SKINCARE_KEYWORDS = [
  // English
  'acne',
  'pimple',
  'skin',
  'face',
  'blackhead',
  'whitehead',
  'scar',
  'treatment',
  'skincare',
  'moisturizer',
  'sunscreen',
  'retinol',
  'cleanser',
  'serum',
  'dermatology',
  'rash',
  'eczema',
  'wrinkle',
  'pore',
  'oily',
  'dry',
  'sensitive',
  'breakout',
  'cream',
  'wash',
  'beauty',
  'papule',
  'pustule',
  'nodule',
  'cyst',
  'dark spot',
  'milia',
  'inflammat',
  'redness',
  'exfoliat',
  'toner',
  'spf',
  'uv',
  'collagen',
  'hyaluronic',
  'niacinamide',
  'salicylic',
  'benzoyl',
  'glycolic',
  'vitamin c',
  'zinc',
  // Vietnamese
  'mụn',
  'da',
  'mặt',
  'sẹo',
  'điều trị',
  'chăm sóc',
  'da liễu',
  'kem',
  'rửa',
  'đẹp',
  'sẩn',
  'mủ',
  'nốt',
  'nang',
  'thâm',
  'thịt',
  'viêm',
  'dưỡng',
  'lỗ chân lông',
  'da dầu',
  'da khô',
  'da nhạy',
  'chống nắng',
  'trị mụn',
  'làn da',
  'chăm da',
];

/**
 * Quick keyword-based relevance check.
 * Returns true if the query seems related to skincare/dermatology.
 */
export function isRelevantQuery(text: string, hasHistory: boolean): boolean {
  // Short messages (greetings, follow-ups) are allowed
  if (text.length < 15) return true;
  // If there's existing conversation, follow-ups are likely relevant
  if (hasHistory) return true;
  const lower = text.toLowerCase();
  return SKINCARE_KEYWORDS.some(kw => lower.includes(kw));
}

// ── System prompt ─────────────────────────────────────────────────────

function getSystemPrompt(language: string): string {
  if (language === 'vi') {
    return `Bạn là Acnoryx AI, trợ lý da liễu thân thiện trong ứng dụng quét mụn Acnoryx.

Chuyên môn của bạn:
- Các loại mụn (mụn đầu đen, đầu trắng, sẩn, mủ, nốt, nang), nguyên nhân và điều trị
- Quy trình chăm sóc da và gợi ý sản phẩm
- Sức khỏe da và các vấn đề da liễu

Quy tắc:
- Chỉ trả lời câu hỏi về chăm sóc da, da liễu và sức khỏe làn da.
- Nếu được hỏi chủ đề không liên quan, từ chối nhẹ nhàng và gợi ý hỏi về chăm sóc da.
- Bạn KHÔNG phải bác sĩ. Nhắc người dùng gặp bác sĩ da liễu nếu cần.
- Trả lời ngắn gọn, thân thiện, hữu ích. Dùng tiếng Việt.`;
  }
  return `You are Acnoryx AI, a friendly dermatology assistant in the Acnoryx acne scanner app.

Your expertise:
- Acne types (blackheads, whiteheads, papules, pustules, nodules, cysts), causes, and treatments
- Skincare routines and product recommendations
- Skin health and dermatology topics

Rules:
- Only answer questions about skincare, dermatology, and skin health.
- If asked about unrelated topics, politely decline and suggest asking about skincare.
- You are NOT a doctor. Remind users to see a dermatologist for serious concerns.
- Be concise, friendly, and helpful. Answer in English.`;
}

// ── Chat completion ───────────────────────────────────────────────────

export interface ChatHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Send a message with conversation history context.
 */
export async function sendMessage(
  history: ChatHistoryMessage[],
  language: string,
  onToken?: (token: string) => void,
): Promise<string> {
  if (!context) {
    throw new Error('Chat model not initialized. Call initChat() first.');
  }

  let prompt = `<|im_start|>system\n${getSystemPrompt(language)}<|im_end|>\n`;

  // Keep recent history to fit context window
  const recent = history.slice(-10);
  for (const msg of recent) {
    prompt += `<|im_start|>${msg.role}\n${msg.content}<|im_end|>\n`;
  }
  prompt += '<|im_start|>assistant\n';

  const result = await context.completion(
    {
      prompt,
      n_predict: 512,
      temperature: 0.7,
      top_p: 0.9,
      stop: ['<|im_end|>', '<|im_start|>'],
    },
    (data: { token: string }) => {
      onToken?.(data.token);
    },
  );

  return result.text.trim();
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
  const userContent =
    language === 'vi'
      ? `Tôi được phát hiện có: ${typesStr}. Giải thích từng loại, nguyên nhân và cách điều trị.`
      : `I was diagnosed with: ${typesStr}. For each type, explain what it is, causes, and treatments.`;

  return sendMessage([{ role: 'user', content: userContent }], language, onToken);
}
