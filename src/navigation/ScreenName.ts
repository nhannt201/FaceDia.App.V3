export const SCREENS = {
  // Auth screens
  SPLASH: 'Splash',
  LOGIN: 'Login',

  // Main tabs
  MAIN_TAB: 'MainTab',
  HOME: 'Home',

  CREATE_DIAGNOSIS: 'CreateDiagnosis',
  PREVIEW_IMAGE: 'PreviewImage',
  RESULT_DIAGNOSIS: 'ResultDiagnosis',
} as const;

// Tạo type để TypeScript có thể check
export type ScreenNames = (typeof SCREENS)[keyof typeof SCREENS];
