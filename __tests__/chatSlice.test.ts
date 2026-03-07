import chatReducer, {
    addMessage,
    updateLastMessage,
    setGenerating,
    setModelLoaded,
    setModelAvailable,
    setError,
    clearChat,
} from '@/store/slices/chatSlice';

describe('chatSlice', () => {
    const initialState = {
        messages: [],
        isGenerating: false,
        isModelLoaded: false,
        isModelAvailable: false,
        error: null,
    };

    it('returns initial state', () => {
        const state = chatReducer(undefined, { type: 'unknown' });
        expect(state).toEqual(initialState);
    });

    it('addMessage appends a message', () => {
        const msg = {
            id: '1',
            role: 'user' as const,
            content: 'Hello',
            timestamp: Date.now(),
        };
        const state = chatReducer(initialState, addMessage(msg));
        expect(state.messages).toHaveLength(1);
        expect(state.messages[0].content).toBe('Hello');
    });

    it('updateLastMessage updates last message content', () => {
        const prev = {
            ...initialState,
            messages: [
                { id: '1', role: 'assistant' as const, content: 'He', timestamp: 1 },
            ],
        };
        const state = chatReducer(prev, updateLastMessage('Hello world'));
        expect(state.messages[0].content).toBe('Hello world');
    });

    it('updateLastMessage does nothing on empty messages', () => {
        const state = chatReducer(initialState, updateLastMessage('test'));
        expect(state.messages).toHaveLength(0);
    });

    it('setGenerating updates flag', () => {
        const state = chatReducer(initialState, setGenerating(true));
        expect(state.isGenerating).toBe(true);
    });

    it('setModelLoaded updates flag', () => {
        const state = chatReducer(initialState, setModelLoaded(true));
        expect(state.isModelLoaded).toBe(true);
    });

    it('setModelAvailable updates flag', () => {
        const state = chatReducer(initialState, setModelAvailable(true));
        expect(state.isModelAvailable).toBe(true);
    });

    it('setError stores error string', () => {
        const state = chatReducer(initialState, setError('Something failed'));
        expect(state.error).toBe('Something failed');
    });

    it('clearChat resets messages and error', () => {
        const prev = {
            ...initialState,
            messages: [
                { id: '1', role: 'user' as const, content: 'test', timestamp: 1 },
            ],
            error: 'old error',
        };
        const state = chatReducer(prev, clearChat());
        expect(state.messages).toHaveLength(0);
        expect(state.error).toBeNull();
    });
});
