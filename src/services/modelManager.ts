/**
 * Model file management: path resolution, availability check, cleanup,
 * and on-demand variant download.
 *
 * Chat model path is resolved via AssetPackModule native bridge.
 * The default model (acnoryx_fast) is delivered via Play Asset Delivery
 * (ml_chat_fast_pack) and decrypted into filesDir by prepareChatModel().
 * Non-default variants (standard, max) are downloaded on-demand when the user
 * selects them in Settings via downloadAndPrepareChatVariant(sizeId).
 */
import { NativeEventEmitter, NativeModules } from 'react-native';
import RNFS from 'react-native-fs';
import { MODEL_CONFIGS } from '@/configs/llm';
import type { ChatModelSize } from '@/types';

const { AssetPackModule } = NativeModules;

/**
 * Get the decrypted model file path for a specific size.
 * Uses the native bridge; falls back to filesDir path if bridge unavailable.
 */
export async function getModelPath(size: ChatModelSize): Promise<string> {
  const config = MODEL_CONFIGS[size];
  try {
    const nativePath: string | null =
      await AssetPackModule.getChatModelPathForSize(size);
    if (nativePath) return nativePath;
  } catch {
    // Fallback if native module not ready
  }
  return `${RNFS.DocumentDirectoryPath}/${config.filename}`;
}

export async function isModelAvailable(size: ChatModelSize): Promise<boolean> {
  const path = await getModelPath(size);
  return RNFS.exists(path);
}

export async function deleteModel(size: ChatModelSize): Promise<void> {
  const destPath = await getModelPath(size);
  if (await RNFS.exists(destPath)) await RNFS.unlink(destPath);
}

/** Status map for all 3 variants: key → file present in filesDir */
export async function getChatVariantStatuses(): Promise<
  Record<ChatModelSize, boolean>
> {
  try {
    const raw = await AssetPackModule.getChatVariantStatuses();
    return raw as Record<ChatModelSize, boolean>;
  } catch {
    // Bridge not ready; fall back to individual file checks
    const results = await Promise.all(
      (Object.keys(MODEL_CONFIGS) as ChatModelSize[]).map(async size => ({
        size,
        ready: await isModelAvailable(size),
      })),
    );
    return Object.fromEntries(results.map(r => [r.size, r.ready])) as Record<
      ChatModelSize,
      boolean
    >;
  }
}

export interface VariantDownloadProgress {
  sizeId: ChatModelSize;
  /** "download" = PAD pack download, "decrypt" = file decryption */
  phase: 'download' | 'decrypt';
  progress: number; // 0–1
}

/**
 * Download and decrypt an on-demand chat model variant.
 * Reports progress via the onProgress callback (PAD download + decrypt).
 * Returns the absolute path once ready, or null in DEBUG if no payload.
 */
export function downloadAndPrepareChatVariant(
  size: ChatModelSize,
  onProgress?: (p: VariantDownloadProgress) => void,
): { promise: Promise<string | null>; cancel: () => void } {
  let cancelled = false;
  let progressSub: ReturnType<
    InstanceType<typeof NativeEventEmitter>['addListener']
  > | null = null;

  const promise = new Promise<string | null>((resolve, reject) => {
    if (onProgress) {
      const emitter = new NativeEventEmitter(AssetPackModule);
      progressSub = emitter.addListener(
        'ChatVariantDownloadProgress',
        (event: { sizeId: string; phase: string; progress: number }) => {
          if (event.sizeId === size) {
            onProgress({
              sizeId: size,
              phase: event.phase as 'download' | 'decrypt',
              progress: event.progress,
            });
          }
        },
      );
    }

    AssetPackModule.downloadAndPrepareChatVariant(size)
      .then((path: string | null) => {
        progressSub?.remove();
        if (!cancelled) resolve(path);
      })
      .catch((err: unknown) => {
        progressSub?.remove();
        if (!cancelled) reject(err);
      });
  });

  const cancel = () => {
    cancelled = true;
    progressSub?.remove();
  };

  return { promise, cancel };
}
