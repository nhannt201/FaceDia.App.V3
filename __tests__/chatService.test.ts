import {
    isModelAvailable,
    initChat,
    isChatReady,
    releaseChat,
    getAcneInfo,
} from '@/services/chatService';
import RNFS from 'react-native-fs';
import { initLlama } from 'llama.rn';

describe('chatService', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        // Reset module state by releasing any existing context
        return releaseChat();
    });

    describe('isModelAvailable', () => {
        it('returns true when model file exists', async () => {
            (RNFS.exists as jest.Mock).mockResolvedValue(true);
            const result = await isModelAvailable();
            expect(result).toBe(true);
            expect(RNFS.exists).toHaveBeenCalledWith(
                expect.stringContaining('gemma3-1b-acne.gguf'),
            );
        });

        it('returns false when model file does not exist', async () => {
            (RNFS.exists as jest.Mock).mockResolvedValue(false);
            const result = await isModelAvailable();
            expect(result).toBe(false);
        });
    });

    describe('initChat', () => {
        it('returns false if model file does not exist', async () => {
            (RNFS.exists as jest.Mock).mockResolvedValue(false);
            const result = await initChat();
            expect(result).toBe(false);
            expect(initLlama).not.toHaveBeenCalled();
        });

        it('returns true when model loads successfully', async () => {
            (RNFS.exists as jest.Mock).mockResolvedValue(true);
            const result = await initChat();
            expect(result).toBe(true);
            expect(initLlama).toHaveBeenCalledWith(
                expect.objectContaining({
                    model: expect.stringContaining('gemma3-1b-acne.gguf'),
                    n_ctx: 2048,
                }),
            );
        });

        it('returns false if initLlama throws', async () => {
            (RNFS.exists as jest.Mock).mockResolvedValue(true);
            (initLlama as jest.Mock).mockRejectedValueOnce(new Error('load failed'));
            const result = await initChat();
            expect(result).toBe(false);
        });
    });

    describe('isChatReady', () => {
        it('returns false before init', () => {
            expect(isChatReady()).toBe(false);
        });

        it('returns true after successful init', async () => {
            (RNFS.exists as jest.Mock).mockResolvedValue(true);
            await initChat();
            expect(isChatReady()).toBe(true);
        });
    });

    describe('getAcneInfo', () => {
        it('throws if chat not initialized', async () => {
            await expect(getAcneInfo(['papule'], 'en')).rejects.toThrow(
                'Chat model not initialized',
            );
        });

        it('generates response with correct prompt', async () => {
            (RNFS.exists as jest.Mock).mockResolvedValue(true);
            await initChat();

            const result = await getAcneInfo(['papule', 'blackhead'], 'en');
            expect(result).toBe('Mock AI response');
        });

        it('includes Vietnamese instruction for vi language', async () => {
            (RNFS.exists as jest.Mock).mockResolvedValue(true);

            const mockCompletion = jest.fn().mockResolvedValue({ text: 'Trả lời AI' });
            (initLlama as jest.Mock).mockResolvedValue({
                completion: mockCompletion,
                release: jest.fn(),
            });

            await initChat();
            await getAcneInfo(['papule'], 'vi');

            expect(mockCompletion).toHaveBeenCalledWith(
                expect.objectContaining({
                    prompt: expect.stringContaining('Trả lời bằng tiếng Việt'),
                }),
                expect.any(Function),
            );
        });
    });

    describe('releaseChat', () => {
        it('releases context and resets state', async () => {
            (RNFS.exists as jest.Mock).mockResolvedValue(true);
            await initChat();
            expect(isChatReady()).toBe(true);

            await releaseChat();
            expect(isChatReady()).toBe(false);
        });
    });
});
