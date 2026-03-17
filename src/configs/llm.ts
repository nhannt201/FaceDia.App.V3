/**
 * LLM model definitions and runtime parameters.
 *
 * Single on-device Acnoryx chat model in GGUF format.
 * Delivered via Play Asset Delivery (ml_chat_standard_pack), decrypted to filesDir on first launch.
 * All callers share these tuning values.
 */
import type { ResponseQuality, ChatModelSize } from '@/types';
import type { DeviceTier } from '@/utils/devicePerf';

// ── Model definition ──────────────────────────────────────────────────

export interface ModelDef {
  id: ChatModelSize;
  displayName: string;
  filename: string;
  format: 'gguf';
  nCtx: number;
  /** Approximate on-disk size in MB (used for Settings UI hint). */
  sizeMB: number;
}

/** All supported chat model variants. */
export const MODEL_CONFIGS: Record<ChatModelSize, ModelDef> = {
  // Q2_K — smallest, fastest; slight quality drop
  acnoryx_08b_air: {
    id: 'acnoryx_08b_air',
    displayName: 'Acnoryx Air',
    filename: 'acnoryx-fast.gguf',
    format: 'gguf',
    nCtx: 4096,
    sizeMB: 430,
  },
  // Q4_K_M — default, balanced
  acnoryx_08b: {
    id: 'acnoryx_08b',
    displayName: 'Acnoryx Standard',
    filename: 'acnoryx-standard.gguf',
    format: 'gguf',
    nCtx: 4096,
    sizeMB: 530,
  },
  // Q8_0 — best quality; larger file and higher RAM usage
  acnoryx_08b_q8: {
    id: 'acnoryx_08b_q8',
    displayName: 'Acnoryx Max',
    filename: 'acnoryx-max.gguf',
    format: 'gguf',
    nCtx: 4096,
    sizeMB: 870,
  },
};

/** Default model shipped with the app (Play Store install-time delivery). */
export const MODEL_CONFIG: ModelDef = MODEL_CONFIGS.acnoryx_08b;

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

export interface FixedGenerationParams {
  temperature: number;
  top_p: number;
  penalty_repeat: number;
  min_p: number;
  maxTokens: number;
}

export const QUALITY_PARAMS: Record<ResponseQuality, QualityParams> = {
  fast: {
    temperature: 0.32,
    top_p: 0.7,
    chatMaxTokens: 600,
    subtitleMaxTokens: 80,
    historySummaryMaxTokens: 240,
    resultAnalysisMaxTokens: 1600,
    suggestionsMaxTokens: 100,
    dynamicQuestionsMaxTokens: 120,
    penalty_repeat: 1.18,
    min_p: 0.12,
  },
  balanced: {
    temperature: 0.6,
    top_p: 0.9,
    chatMaxTokens: 960,
    subtitleMaxTokens: 120,
    historySummaryMaxTokens: 380,
    resultAnalysisMaxTokens: 2400,
    suggestionsMaxTokens: 140,
    dynamicQuestionsMaxTokens: 160,
    penalty_repeat: 1.1,
    min_p: 0.07,
  },
  quality: {
    temperature: 0.74,
    top_p: 0.92,
    chatMaxTokens: 1800,
    subtitleMaxTokens: 180,
    historySummaryMaxTokens: 560,
    resultAnalysisMaxTokens: 3200,
    suggestionsMaxTokens: 200,
    dynamicQuestionsMaxTokens: 240,
    penalty_repeat: 1.1,
    min_p: 0.04,
  },
};

export const HISTORY_SUMMARY_LLM_PARAMS: FixedGenerationParams = {
  temperature: 0.24,
  top_p: 0.72,
  penalty_repeat: 1.2,
  min_p: 0.14,
  maxTokens: 320,
};

const DEVICE_TIER_QUALITY_ADJUSTMENTS: Record<
  DeviceTier,
  {
    tokenMultiplier: number;
    temperatureDelta: number;
    topPDelta: number;
    penaltyRepeatDelta: number;
    minPDelta: number;
  }
> = {
  low: {
    tokenMultiplier: 0.82,
    temperatureDelta: -0.05,
    topPDelta: -0.05,
    penaltyRepeatDelta: 0.04,
    minPDelta: 0.02,
  },
  mid: {
    tokenMultiplier: 1,
    temperatureDelta: 0,
    topPDelta: 0,
    penaltyRepeatDelta: 0,
    minPDelta: 0,
  },
  high: {
    tokenMultiplier: 1.1,
    temperatureDelta: 0.02,
    topPDelta: 0.01,
    penaltyRepeatDelta: -0.01,
    minPDelta: -0.005,
  },
  ultra: {
    tokenMultiplier: 1.22,
    temperatureDelta: 0.04,
    topPDelta: 0.02,
    penaltyRepeatDelta: -0.02,
    minPDelta: -0.01,
  },
};

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

export function resolveQualityParams(
  quality: ResponseQuality,
  tier: DeviceTier = 'mid',
): QualityParams {
  const base = QUALITY_PARAMS[quality];
  const adjust = DEVICE_TIER_QUALITY_ADJUSTMENTS[tier];

  return {
    temperature: clamp(base.temperature + adjust.temperatureDelta, 0.2, 1.05),
    top_p: clamp(base.top_p + adjust.topPDelta, 0.55, 0.99),
    chatMaxTokens: Math.round(base.chatMaxTokens * adjust.tokenMultiplier),
    subtitleMaxTokens: Math.round(
      base.subtitleMaxTokens * adjust.tokenMultiplier,
    ),
    historySummaryMaxTokens: Math.round(
      base.historySummaryMaxTokens * adjust.tokenMultiplier,
    ),
    resultAnalysisMaxTokens: Math.round(
      base.resultAnalysisMaxTokens * adjust.tokenMultiplier,
    ),
    suggestionsMaxTokens: Math.round(
      base.suggestionsMaxTokens * adjust.tokenMultiplier,
    ),
    dynamicQuestionsMaxTokens: Math.round(
      base.dynamicQuestionsMaxTokens * adjust.tokenMultiplier,
    ),
    penalty_repeat: clamp(
      base.penalty_repeat + adjust.penaltyRepeatDelta,
      1.02,
      1.24,
    ),
    min_p: clamp(base.min_p + adjust.minPDelta, 0.01, 0.18),
  };
}
