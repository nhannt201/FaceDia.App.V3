/**
 * On-device LLM chat service using llama.rn (llama.cpp React Native binding).
 *
 * Downloads and loads a SmolLM2-360M-Instruct GGUF model for on-device
 * acne-related chat completions in the user's selected language.
 */
import { initLlama, LlamaContext } from 'llama.rn';
import RNFS from 'react-native-fs';

const MODEL_FILENAME = 'smollm2-360m-instruct-q8_0.gguf';
const MODEL_URL =
  'https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct-GGUF/resolve/main/smollm2-360m-instruct-q8_0.gguf';

let context: LlamaContext | null = null;
let isLoading = false;
let downloadJobId: number | null = null;

function getModelPath(): string {
  return `${RNFS.DocumentDirectoryPath}/${MODEL_FILENAME}`;
}

export async function isModelAvailable(): Promise<boolean> {
  const path = getModelPath();
  return RNFS.exists(path);
}

/**
 * Copy model from Android external storage (e.g. Download folder) to app documents.
 * Returns true if successful.
 */
export async function copyModelFromDownloads(): Promise<boolean> {
  const dest = getModelPath();
  const alreadyExists = await RNFS.exists(dest);
  if (alreadyExists) return true;

  // Check common download locations
  const candidates = [
    `${RNFS.DownloadDirectoryPath}/${MODEL_FILENAME}`,
    `${RNFS.ExternalStorageDirectoryPath}/Download/${MODEL_FILENAME}`,
  ];

  for (const src of candidates) {
    const exists = await RNFS.exists(src);
    if (exists) {
      await RNFS.copyFile(src, dest);
      return true;
    }
  }
  return false;
}

/**
 * Download the AI model from HuggingFace.
 * @param onProgress - Callback with progress (0-1)
 * @returns true if download succeeded
 */
export async function downloadModel(
  onProgress?: (progress: number) => void,
): Promise<boolean> {
  const dest = getModelPath();
  const alreadyExists = await RNFS.exists(dest);
  if (alreadyExists) return true;

  const tmpDest = `${dest}.tmp`;

  try {
    const response = RNFS.downloadFile({
      fromUrl: MODEL_URL,
      toFile: tmpDest,
      progress: res => {
        if (res.contentLength > 0) {
          onProgress?.(res.bytesWritten / res.contentLength);
        }
      },
      progressDivider: 5,
    });

    downloadJobId = response.jobId;
    const result = await response.promise;
    downloadJobId = null;

    if (result.statusCode === 200) {
      await RNFS.moveFile(tmpDest, dest);
      return true;
    }

    // Clean up failed download
    const tmpExists = await RNFS.exists(tmpDest);
    if (tmpExists) {
      await RNFS.unlink(tmpDest);
    }
    return false;
  } catch {
    downloadJobId = null;
    const tmpExists = await RNFS.exists(tmpDest);
    if (tmpExists) {
      await RNFS.unlink(tmpDest);
    }
    return false;
  }
}

export function cancelDownload(): void {
  if (downloadJobId !== null) {
    RNFS.stopDownload(downloadJobId);
    downloadJobId = null;
  }
}

export async function initChat(): Promise<boolean> {
  if (context) return true;
  if (isLoading) return false;

  const modelPath = getModelPath();
  const exists = await RNFS.exists(modelPath);
  if (!exists) return false;

  isLoading = true;
  try {
    context = await initLlama({
      model: modelPath,
      n_ctx: 1024,
      n_batch: 256,
      n_threads: 4,
      use_mlock: false,
    });
    isLoading = false;
    return true;
  } catch {
    isLoading = false;
    context = null;
    return false;
  }
}

export async function releaseChat(): Promise<void> {
  if (context) {
    await context.release();
    context = null;
  }
}

export function isChatReady(): boolean {
  return context !== null;
}

/**
 * Generate acne information response based on detected acne types.
 * @param acneTypes - Array of detected acne type keys (e.g. ['papule', 'blackhead'])
 * @param language - 'en' or 'vi'
 * @param onToken - Streaming callback for each generated token
 */
export async function getAcneInfo(
  acneTypes: string[],
  language: string,
  onToken?: (token: string) => void,
): Promise<string> {
  if (!context) {
    throw new Error('Chat model not initialized. Call initChat() first.');
  }

  const langInstruction =
    language === 'vi' ? 'Trả lời bằng tiếng Việt.' : 'Answer in English.';

  const typesStr = acneTypes.join(', ');

  const prompt = `<|im_start|>system
You are a helpful dermatology assistant specialized in acne diagnosis and skincare advice. ${langInstruction}<|im_end|>
<|im_start|>user
I was diagnosed with these acne types: ${typesStr}.
For each type, explain:
1. What it is
2. Common causes
3. Recommended treatments and skincare tips
Keep the response concise and helpful.<|im_end|>
<|im_start|>assistant
`;

  const result = await context.completion(
    {
      prompt,
      n_predict: 512,
      temperature: 0.7,
      top_p: 0.9,
      stop: ['<|im_end|>', '<|im_start|>'],
    },
    (data: { token: string }) => {
      onToken?.(data.token);
    },
  );

  return result.text.trim();
}
