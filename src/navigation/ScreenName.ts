export const SCREENS = {
  // Auth screens
  SPLASH: 'Splash',
  LOGIN: 'Login',

  // Main tabs
  MAIN_TAB: 'MainTab',
  HOME: 'Home',
  // FIND_SPA: 'FindSpa',
  CHATBOT: 'Chatbot',
  ABOUT: 'About',

  CREATE_DIAGNOSIS: 'CreateDiagnosis',
  PREVIEW_IMAGE: 'PreviewImage',
  RESULT_DIAGNOSIS: 'ResultDiagnosis',
} as const;

export type ScreenNames = (typeof SCREENS)[keyof typeof SCREENS];
