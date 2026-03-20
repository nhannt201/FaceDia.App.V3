import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import * as RNLocalize from 'react-native-localize';
import {
  AppSettings,
  ChatModelSize,
  ThemeMode,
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
  sensitivity: 0.1, // 'ultraSensitive' preset — catches the most detail by default
  chatModel: 'acnoryx_fast',
  aiEvalEnabled: true,
  responseQuality: 'quality',
  reasoningEnabled: true,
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
    setAiEvalEnabled(state, action: PayloadAction<boolean>) {
      state.aiEvalEnabled = action.payload;
    },
    setReasoningEnabled(state, action: PayloadAction<boolean>) {
      state.reasoningEnabled = action.payload;
    },
    setResponseQuality(state, action: PayloadAction<ResponseQuality>) {
      state.responseQuality = action.payload;
    },
    setChatModel(state, action: PayloadAction<ChatModelSize>) {
      state.chatModel = action.payload;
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
  setAiEvalEnabled,
  setReasoningEnabled,
  setResponseQuality,
  setChatModel,
  resetSettings,
} = settingsSlice.actions;

export default settingsSlice.reducer;
