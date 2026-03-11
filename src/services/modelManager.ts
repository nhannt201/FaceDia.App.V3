/**
 * Model file management: download, delete, check availability.
 *
 * Extracted from chatService to keep the chat API surface clean.
 */
import RNFS from 'react-native-fs';
import { MODEL_CONFIG } from '@/configs/llm';
import type { ChatModelSize } from '@/types';

// ── State ─────────────────────────────────────────────────────────────

let activeDownloadJobId: number | null = null;
let activeDownload: {
  size: ChatModelSize;
  promise: Promise<boolean>;
  listeners: Set<(progress: number) => void>;
} | null = null;

// ── Helpers ───────────────────────────────────────────────────────────

export function getModelPath(_size: ChatModelSize): string {
  return `${RNFS.DocumentDirectoryPath}/${MODEL_CONFIG.filename}`;
}

function getPartialPath(_size: ChatModelSize): string {
  return `${RNFS.DocumentDirectoryPath}/${MODEL_CONFIG.filename}.partial`;
}

// ── Public API ────────────────────────────────────────────────────────

export async function isModelAvailable(size: ChatModelSize): Promise<boolean> {
  return RNFS.exists(getModelPath(size));
}

/**
 * Download a model from HuggingFace with resume support.
 * Singleton: duplicate calls subscribe to the same download.
 */
export async function downloadModel(
  size: ChatModelSize,
  onProgress?: (progress: number) => void,
): Promise<boolean> {
  const destPath = getModelPath(size);

  if (await RNFS.exists(destPath)) return true;

  // Subscribe to existing download
  if (activeDownload && activeDownload.size === size) {
    if (onProgress) activeDownload.listeners.add(onProgress);
    try {
      return await activeDownload.promise;
    } finally {
      if (onProgress) activeDownload?.listeners.delete(onProgress);
    }
  }

  // Cancel download for a different model
  if (activeDownload && activeDownload.size !== size) {
    cancelDownload();
  }

  const listeners = new Set<(progress: number) => void>();
  if (onProgress) listeners.add(onProgress);

  const doDownload = async (): Promise<boolean> => {
    const config = MODEL_CONFIG;
    const partialPath = getPartialPath(size);
    try {
      let existingBytes = 0;
      if (await RNFS.exists(partialPath)) {
        const stat = await RNFS.stat(partialPath);
        existingBytes = Number(stat.size);
      }

      const headers: Record<string, string> = {};
      if (existingBytes > 0) {
        headers.Range = `bytes=${existingBytes}-`;
      }

      const downloadResult = RNFS.downloadFile({
        fromUrl: config.downloadUrl,
        toFile: partialPath,
        headers,
        background: true,
        discretionary: false,
        begin: () => {},
        progress: res => {
          const totalBytes = existingBytes + res.contentLength;
          const downloadedBytes = existingBytes + res.bytesWritten;
          if (totalBytes > 0) {
            const p = downloadedBytes / totalBytes;
            listeners.forEach(fn => fn(p));
          }
        },
        progressInterval: 500,
        progressDivider: 0,
        resumable: () => {},
        connectionTimeout: 30000,
        readTimeout: 60000,
      });

      activeDownloadJobId = downloadResult.jobId;
      const result = await downloadResult.promise;
      activeDownloadJobId = null;

      if (result.statusCode === 200 || result.statusCode === 206) {
        await RNFS.moveFile(partialPath, destPath);
        return true;
      }
      return false;
    } catch {
      activeDownloadJobId = null;
      return false;
    } finally {
      activeDownload = null;
    }
  };

  const promise = doDownload();
  activeDownload = { size, promise, listeners };
  return promise;
}

export function cancelDownload(): void {
  if (activeDownloadJobId != null) {
    RNFS.stopDownload(activeDownloadJobId);
    activeDownloadJobId = null;
  }
  activeDownload = null;
}

export function isDownloadActive(): boolean {
  return activeDownload !== null;
}

export async function deleteModel(size: ChatModelSize): Promise<void> {
  const destPath = getModelPath(size);
  const partialPath = getPartialPath(size);
  if (await RNFS.exists(destPath)) await RNFS.unlink(destPath);
  if (await RNFS.exists(partialPath)) await RNFS.unlink(partialPath);
}
