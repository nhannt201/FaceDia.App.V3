import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en';
import vi from './vi';

i18n.use(initReactI18next).init({
  resources: {
    en: {
      translation: en,
    },
    vi: {
      translation: vi,
    },
  },
  lng: 'vi', // ngôn ngữ mặc định
  fallbackLng: 'vi',
  interpolation: {
    escapeValue: false,
  },
});

// Thêm hàm để chuyển đổi ngôn ngữ
export const changeLanguage = (lng) => {
  i18n.changeLanguage(lng);
};

export default i18n; 