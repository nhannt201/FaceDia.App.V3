/**
 * Device performance detection and LLM parameter auto-tuning.
 *
 * Reads device RAM + CPU cores via the native DeviceInfoModule and classifies
 * the device into a performance tier. Each tier maps to optimal n_batch,
 * n_threads so the LLM runs well on low-end to high-end phones.
 */
import { NativeModules, Platform } from 'react-native';
import type { ChatModelSize } from '@/types';

interface MemoryInfo {
  totalMemMB: number;
  availMemMB: number;
  lowMemory: boolean;
  cpuCores: number;
}

export type DeviceTier = 'low' | 'mid' | 'high' | 'ultra';

export interface DevicePerfConfig {
  tier: DeviceTier;
  totalMemMB: number;
  availMemMB: number;
  cpuCores: number;
  nThreads: number;
  /** Multiplier applied to the base n_batch from CHAT_BATCH_SIZES */
  batchMultiplier: number;
  /** Which ResponseQuality presets are allowed */
  allowedQualities: readonly string[];
}

/** Minimum free/available RAM required to run acnoryx_standard. */
export const STANDARD_CHAT_MODEL_MIN_AVAIL_RAM_MB = 3072;  // 3 GB
/** Minimum free/available RAM required to run acnoryx_max. */
export const MAX_CHAT_MODEL_MIN_AVAIL_RAM_MB = 4096;       // 4 GB

/** @deprecated Use STANDARD_CHAT_MODEL_MIN_AVAIL_RAM_MB (now avail-RAM-based). */
export const STANDARD_CHAT_MODEL_MIN_RAM_MB = 4096;
/** @deprecated Use MAX_CHAT_MODEL_MIN_AVAIL_RAM_MB (now avail-RAM-based). */
export const HIGH_QUALITY_CHAT_MODEL_MIN_RAM_MB = 8192;

const DeviceInfoModule = NativeModules.DeviceInfoModule as
  | { getMemoryInfo: () => Promise<MemoryInfo> }
  | undefined;

let cachedConfig: DevicePerfConfig | null = null;

/**
 * Calculate optimal thread count from CPU cores.
 * Use roughly 60% of cores, with caps based on RAM tier.
 */
function calcThreads(cpuCores: number, totalMemMB: number): number {
  const base = Math.max(2, Math.floor(cpuCores * 0.6));

  if (totalMemMB <= 4096) {
    return Math.min(base, 4);
  }
  if (totalMemMB <= 8192) {
    return Math.min(base, 6);
  }
  if (totalMemMB <= 12288) {
    return Math.min(base, 8);
  }

  return Math.min(base, 10);
}

/**
 * Classify device into a performance tier based on RAM.
 *   low   : ≤ 4 GB     → tighter runtime, no quality mode
 *   mid   : 4–8 GB     → default runtime
 *   high  : 8–12 GB    → larger batch and higher parallelism
 *   ultra : > 12 GB    → strongest runtime for flagship devices
 *
 * Thread count is derived from CPU cores regardless of tier.
 */
function classifyDevice(info: MemoryInfo): DevicePerfConfig {
  const total = info.totalMemMB;
  const cores = info.cpuCores || 4;
  const nThreads = calcThreads(cores, total);

  if (total <= 4096) {
    return {
      tier: 'low',
      totalMemMB: total,
      availMemMB: info.availMemMB,
      cpuCores: cores,
      nThreads,
      batchMultiplier: 0.55,
      allowedQualities: ['fast', 'balanced'],
    };
  }
  if (total <= 8192) {
    return {
      tier: 'mid',
      totalMemMB: total,
      availMemMB: info.availMemMB,
      cpuCores: cores,
      nThreads,
      batchMultiplier: 0.95,
      allowedQualities: ['fast', 'balanced', 'quality'],
    };
  }
  if (total <= 12288) {
    return {
      tier: 'high',
      totalMemMB: total,
      availMemMB: info.availMemMB,
      cpuCores: cores,
      nThreads,
      batchMultiplier: 1.15,
      allowedQualities: ['fast', 'balanced', 'quality'],
    };
  }

  return {
    tier: 'ultra',
    totalMemMB: total,
    availMemMB: info.availMemMB,
    cpuCores: cores,
    nThreads,
    batchMultiplier: 1.35,
    allowedQualities: ['fast', 'balanced', 'quality'],
  };
}

const DEFAULT_CONFIG: DevicePerfConfig = {
  tier: 'mid',
  totalMemMB: 4096,
  availMemMB: 2048,
  cpuCores: 4,
  nThreads: 2,
  batchMultiplier: 1.0,
  allowedQualities: ['fast', 'balanced', 'quality'],
};

/**
 * Get device performance config. Result is cached after first call.
 */
export async function getDevicePerf(): Promise<DevicePerfConfig> {
  if (cachedConfig) return cachedConfig;

  if (Platform.OS !== 'android' || !DeviceInfoModule?.getMemoryInfo) {
    cachedConfig = DEFAULT_CONFIG;
    return cachedConfig;
  }

  try {
    const info = await DeviceInfoModule.getMemoryInfo();
    cachedConfig = classifyDevice(info);
  } catch {
    cachedConfig = DEFAULT_CONFIG;
  }
  return cachedConfig;
}

/**
 * Synchronously return cached config (null if not yet fetched).
 */
export function getCachedDevicePerf(): DevicePerfConfig | null {
  return cachedConfig;
}

/**
 * Reset cached config (for testing).
 */
export function resetDevicePerfCache(): void {
  cachedConfig = null;
}

/**
 * Returns true when the device has enough *available* (free) RAM to load the
 * given chat model variant. Thresholds:
 *   acnoryx_fast     — always allowed
 *   acnoryx_standard — avail RAM ≥ 3 GB
 *   acnoryx_max      — avail RAM ≥ 4 GB
 */
export function isChatModelAllowed(
  model: ChatModelSize,
  perf: Pick<DevicePerfConfig, 'availMemMB'> | null,
): boolean {
  const availMB = perf?.availMemMB ?? 0;
  if (model === 'acnoryx_max') {
    return availMB >= MAX_CHAT_MODEL_MIN_AVAIL_RAM_MB;
  }
  if (model === 'acnoryx_standard') {
    return availMB >= STANDARD_CHAT_MODEL_MIN_AVAIL_RAM_MB;
  }
  return true; // acnoryx_fast is always allowed
}

/**
 * Fetch the current free/available RAM from the native module WITHOUT
 * touching the cached DevicePerfConfig. Use this for real-time model
 * eligibility checks (settings screen, bootstrap retry).
 */
export async function getFreshAvailMemMB(): Promise<number> {
  if (Platform.OS !== 'android' || !DeviceInfoModule?.getMemoryInfo) {
    return cachedConfig?.availMemMB ?? 2048;
  }
  try {
    const info = await DeviceInfoModule.getMemoryInfo();
    // Keep cachedConfig.availMemMB up to date so tier-derived calls also
    // benefit from the refresh without requiring a full perf re-classification.
    if (cachedConfig) {
      cachedConfig = { ...cachedConfig, availMemMB: info.availMemMB };
    }
    return info.availMemMB;
  } catch {
    return cachedConfig?.availMemMB ?? 2048;
  }
}

export function getFallbackChatModel(perf?: DevicePerfConfig | null): ChatModelSize {
  if (perf != null && !isChatModelAllowed('acnoryx_standard', perf)) {
    return 'acnoryx_fast';
  }
  return 'acnoryx_standard';
}

export function getDefaultChatModel(perf: DevicePerfConfig | null): ChatModelSize {
  if (!perf) return 'acnoryx_standard';
  if (perf.tier === 'low') return 'acnoryx_fast';
  if (perf.tier === 'mid') return 'acnoryx_standard';
  // high / ultra — use max if RAM allows
  return isChatModelAllowed('acnoryx_max', perf) ? 'acnoryx_max' : 'acnoryx_standard';
}
