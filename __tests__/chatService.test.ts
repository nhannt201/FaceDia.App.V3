import {
  isModelAvailable,
  initChat,
  isChatReady,
  releaseChat,
  getAcneInfo,
  sendMessage,
  isRelevantQuery,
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
      const result = await isModelAvailable('gemma3_1b');
      expect(result).toBe(true);
      expect(RNFS.exists).toHaveBeenCalledWith(
        expect.stringContaining('gemma-3-1b-it-q4_k_m.gguf'),
      );
    });

    it('returns false when model file does not exist', async () => {
      (RNFS.exists as jest.Mock).mockResolvedValue(false);
      const result = await isModelAvailable('gemma3_1b');
      expect(result).toBe(false);
    });

    it('checks correct file for qwen model', async () => {
      (RNFS.exists as jest.Mock).mockResolvedValue(true);
      await isModelAvailable('qwen3_5_2b');
      expect(RNFS.exists).toHaveBeenCalledWith(
        expect.stringContaining('Qwen3.5-2B-Q4_K_M.gguf'),
      );
    });
  });

  describe('initChat', () => {
    it('returns false if model file does not exist', async () => {
      (RNFS.exists as jest.Mock).mockResolvedValue(false);
      const result = await initChat('gemma3_1b');
      expect(result).toBe(false);
      expect(initLlama).not.toHaveBeenCalled();
    });

    it('returns true when model loads successfully', async () => {
      (RNFS.exists as jest.Mock).mockResolvedValue(true);
      const result = await initChat('gemma3_1b');
      expect(result).toBe(true);
      expect(initLlama).toHaveBeenCalledWith(
        expect.objectContaining({
          model: expect.stringContaining('gemma-3-1b-it-q4_k_m.gguf'),
          n_ctx: 2048,
        }),
      );
    });

    it('uses correct n_ctx for qwen model', async () => {
      (RNFS.exists as jest.Mock).mockResolvedValue(true);
      await initChat('qwen3_5_2b');
      expect(initLlama).toHaveBeenCalledWith(
        expect.objectContaining({
          n_ctx: 4096,
        }),
      );
    });

    it('returns false if initLlama throws', async () => {
      (RNFS.exists as jest.Mock).mockResolvedValue(true);
      (initLlama as jest.Mock).mockRejectedValueOnce(new Error('load failed'));
      const result = await initChat('gemma3_1b');
      expect(result).toBe(false);
    });
  });

  describe('isChatReady', () => {
    it('returns false before init', () => {
      expect(isChatReady()).toBe(false);
    });

    it('returns true after successful init', async () => {
      (RNFS.exists as jest.Mock).mockResolvedValue(true);
      await initChat('gemma3_1b');
      expect(isChatReady()).toBe(true);
    });
  });

  describe('isRelevantQuery', () => {
    it('returns true for skincare-related queries', () => {
      expect(isRelevantQuery('How to treat acne scars?', false)).toBe(true);
      expect(isRelevantQuery('Làm sao trị mụn đầu đen?', false)).toBe(true);
    });

    it('returns false for off-topic queries without history', () => {
      expect(
        isRelevantQuery('How do I write a sorting algorithm in Python?', false),
      ).toBe(false);
    });

    it('returns true for short messages', () => {
      expect(isRelevantQuery('Hello!', false)).toBe(true);
    });

    it('returns true when history exists', () => {
      expect(
        isRelevantQuery('Tell me more about that', true),
      ).toBe(true);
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
      await initChat('gemma3_1b');

      const result = await getAcneInfo(['papule', 'blackhead'], 'en');
      expect(result).toBe('Mock AI response');
    });
  });

  describe('sendMessage', () => {
    it('throws if chat not initialized', async () => {
      await expect(
        sendMessage([{ role: 'user', content: 'test' }], 'en'),
      ).rejects.toThrow('Chat model not initialized');
    });

    it('includes system prompt in Vietnamese', async () => {
      (RNFS.exists as jest.Mock).mockResolvedValue(true);

      const mockCompletion = jest
        .fn()
        .mockResolvedValue({ text: 'Trả lời AI' });
      (initLlama as jest.Mock).mockResolvedValue({
        completion: mockCompletion,
        release: jest.fn(),
      });

      await initChat('gemma3_1b');
      await sendMessage([{ role: 'user', content: 'test' }], 'vi');

      expect(mockCompletion).toHaveBeenCalledWith(
        expect.objectContaining({
          prompt: expect.stringContaining('Acnoryx AI'),
        }),
        expect.any(Function),
      );
    });
  });

  describe('releaseChat', () => {
    it('releases context and resets state', async () => {
      (RNFS.exists as jest.Mock).mockResolvedValue(true);
      await initChat('gemma3_1b');
      expect(isChatReady()).toBe(true);

      await releaseChat();
      expect(isChatReady()).toBe(false);
    });
  });
});
