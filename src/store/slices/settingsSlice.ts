import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { AppSettings, ThemeMode, ChatModelSize } from '@/types';

const initialState: AppSettings = {
  language: 'en',
  disclaimerAccepted: false,
  themeMode: 'system',
  sensitivity: 0.05,
  chatModel: 'gemma3_1b',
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
  resetSettings,
} = settingsSlice.actions;

export default settingsSlice.reducer;
