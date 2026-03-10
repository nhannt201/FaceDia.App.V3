/**
 * On-device LLM chat service using llama.rn (llama.cpp React Native binding).
 *
 * Models are delivered via Play Asset Delivery:
 * - gemma3_1b: install-time (bundled with app)
 * - qwen3_5_2b: on-demand (downloaded when user selects)
 */
import { initLlama, LlamaContext } from 'llama.rn';
import { NativeModules, NativeEventEmitter } from 'react-native';
import RNFS from 'react-native-fs';
import type { ChatModelSize } from '@/types';

const { AssetPackModule } = NativeModules;

// ── Model configurations ──────────────────────────────────────────────

interface ModelDef {
  filename: string;
  packName: string;
  deliveryType: 'install-time' | 'on-demand';
  label: string;
  sizeMB: number;
  nCtx: number;
  promptFormat: 'gemma' | 'chatml';
}

export const MODEL_CONFIGS: Record<ChatModelSize, ModelDef> = {
  gemma3_1b: {
    filename: 'gemma-3-1b-it-q4_k_m.gguf',
    packName: 'gemma_model',
    deliveryType: 'install-time',
    label: 'Gemma 3 1B',
    sizeMB: 769,
    nCtx: 2048,
    promptFormat: 'gemma',
  },
  qwen3_5_2b: {
    filename: 'Qwen3.5-2B-Q4_K_M.gguf',
    packName: 'qwen_model',
    deliveryType: 'on-demand',
    label: 'Qwen 3.5 2B',
    sizeMB: 1222,
    nCtx: 4096,
    promptFormat: 'chatml',
  },
};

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
export async function isAssetPackAvailable(size: ChatModelSize): Promise<boolean> {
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
export async function copyModelFromAssetPack(size: ChatModelSize): Promise<boolean> {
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
 * Request download of an on-demand asset pack.
 * @param onProgress - Callback with progress (0-1)
 */
export async function requestOnDemandModel(
  size: ChatModelSize,
  onProgress?: (progress: number) => void,
): Promise<boolean> {
  const config = MODEL_CONFIGS[size];
  if (config.deliveryType !== 'on-demand') return true;

  // Check if already available
  if (await isAssetPackAvailable(size)) return true;

  try {
    let subscription: any;
    if (onProgress) {
      const eventEmitter = new NativeEventEmitter(AssetPackModule);
      subscription = eventEmitter.addListener('assetPackProgress', (event) => {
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

/**
 * Cancel an ongoing on-demand asset pack download.
 */
export function cancelAssetPackDownload(size: ChatModelSize): void {
  try {
    AssetPackModule.cancelAssetPackRequest(MODEL_CONFIGS[size].packName);
  } catch {
    // ignore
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
- Trả lời ngắn gọn, thân thiện, hữu ích. Dùng tiếng Việt.
- KHÔNG thêm dòng trống thừa. Viết liền mạch, gọn gàng.

Phong cách trình bày:
- Dùng tiêu đề ngắn (## Tiêu đề) cho mỗi phần.
- Dùng danh sách (- item) để liệt kê.
- Dùng **in đậm** cho từ khóa quan trọng.
- Giữ câu ngắn, dễ đọc trên điện thoại.`;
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
- Be concise, friendly, and helpful. Answer in English.
- Do NOT add excessive blank lines. Keep output compact and well-structured.

Formatting:
- Use short headings (## Heading) for each section.
- Use bullet lists (- item) for listing information.
- Use **bold** for key terms and important words.
- Keep sentences short and easy to read on mobile.`;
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
  const userContent =
    language === 'vi'
      ? `Tôi được phát hiện có: ${typesStr}. Giải thích từng loại, nguyên nhân và cách điều trị.`
      : `I was diagnosed with: ${typesStr}. For each type, explain what it is, causes, and treatments.`;

  return sendMessage([{ role: 'user', content: userContent }], language, onToken);
}

// ── Contextual follow-up suggestions ─────────────────────────────────

const SUGGESTIONS: Record<string, { en: string[]; vi: string[] }> = {
  blackhead: {
    en: [
      'How to unclog pores?',
      'Are pore strips safe for blackheads?',
      'Best ingredients for blackheads?',
    ],
    vi: [
      'Cách thông tắc lỗ chân lông?',
      'Miếng lột mụn có an toàn không?',
      'Thành phần nào tốt cho mụn đầu đen?',
    ],
  },
  whitehead: {
    en: [
      'What causes whiteheads?',
      'Should I pop whiteheads?',
      'How to prevent whiteheads?',
    ],
    vi: [
      'Nguyên nhân gây mụn đầu trắng?',
      'Có nên nặn mụn đầu trắng không?',
      'Cách ngăn ngừa mụn đầu trắng?',
    ],
  },
  papule: {
    en: [
      'How long do papules last?',
      'What not to do with papules?',
      'Best treatment for papules?',
    ],
    vi: [
      'Mụn sẩn bao lâu thì xẹp?',
      'Không nên làm gì với mụn sẩn?',
      'Cách trị mụn sẩn tốt nhất?',
    ],
  },
  pustule: {
    en: [
      'Is it safe to pop pustules?',
      'What causes pustules?',
      'How to reduce pustule redness?',
    ],
    vi: [
      'Có nên nặn mụn mủ không?',
      'Nguyên nhân gây mụn mủ?',
      'Giảm viêm đỏ mụn mủ như thế nào?',
    ],
  },
  nodule: {
    en: [
      'Are nodules dangerous?',
      'Do nodules leave scars?',
      'What treatments work for nodular acne?',
    ],
    vi: [
      'Mụn nốt có nguy hiểm không?',
      'Mụn nốt có để lại sẹo không?',
      'Phương pháp trị mụn nốt hiệu quả?',
    ],
  },
  cyst: {
    en: [
      'How to treat cystic acne at home?',
      'Does diet affect cystic acne?',
      'Can cystic acne heal on its own?',
    ],
    vi: [
      'Cách trị mụn nang tại nhà?',
      'Chế độ ăn ảnh hưởng mụn nang không?',
      'Mụn nang có tự khỏi không?',
    ],
  },
  darkSpot: {
    en: [
      'How long do dark spots take to fade?',
      'Best ingredients for hyperpigmentation?',
      'Does sunscreen help dark spots?',
    ],
    vi: [
      'Thâm mụn bao lâu thì mờ?',
      'Thành phần tốt nhất cho thâm sạm?',
      'Kem chống nắng giảm thâm được không?',
    ],
  },
  milia: {
    en: [
      'What causes milia?',
      'Can milia disappear on their own?',
      'How to safely remove milia?',
    ],
    vi: [
      'Nguyên nhân nổi mụn thịt?',
      'Mụn thịt có tự hết không?',
      'Cách loại bỏ mụn thịt an toàn?',
    ],
  },
  scar: {
    en: [
      'Best treatment for acne scars?',
      'Does vitamin C help fade scars?',
      'Home remedies for acne scars?',
    ],
    vi: [
      'Phương pháp trị sẹo mụn tốt nhất?',
      'Vitamin C có mờ sẹo không?',
      'Mẹo trị sẹo mụn tại nhà?',
    ],
  },
};

const GENERAL_SUGGESTIONS = {
  en: [
    'How to build a basic skincare routine?',
    'What ingredients help with acne?',
    'When should I see a dermatologist?',
  ],
  vi: [
    'Quy trình skincare cơ bản là gì?',
    'Thành phần nào giúp giảm mụn?',
    'Khi nào cần gặp bác sĩ da liễu?',
  ],
};

/**
 * Returns 3 contextual follow-up question suggestions based on acne type and language.
 * Synchronous — no LLM call needed.
 */
export function getContextualSuggestions(
  language: string,
  acneTypeKeys?: string[],
): string[] {
  const isVi = language === 'vi';
  const firstKey = acneTypeKeys?.find(k => SUGGESTIONS[k]);
  if (firstKey) {
    return isVi ? SUGGESTIONS[firstKey].vi : SUGGESTIONS[firstKey].en;
  }
  return isVi ? GENERAL_SUGGESTIONS.vi : GENERAL_SUGGESTIONS.en;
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

  const isVi = language === 'vi';
  const excerpt = lastReply.slice(0, 400).replace(/\n+/g, ' ').trim();

  const sysPrompt = isVi
    ? 'Bạn là trợ lý chăm sóc da. Tạo câu hỏi ngắn.'
    : 'You are a skincare assistant. Generate concise questions.';

  const userContent = isVi
    ? `Dựa vào câu trả lời này về da liễu: "${excerpt}"\n\nViết đúng 3 câu hỏi tiếp theo ngắn (mỗi câu 1 dòng, không đánh số).`
    : `Based on this skincare answer: "${excerpt}"\n\nWrite exactly 3 short follow-up questions (one per line, no numbering).`;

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
