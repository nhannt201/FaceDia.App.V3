import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Typography } from '../constants/typography';
import AppColors from '../constants/colors';
import AppImages from '../assets/images';
import { responsive } from '../utils/responsive';

export const HistoryHeader: React.FC = () => {
  const { t } = useTranslation();

  return (
    <View style={styles.historyHeader}>
      <Text style={[Typography.title2, { color: AppColors.strong }]}>{t('history.title')}</Text>
      <TouchableOpacity style={styles.periodContainer}>
        <Text style={[Typography.bodyLargeMedium, { color: AppColors.strong }]}>{t('history.period')}</Text>
        <Image resizeMode="contain" source={AppImages.arrow_down} style={styles.arrowDown} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  historyTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  periodText: {
    color: '#666',
  },
  periodContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: responsive.widthPixel(6),
    borderWidth: 1,
    borderColor: AppColors.stroke,
    borderRadius: responsive.widthPixel(4),
    paddingHorizontal: responsive.widthPixel(8),
    paddingVertical: responsive.heightPixel(4),
  },
  arrowDown: {
    width: responsive.widthPixel(10),
    height: responsive.widthPixel(10),
  },
}); 