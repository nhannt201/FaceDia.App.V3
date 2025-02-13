import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import diagnosisReducer from './slices/diagnosisSlice';

const store = configureStore({
  reducer: {
    auth: authReducer,
    diagnosis: diagnosisReducer,
  },
});

// Define types based on store instance
type AppDispatch = typeof store.dispatch;

// Export store and types
export { store };
export type { AppDispatch };
