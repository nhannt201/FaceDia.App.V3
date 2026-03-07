import { configureStore } from '@reduxjs/toolkit';
import scanReducer from '@/store/slices/scanSlice';
import settingsReducer from '@/store/slices/settingsSlice';
import chatReducer from '@/store/slices/chatSlice';

export const store = configureStore({
  reducer: {
    scan: scanReducer,
    settings: settingsReducer,
    chat: chatReducer,
  },
  middleware: getDefaultMiddleware =>
    getDefaultMiddleware({
      serializableCheck: false,
    }),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
