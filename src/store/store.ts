import { configureStore, Middleware } from '@reduxjs/toolkit';
import scanReducer from '@/store/slices/scanSlice';
import settingsReducer from '@/store/slices/settingsSlice';
import chatReducer from '@/store/slices/chatSlice';
import { settingsStorage } from '@/services/storage';
import type { AppSettings } from '@/types';

// Persist settings to AsyncStorage on every settings action
const settingsPersistMiddleware: Middleware = storeAPI => next => action => {
  const result = next(action);
  if (
    typeof action === 'object' &&
    action !== null &&
    'type' in action &&
    typeof (action as { type: string }).type === 'string' &&
    (action as { type: string }).type.startsWith('settings/')
  ) {
    const state = storeAPI.getState() as { settings: AppSettings };
    settingsStorage.save(state.settings);
  }
  return result;
};

export const store = configureStore({
  reducer: {
    scan: scanReducer,
    settings: settingsReducer,
    chat: chatReducer,
  },
  middleware: getDefaultMiddleware =>
    getDefaultMiddleware({
      serializableCheck: false,
    }).concat(settingsPersistMiddleware),
});

/**
 * Load persisted settings from AsyncStorage into the store.
 * Call once at app startup.
 */
export async function loadPersistedSettings(): Promise<Partial<AppSettings> | null> {
  const saved = await settingsStorage.load();
  if (saved) {
    if (saved.language)
      store.dispatch({ type: 'settings/setLanguage', payload: saved.language });
    if (saved.themeMode)
      store.dispatch({
        type: 'settings/setThemeMode',
        payload: saved.themeMode,
      });
    if (saved.sensitivity != null)
      store.dispatch({
        type: 'settings/setSensitivity',
        payload: saved.sensitivity,
      });
    if (saved.disclaimerAccepted)
      store.dispatch({ type: 'settings/acceptDisclaimer' });
    if (saved.aiEvalEnabled != null)
      store.dispatch({
        type: 'settings/setAiEvalEnabled',
        payload: saved.aiEvalEnabled,
      });
    if (saved.reasoningEnabled != null)
      store.dispatch({
        type: 'settings/setReasoningEnabled',
        payload: saved.reasoningEnabled,
      });
    if (saved.responseQuality)
      store.dispatch({
        type: 'settings/setResponseQuality',
        payload: saved.responseQuality,
      });
    if (saved.chatModel)
      store.dispatch({
        type: 'settings/setChatModel',
        payload: saved.chatModel,
      });
  }

  return saved;
}

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
