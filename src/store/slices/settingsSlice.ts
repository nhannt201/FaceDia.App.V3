import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import * as RNLocalize from 'react-native-localize';
import { AppSettings, ThemeMode, ResponseQuality } from '@/types';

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
  chatModel: 'acnoryx_08b',
  autoDownloadDone: false,
  aiEvalEnabled: true,
  responseQuality: 'balanced',
  reasoningEnabled: false,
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
    setAutoDownloadDone(state, action: PayloadAction<boolean>) {
      state.autoDownloadDone = action.payload;
    },
    setAiEvalEnabled(state, action: PayloadAction<boolean>) {
      state.aiEvalEnabled = action.payload;
    },
    setReasoningEnabled(state, action: PayloadAction<boolean>) {
      state.reasoningEnabled = action.payload;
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
  setAutoDownloadDone,
  setAiEvalEnabled,
  setReasoningEnabled,
  setResponseQuality,
  resetSettings,
} = settingsSlice.actions;

export default settingsSlice.reducer;
