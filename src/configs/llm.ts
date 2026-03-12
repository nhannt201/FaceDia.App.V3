/**
 * LLM model definitions and runtime parameters.
 *
 * Single on-device model: Acnoryx fine-tuned Qwen3.5 Q4_K_M (chatml format).
 * Delivered via Play Asset Delivery (ml_chat_pack), decrypted to filesDir on first launch.
 * All callers share these tuning values.
 */
import type { ResponseQuality } from '@/types';

// ── Model definition ──────────────────────────────────────────────────

export interface ModelDef {
  filename: string;
  nCtx: number;
}

/** On-device chat model: Acnoryx fine-tuned Qwen3.5 Q4_K_M */
export const MODEL_CONFIG: ModelDef = {
  filename: 'acnoryx-chat.gguf',
  nCtx: 2048,
};

// ── Runtime profiles ──────────────────────────────────────────────────

export type ChatRuntimeProfile = 'chat' | 'analysis';

export const CHAT_BATCH_SIZES: Record<ChatRuntimeProfile, number> = {
  chat: 512,
  analysis: 256,
};

// ── Quality presets ───────────────────────────────────────────────────

export interface QualityParams {
  temperature: number;
  top_p: number;
}

export const QUALITY_PARAMS: Record<ResponseQuality, QualityParams> = {
  fast: { temperature: 0.5, top_p: 0.85 },
  balanced: { temperature: 0.7, top_p: 0.9 },
  quality: { temperature: 0.8, top_p: 0.95 },
};
