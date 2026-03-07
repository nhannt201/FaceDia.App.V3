/**
 * On-device LLM chat service using llama.rn (llama.cpp React Native binding).
 *
 * Loads a Gemma3-1B GGUF model from the device filesystem and provides
 * acne-related chat completions in the user's selected language.
 */
import { initLlama, LlamaContext } from 'llama.rn';
import RNFS from 'react-native-fs';

const MODEL_FILENAME = 'gemma3-1b-acne.gguf';

let context: LlamaContext | null = null;
let isLoading = false;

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
            n_ctx: 2048,
            n_batch: 512,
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

    const prompt = `<start_of_turn>user
${langInstruction}
I was diagnosed with these acne types: ${typesStr}.
For each type, explain:
1. What it is
2. Common causes
3. Recommended treatments and skincare tips
Keep the response concise and helpful.
<end_of_turn>
<start_of_turn>model
`;

    const result = await context.completion(
        {
            prompt,
            n_predict: 512,
            temperature: 0.7,
            top_p: 0.9,
            stop: ['<end_of_turn>', '<start_of_turn>'],
        },
        (data: { token: string }) => {
            onToken?.(data.token);
        },
    );

    return result.text.trim();
}
