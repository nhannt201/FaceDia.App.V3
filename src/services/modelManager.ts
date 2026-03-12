/**
 * Model file management: path resolution, availability check, cleanup.
 *
 * Chat model path is resolved via AssetPackModule native bridge.
 * The model is delivered via Play Asset Delivery (ml_chat_pack) and
 * decrypted into the app's private filesDir by AssetPackModule.prepareChatModel().
 */
import { NativeModules } from 'react-native';
import RNFS from 'react-native-fs';
import { MODEL_CONFIG } from '@/configs/llm';
import type { ChatModelSize } from '@/types';

const { AssetPackModule } = NativeModules;

/**
 * Get the decrypted model file path from AssetPackModule.
 * Returns a fallback filesDir path if the native bridge isn't ready.
 */
export async function getModelPath(
  _size: ChatModelSize,
): Promise<string> {
  try {
    const padPath: string | null = await AssetPackModule.getChatModelPath();
    if (padPath) return padPath;
  } catch {
    // Fallback if native module not ready
  }
  return `${RNFS.DocumentDirectoryPath}/${MODEL_CONFIG.filename}`;
}

export async function isModelAvailable(size: ChatModelSize): Promise<boolean> {
  const path = await getModelPath(size);
  return RNFS.exists(path);
}

export async function deleteModel(size: ChatModelSize): Promise<void> {
  const destPath = await getModelPath(size);
  if (await RNFS.exists(destPath)) await RNFS.unlink(destPath);
}
