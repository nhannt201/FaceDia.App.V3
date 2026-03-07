import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as RNLocalize from 'react-native-localize';
import en from '@/i18n/locales/en';
import vi from '@/i18n/locales/vi';

const languageDetector = {
    type: 'languageDetector' as const,
    async: true,
    detect: (callback: (lng: string) => void) => {
        const locales = RNLocalize.getLocales();
        const languageCode = locales[0]?.languageCode ?? 'en';
        // Only support en and vi
        callback(languageCode === 'vi' ? 'vi' : 'en');
    },
    init: () => { },
    cacheUserLanguage: () => { },
};

i18n
    .use(languageDetector)
    .use(initReactI18next)
    .init({
        resources: {
            en: { translation: en },
            vi: { translation: vi },
        },
        fallbackLng: 'en',
        interpolation: {
            escapeValue: false,
        },
        react: {
            useSuspense: false,
        },
    });

export default i18n;
