import {TFunction} from 'i18next';
import {ACNES} from '../constants/acne';

export const formatDate = (date: string) => {
  return new Date(date).toLocaleDateString();
};

export const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(amount);
};

export const getAcneAreaName = (area: string | undefined, t: TFunction) => {
  if (!area) {
    return '';
  }
  const areaName = ACNES[area as keyof typeof ACNES];
  return areaName[t('language') as keyof typeof areaName];
};
