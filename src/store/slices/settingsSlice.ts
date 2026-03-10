import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { AppSettings, ThemeMode, ChatModelSize, ResponseQuality } from '@/types';

const initialState: AppSettings = {
  language: 'en',
  disclaimerAccepted: false,
  themeMode: 'system',
  sensitivity: 0.05,
  chatModel: 'qwen3_06b',
  autoDownloadDone: false,
  aiEvalEnabled: false,
  responseQuality: 'balanced',
};

const settingsSlice = createSlice({
  name: 'settings',
  initialState,
  reducers: {
    setLanguage(state, action: PayloadAction<'en' | 'vi'>) {
      state.language = action.payload;
    },
    acceptDisclaimer(state) {
      state.disclaimerAccepted = true;
    },
    setThemeMode(state, action: PayloadAction<ThemeMode>) {
      state.themeMode = action.payload;
    },
    setSensitivity(state, action: PayloadAction<number>) {
      state.sensitivity = action.payload;
    },
    setChatModel(state, action: PayloadAction<ChatModelSize>) {
      state.chatModel = action.payload;
    },
    setAutoDownloadDone(state, action: PayloadAction<boolean>) {
      state.autoDownloadDone = action.payload;
    },
    setAiEvalEnabled(state, action: PayloadAction<boolean>) {
      state.aiEvalEnabled = action.payload;
    },
    setResponseQuality(state, action: PayloadAction<ResponseQuality>) {
      state.responseQuality = action.payload;
    },
    resetSettings() {
      return initialState;
    },
  },
});

export const {
  setLanguage,
  acceptDisclaimer,
  setThemeMode,
  setSensitivity,
  setChatModel,
  setAutoDownloadDone,
  setAiEvalEnabled,
  setResponseQuality,
  resetSettings,
} = settingsSlice.actions;

export default settingsSlice.reducer;
