import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { AppSettings, ThemeMode } from '@/types';

const initialState: AppSettings = {
  language: 'en',
  disclaimerAccepted: false,
  themeMode: 'system',
  sensitivity: 0.05,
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
  resetSettings,
} = settingsSlice.actions;

export default settingsSlice.reducer;
