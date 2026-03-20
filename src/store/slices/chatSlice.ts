import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { cleanResponse } from '@/utils/textClean';
import { ChatSession } from '@/types';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  thinking?: string;
  cancelled?: boolean;
  timestamp: number;
}

interface ChatState {
  messages: ChatMessage[];
  suggestions: string[];
  activeSessionId: string | null;
  sessions: ChatSession[];
  isGenerating: boolean;
  isModelLoaded: boolean;
  isModelAvailable: boolean;
  isDownloading: boolean;
  downloadProgress: number;
  error: string | null;
}

const initialState: ChatState = {
  messages: [],
  suggestions: [],
  activeSessionId: null,
  sessions: [],
  isGenerating: false,
  isModelLoaded: false,
  isModelAvailable: false,
  isDownloading: false,
  downloadProgress: 0,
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
    setSuggestions(state, action: PayloadAction<string[]>) {
      state.suggestions = action.payload;
    },
    updateLastMessage(state, action: PayloadAction<string>) {
      if (state.messages.length > 0) {
        state.messages[state.messages.length - 1].content = cleanResponse(
          action.payload,
        );
      }
    },
    updateLastMessageThinking(state, action: PayloadAction<string>) {
      if (state.messages.length > 0) {
        state.messages[state.messages.length - 1].thinking = cleanResponse(
          action.payload,
        );
      }
    },
    setGenerating(state, action: PayloadAction<boolean>) {
      state.isGenerating = action.payload;
    },
    setError(state, action: PayloadAction<string | null>) {
      state.error = action.payload;
    },
    setDownloading(state, action: PayloadAction<boolean>) {
      state.isDownloading = action.payload;
      if (!action.payload) {
        state.downloadProgress = 0;
      }
    },
    setDownloadProgress(state, action: PayloadAction<number>) {
      state.downloadProgress = action.payload;
    },
    clearChat(state) {
      state.messages = [];
      state.suggestions = [];
      state.error = null;
      state.activeSessionId = null;
    },
    setActiveSessionId(state, action: PayloadAction<string | null>) {
      state.activeSessionId = action.payload;
    },
    setSessions(state, action: PayloadAction<ChatSession[]>) {
      state.sessions = action.payload;
    },
    removeSession(state, action: PayloadAction<string>) {
      state.sessions = state.sessions.filter(s => s.id !== action.payload);
    },
    markLastMessageCancelled(state) {
      const last = state.messages[state.messages.length - 1];
      if (last && last.role === 'assistant') {
        last.cancelled = true;
      }
    },
    removeLastMessage(state) {
      state.messages.pop();
    },
  },
});

export const {
  setModelAvailable,
  setModelLoaded,
  addMessage,
  setSuggestions,
  updateLastMessage,
  updateLastMessageThinking,
  setGenerating,
  setError,
  setDownloading,
  setDownloadProgress,
  clearChat,
  setActiveSessionId,
  setSessions,
  removeSession,
  markLastMessageCancelled,
  removeLastMessage,
} = chatSlice.actions;

export default chatSlice.reducer;
