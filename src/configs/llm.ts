/**
 * LLM model definitions and runtime parameters.
 *
 * Single on-device model: Qwen3 0.6B Q4_K_M (chatml format).
 * All callers share these tuning values.
 */
import type { ResponseQuality } from '@/types';

// ── Model definition ──────────────────────────────────────────────────

export interface ModelDef {
  filename: string;
  downloadUrl: string;
  sizeMB: number;
  nCtx: number;
}

/** On-device chat model: Qwen3 0.6B Q4_K_M */
export const MODEL_CONFIG: ModelDef = {
  filename: 'Qwen3-0.6B-Q4_K_M.gguf',
  downloadUrl:
    'https://huggingface.co/nhannt201/Qwen3-0.6B-GGUF/resolve/main/Qwen3-0.6B-Q4_K_M.gguf',
  sizeMB: 400,
  nCtx: 1024,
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
  maxTokensMul: number;
}

export const QUALITY_PARAMS: Record<ResponseQuality, QualityParams> = {
  fast: { temperature: 0.5, top_p: 0.85, maxTokensMul: 0.6 },
  balanced: { temperature: 0.7, top_p: 0.9, maxTokensMul: 1.0 },
  quality: { temperature: 0.8, top_p: 0.95, maxTokensMul: 1.4 },
};
