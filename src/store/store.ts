import { configureStore } from '@reduxjs/toolkit';
import diagnosisReducer from './slices/diagnosisSlice';

const store = configureStore({
  reducer: {
    diagnosis: diagnosisReducer,
  },
});

// Define types based on store instance
type AppDispatch = typeof store.dispatch;

// Export store and types
export { store };
export type { AppDispatch };
