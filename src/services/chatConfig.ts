/**
 * Chat model configurations and prompt templates.
 *
 * Models are downloaded from HuggingFace on-demand:
 * - qwen3_06b: auto-downloaded in background on first app launch (default)
 * - qwen3_5_2b: downloaded when user selects it
 */
import type { ChatModelSize } from '@/types';

// ── Model definitions ─────────────────────────────────────────────────

export interface ModelDef {
    filename: string;
    downloadUrl: string;
    label: string;
    sizeMB: number;
    nCtx: number;
    promptFormat: 'chatml';
}

export const MODEL_CONFIGS: Record<ChatModelSize, ModelDef> = {
    qwen3_06b: {
        filename: 'Qwen3-0.6B-Q4_K_M.gguf',
        downloadUrl:
            'https://huggingface.co/nhannt201/Qwen3-0.6B-GGUF/resolve/main/Qwen3-0.6B-Q4_K_M.gguf',
        label: 'Qwen3 0.6B',
        sizeMB: 400,
        nCtx: 1024,
        promptFormat: 'chatml',
    },
    qwen3_5_08b: {
        filename: 'Qwen3.5-0.8B.q4_k_m.gguf',
        downloadUrl:
            'https://huggingface.co/nhannt201/Qwen3.5-0.8B-GGUF/resolve/main/Qwen3.5-0.8B.q4_k_m.gguf',
        label: 'Qwen3.5 0.8B',
        sizeMB: 530,
        nCtx: 1024,
        promptFormat: 'chatml',
    },
    qwen3_5_2b: {
        filename: 'Qwen3.5-2B-Q4_K_M.gguf',
        downloadUrl:
            'https://huggingface.co/nhannt201/Qwen3.5-2B-GGUF/resolve/main/Qwen3.5-2B-Q4_K_M.gguf',
        label: 'Qwen 3.5 2B',
        sizeMB: 1222,
        nCtx: 2048,
        promptFormat: 'chatml',
    },
};

// ── Relevance keywords ────────────────────────────────────────────────

export const SKINCARE_KEYWORDS = [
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

// ── System prompt ─────────────────────────────────────────────────────

/**
 * Build the system prompt. Always in English for consistent LLM behavior,
 * with an instruction to respond in the user's language.
 */
export function getSystemPrompt(language: string): string {
    const langInstruction =
        language === 'vi'
            ? 'Always respond in Vietnamese (Tiếng Việt).'
            : "Always respond in the user's language. Default to English.";

    return `You are Acnoryx AI, a friendly dermatology assistant in the Acnoryx acne scanner app.

Your expertise:
- Acne types (blackheads, whiteheads, papules, pustules, nodules, cysts), causes, and treatments
- Skincare routines and product recommendations
- Skin health and dermatology topics

Rules:
- Only answer questions about skincare, dermatology, and skin health.
- If asked about unrelated topics, politely decline and suggest asking about skincare.
- You are NOT a doctor. Remind users to see a dermatologist for serious concerns.
- Be concise, friendly, and helpful.
- Do NOT add excessive blank lines. Keep output compact and well-structured.
- ${langInstruction}

Formatting:
- Use short headings (## Heading) for each section.
- Use bullet lists (- item) for listing information.
- Use **bold** for key terms and important words.
- Keep sentences short and easy to read on mobile.`;
}
