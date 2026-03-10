import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import * as RNLocalize from 'react-native-localize';
import {
  AppSettings,
  ThemeMode,
  ChatModelSize,
  ResponseQuality,
} from '@/types';

function getDefaultLanguage(): 'en' | 'vi' {
  const locales = RNLocalize.getLocales();
  const languageCode = locales[0]?.languageCode;
  return languageCode === 'vi' ? 'vi' : 'en';
}

const initialState: AppSettings = {
  language: getDefaultLanguage(),
  disclaimerAccepted: false,
  themeMode: 'system',
  sensitivity: 0.05,
  chatModel: 'qwen3_06b',
  autoDownloadDone: false,
  aiEvalEnabled: true,
  verifyAiResponse: false,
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
    setVerifyAiResponse(state, action: PayloadAction<boolean>) {
      state.verifyAiResponse = action.payload;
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
  setVerifyAiResponse,
  setResponseQuality,
  resetSettings,
} = settingsSlice.actions;

export default settingsSlice.reducer;
