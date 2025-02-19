import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as RNLocalize from 'react-native-localize';
import en from './en.js';
import vi from './vi.js';
import ar from './ar.js';
import hi from './hi.js';
import ind from './id.js';
import km from './km.js';
import zh from './zh.js';

const languageDetector = {
  type: 'languageDetector',
  async: true,
  detect: callback => {
    const locales = RNLocalize.getLocales();
    const locale = locales[0];

    const languageMap = {
      'zh-CN': 'zh-CN',
      'zh-TW': 'zh-TW',
      'zh-HK': 'zh-HK',
      'en-US': 'en-US',
      'en-GB': 'en-GB',
      id: 'id',
      'id-ID': 'id',
      in: 'id',
      'vi-VN': 'vi',
    };

    const languageCode =
      languageMap[locale.languageTag] ||
      languageMap[locale.languageCode] ||
      locale.languageCode;

    callback(languageCode);
  },
  init: () => {},
  cacheUserLanguage: () => {},
};

i18n
  .use(languageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      'en-US': {
        translation: en,
      },
      'en-GB': {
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
      id: {
        translation: ind,
      },
      km: {
        translation: km,
      },
      'zh-CN': {
        translation: zh,
      },
      'zh-TW': {
        translation: zh,
      },
      'zh-HK': {
        translation: zh,
      },
    },
    lng: undefined,
    fallbackLng: {
      'zh-HK': ['zh-TW', 'zh-CN', 'en-US'],
      'zh-TW': ['zh-CN', 'en-US'],
      'zh-CN': ['en-US'],
      'en-GB': ['en-US'],
      id: ['en-US'], // Add specific fallback for Indonesian
      default: ['en-US'],
    },

    ns: ['translation'],
    defaultNS: 'translation',

    interpolation: {
      escapeValue: false,
    },

    react: {
      useSuspense: false,
    },
    debug: true, // Enable debug mode to see more i18n logs
  });

export const changeLanguage = lng => {
  i18n.changeLanguage(lng);
};

export default i18n;
