/**
 * Device performance detection and LLM parameter auto-tuning.
 *
 * Reads device RAM + CPU cores via the native DeviceInfoModule and classifies
 * the device into a performance tier. Each tier maps to optimal n_batch,
 * n_threads so the LLM runs well on low-end to high-end phones.
 */
import { NativeModules, Platform } from 'react-native';

interface MemoryInfo {
    totalMemMB: number;
    availMemMB: number;
    lowMemory: boolean;
    cpuCores: number;
}

export type DeviceTier = 'low' | 'mid' | 'high';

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

const DeviceInfoModule = NativeModules.DeviceInfoModule as
    | { getMemoryInfo: () => Promise<MemoryInfo> }
    | undefined;

let cachedConfig: DevicePerfConfig | null = null;

/**
 * Calculate optimal thread count from CPU cores.
 * Use ~60% of cores, minimum 2, maximum 8.
 */
function calcThreads(cpuCores: number): number {
    return Math.max(2, Math.min(Math.floor(cpuCores * 0.6), 8));
}

/**
 * Classify device into a performance tier based on RAM.
 *   low  : ≤ 4 GB   → batch 0.5x, only fast/balanced quality
 *   mid  : 4–8 GB   → batch 1.0x, all qualities
 *   high : > 8 GB   → batch 1.5x, all qualities
 *
 * Thread count is derived from CPU cores regardless of tier.
 */
function classifyDevice(info: MemoryInfo): DevicePerfConfig {
    const total = info.totalMemMB;
    const cores = info.cpuCores || 4;
    const nThreads = calcThreads(cores);

    if (total <= 4096) {
        return {
            tier: 'low',
            totalMemMB: total,
            availMemMB: info.availMemMB,
            cpuCores: cores,
            nThreads,
            batchMultiplier: 0.5,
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
            batchMultiplier: 1.0,
            allowedQualities: ['fast', 'balanced', 'quality'],
        };
    }
    return {
        tier: 'high',
        totalMemMB: total,
        availMemMB: info.availMemMB,
        cpuCores: cores,
        nThreads,
        batchMultiplier: 1.5,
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
