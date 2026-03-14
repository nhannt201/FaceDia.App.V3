/**
 * LLM model definitions and runtime parameters.
 *
 * Single on-device Acnoryx chat model in GGUF format.
 * Delivered via Play Asset Delivery (ml_chat_pack), decrypted to filesDir on first launch.
 * All callers share these tuning values.
 */
import type { ResponseQuality } from '@/types';

// ── Model definition ──────────────────────────────────────────────────

export interface ModelDef {
  id: 'acnoryx_08b';
  displayName: string;
  filename: string;
  format: 'gguf';
  nCtx: number;
}

/** On-device chat model metadata used by runtime loading and prompt building. */
export const MODEL_CONFIG: ModelDef = {
  id: 'acnoryx_08b',
  displayName: 'Acnoryx 0.8B',
  filename: 'acnoryx-chat.gguf',
  format: 'gguf',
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
  /**
   * Default generation budget for regular chat replies.
   * Token budget has a much stronger effect on speed than sampler tweaks.
   */
  chatMaxTokens: number;
  /**
   * Token budget for Home subtitle generation.
   */
  subtitleMaxTokens: number;
  /**
   * Token budget for Home history summary generation.
   */
  historySummaryMaxTokens: number;
  /**
   * Token budget for Result screen AI overview and zone evaluation.
   */
  resultAnalysisMaxTokens: number;
  /**
   * Token budget for quick follow-up suggestions in chat.
   */
  suggestionsMaxTokens: number;
  /**
   * Token budget for dynamic starter questions in chat.
   */
  dynamicQuestionsMaxTokens: number;
  /**
   * Repetition penalty (llama.cpp: penalty_repeat).
   * Qwen3 0.8B is particularly prone to generation loops — values 1.10–1.15
   * significantly reduce repetition without harming quality.
   */
  penalty_repeat: number;
  /**
   * Min-p sampler: cuts tokens whose probability < min_p × p(top token).
   * Helps Qwen3 small models stay on-topic and stop reliably.
   */
  min_p: number;
}

export const QUALITY_PARAMS: Record<ResponseQuality, QualityParams> = {
  fast: {
    temperature: 0.35,
    top_p: 0.72,
    chatMaxTokens: 480,
    subtitleMaxTokens: 36,
    historySummaryMaxTokens: 160,
    resultAnalysisMaxTokens: 560,
    suggestionsMaxTokens: 72,
    dynamicQuestionsMaxTokens: 84,
    penalty_repeat: 1.18,
    min_p: 0.12,
  },
  balanced: {
    temperature: 0.6,
    top_p: 0.86,
    chatMaxTokens: 760,
    subtitleMaxTokens: 64,
    historySummaryMaxTokens: 260,
    resultAnalysisMaxTokens: 768,
    suggestionsMaxTokens: 96,
    dynamicQuestionsMaxTokens: 112,
    penalty_repeat: 1.14,
    min_p: 0.07,
  },
  quality: {
    temperature: 0.82,
    top_p: 0.95,
    chatMaxTokens: 1100,
    subtitleMaxTokens: 96,
    historySummaryMaxTokens: 380,
    resultAnalysisMaxTokens: 960,
    suggestionsMaxTokens: 128,
    dynamicQuestionsMaxTokens: 144,
    penalty_repeat: 1.1,
    min_p: 0.03,
  },
};
