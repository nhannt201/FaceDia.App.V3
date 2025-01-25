import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.js';
import vi from './vi.js';
import ar from './ar.js';
import hi from './hi.js';
import ind from './in.js';
import km from './km.js';
import zh from './zh.js';


i18n.use(initReactI18next).init({
  resources: {
    en: {
      translation: en,
    },
    vi: {
      translation: vi,
    },
    ar: {
      translation: ar,
    },
    hi: {
      translation: hi,
    },
    in: {
      translation: ind,
    },
    km: {
      translation: km,
    },
    zh: {
      translation: zh,
    },
  },
  lng: 'en', // default language
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

export const changeLanguage = (lng) => {
  i18n.changeLanguage(lng);
};

export default i18n; 