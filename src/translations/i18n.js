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
import es from './es.js';
import tr from './tr.js';
import ne from './ne.js';
import fr from './fr.js'; // Import French translations
import pt from './pt.js'; // Import Portuguese translations
import th from './th.js'; // Import Thai translations
import ja from './ja.js'; // Import Japanese translations
import ko from './ko.js'; // Import Korean translations
import de from './de.js'; // Import German translations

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
      'es-ES': 'es', // Spain
      'es-MX': 'es', // Mexico
      'es-AR': 'es', // Argentina
      'es-BO': 'es', // Bolivia
      'es-CL': 'es', // Chile
      'es-CO': 'es', // Colombia
      'es-CR': 'es', // Costa Rica
      'es-DO': 'es', // Dominican Republic
      'es-EC': 'es', // Ecuador
      'es-GT': 'es', // Guatemala
      'es-HN': 'es', // Honduras
      'es-NI': 'es', // Nicaragua
      'es-PA': 'es', // Panama
      'es-PE': 'es', // Peru
      'es-PR': 'es', // Puerto Rico
      'es-PY': 'es', // Paraguay
      'es-SV': 'es', // El Salvador
      'es-UY': 'es', // Uruguay
      'es-VE': 'es', // Venezuela
      'es-419': 'es', // Latin American Spanish
      'tr-TR': 'tr', // Turkey
      tr: 'tr',
      'ne-NP': 'ne', // Nepal
      ne: 'ne',
      'fr-FR': 'fr', // France
      'fr-BE': 'fr', // Belgium
      'fr-CA': 'fr', // Canada
      'fr-CH': 'fr', // Switzerland      'fr-LU': 'fr', // Luxembourg
      fr: 'fr',
      'pt-PT': 'pt', // Portugal
      'pt-BR': 'pt', // Brazil
      'pt-AO': 'pt', // Angola
      'pt-MZ': 'pt', // Mozambique
      'pt-CV': 'pt', // Cape Verde
      'pt-GW': 'pt', // Guinea-Bissau      'pt-ST': 'pt', // São Tomé and Príncipe
      'pt-TL': 'pt', // East Timor
      pt: 'pt',
      'th-TH': 'th', // Thailand
      th: 'th',
      'ja-JP': 'ja', // Japan
      ja: 'ja',
      'ko-KR': 'ko', // South Korea
      'ko-KP': 'ko', // North Korea
      ko: 'ko',
      'de-DE': 'de', // Germany
      'de-AT': 'de', // Austria
      'de-CH': 'de', // Switzerland
      'de-LU': 'de', // Luxembourg
      'de-BE': 'de', // Belgium
      de: 'de',
    };

    let languageCode =
      languageMap[locale.languageTag] ||
      languageMap[locale.languageCode] ||
      locale.languageCode; // Ensure all Spanish variants map to 'es'
    if (languageCode.startsWith('es')) {
      languageCode = 'es';
    }

    // Ensure all French variants map to 'fr'
    if (languageCode.startsWith('fr')) {
      languageCode = 'fr';
    }

    // Ensure all Portuguese variants map to 'pt'
    if (languageCode.startsWith('pt')) {
      languageCode = 'pt';
    }

    // Ensure all Thai variants map to 'th'
    if (languageCode.startsWith('th')) {
      languageCode = 'th';
    }

    // Ensure all Japanese variants map to 'ja'
    if (languageCode.startsWith('ja')) {
      languageCode = 'ja';
    }

    // Ensure all Korean variants map to 'ko'
    if (languageCode.startsWith('ko')) {
      languageCode = 'ko';
    }

    // Ensure all German variants map to 'de'
    if (languageCode.startsWith('de')) {
      languageCode = 'de';
    }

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
      es: {
        translation: es,
      },
      tr: {
        translation: tr,
      },
      ne: {
        translation: ne,
      },
      fr: {
        translation: fr,
      },
      pt: {
        translation: pt,
      },
      th: {
        translation: th,
      },
      ja: {
        translation: ja,
      },
      ko: {
        translation: ko,
      },
      de: {
        translation: de,
      },
    },
    lng: undefined,
    fallbackLng: {
      'zh-HK': ['zh-TW', 'zh-CN', 'en-US'],
      'zh-TW': ['zh-CN', 'en-US'],
      'zh-CN': ['en-US'],
      'en-GB': ['en-US'],
      id: ['en-US'], // Add specific fallback for Indonesian
      'tr-TR': ['tr', 'en-US'],
      'ne-NP': ['ne', 'en-US'],
      'fr-BE': ['fr', 'en-US'],
      'fr-CA': ['fr', 'en-US'],
      'fr-CH': ['fr', 'en-US'],
      'fr-LU': ['fr', 'en-US'],
      'pt-BR': ['pt', 'en-US'],
      'pt-PT': ['pt', 'en-US'],
      'pt-AO': ['pt', 'en-US'],
      'pt-MZ': ['pt', 'en-US'],
      'pt-CV': ['pt', 'en-US'],
      'pt-GW': ['pt', 'en-US'],
      'pt-ST': ['pt', 'en-US'],
      'pt-TL': ['pt', 'en-US'],
      'th-TH': ['th', 'en-US'],
      'ja-JP': ['ja', 'en-US'],
      'ko-KR': ['ko', 'en-US'],
      'ko-KP': ['ko', 'en-US'],
      'de-DE': ['de', 'en-US'],
      'de-AT': ['de', 'en-US'],
      'de-CH': ['de', 'en-US'],
      'de-LU': ['de', 'en-US'],
      'de-BE': ['de', 'en-US'],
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
