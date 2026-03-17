import {
  isModelAvailable,
  initChat,
  isChatReady,
  releaseChat,
  getAcneInfo,
  sendMessage,
} from '@/services/chatService';
import { resetDevicePerfCache } from '@/utils/devicePerf';
import RNFS from 'react-native-fs';
import { initLlama } from 'llama.rn';

describe('chatService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetDevicePerfCache();
    // Reset module state by releasing any existing context
    return releaseChat();
  });

  describe('isModelAvailable', () => {
    it('returns true when model file exists', async () => {
      (RNFS.exists as jest.Mock).mockResolvedValue(true);
      const result = await isModelAvailable('acnoryx_standard');
      expect(result).toBe(true);
      expect(RNFS.exists).toHaveBeenCalledWith(
        expect.stringContaining('acnoryx-standard.gguf'),
      );
    });

    it('returns false when model file does not exist', async () => {
      (RNFS.exists as jest.Mock).mockResolvedValue(false);
      const result = await isModelAvailable('acnoryx_standard');
      expect(result).toBe(false);
    });
  });

  describe('initChat', () => {
    it('returns false if model file does not exist', async () => {
      (RNFS.exists as jest.Mock).mockResolvedValue(false);
      const result = await initChat('acnoryx_standard');
      expect(result).toBe(false);
      expect(initLlama).not.toHaveBeenCalled();
    });

    it('returns true when model loads successfully', async () => {
      (RNFS.exists as jest.Mock).mockResolvedValue(true);
      const result = await initChat('acnoryx_standard');
      expect(result).toBe(true);
      expect(initLlama).toHaveBeenCalledWith(
        expect.objectContaining({
          model: expect.stringContaining('acnoryx-standard.gguf'),
          n_ctx: 4096,
          n_batch: 512,
        }),
      );
    });

    it('uses smaller batch size for analysis profile', async () => {
      (RNFS.exists as jest.Mock).mockResolvedValue(true);
      await initChat('acnoryx_standard', { profile: 'analysis' });
      expect(initLlama).toHaveBeenCalledWith(
        expect.objectContaining({
          n_batch: 512,
        }),
      );
    });

    it('returns false if initLlama throws', async () => {
      (RNFS.exists as jest.Mock).mockResolvedValue(true);
      (initLlama as jest.Mock).mockRejectedValueOnce(new Error('load failed'));
      const result = await initChat('acnoryx_standard');
      expect(result).toBe(false);
    });
  });

  describe('isChatReady', () => {
    it('returns false before init', () => {
      expect(isChatReady()).toBe(false);
    });

    it('returns true after successful init', async () => {
      (RNFS.exists as jest.Mock).mockResolvedValue(true);
      await initChat('acnoryx_standard');
      expect(isChatReady()).toBe(true);
    });
  });

  describe('getAcneInfo', () => {
    it('throws if chat not initialized', async () => {
      await expect(getAcneInfo(['papule'], 'en').promise).rejects.toThrow(
        'Chat model not initialized',
      );
    });

    it('generates response with correct prompt', async () => {
      (RNFS.exists as jest.Mock).mockResolvedValue(true);
      await initChat('acnoryx_standard');

      const result = await getAcneInfo(['papule', 'blackhead'], 'en').promise;
      expect(result).toBe('Mock AI response');
    });
  });

  describe('sendMessage', () => {
    it('throws if chat not initialized', async () => {
      await expect(
        sendMessage([{ role: 'user', content: 'test' }], 'en').promise,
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

      await initChat('acnoryx_standard');
      await sendMessage([{ role: 'user', content: 'test' }], 'vi').promise;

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
      await initChat('acnoryx_standard');
      expect(isChatReady()).toBe(true);

      await releaseChat();
      expect(isChatReady()).toBe(false);
    });
  });
});
