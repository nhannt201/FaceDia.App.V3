import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface ChatMessage {
    id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: number;
}

interface ChatState {
    messages: ChatMessage[];
    isGenerating: boolean;
    isModelLoaded: boolean;
    isModelAvailable: boolean;
    error: string | null;
}

const initialState: ChatState = {
    messages: [],
    isGenerating: false,
    isModelLoaded: false,
    isModelAvailable: false,
    error: null,
};

const chatSlice = createSlice({
    name: 'chat',
    initialState,
    reducers: {
        setModelAvailable(state, action: PayloadAction<boolean>) {
            state.isModelAvailable = action.payload;
        },
        setModelLoaded(state, action: PayloadAction<boolean>) {
            state.isModelLoaded = action.payload;
        },
        addMessage(state, action: PayloadAction<ChatMessage>) {
            state.messages.push(action.payload);
        },
        updateLastMessage(state, action: PayloadAction<string>) {
            if (state.messages.length > 0) {
                state.messages[state.messages.length - 1].content = action.payload;
            }
        },
        setGenerating(state, action: PayloadAction<boolean>) {
            state.isGenerating = action.payload;
        },
        setError(state, action: PayloadAction<string | null>) {
            state.error = action.payload;
        },
        clearChat(state) {
            state.messages = [];
            state.error = null;
        },
    },
});

export const {
    setModelAvailable,
    setModelLoaded,
    addMessage,
    updateLastMessage,
    setGenerating,
    setError,
    clearChat,
} = chatSlice.actions;

export default chatSlice.reducer;
