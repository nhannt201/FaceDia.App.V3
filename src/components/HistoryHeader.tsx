import React from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppImages from '../assets/images';
import AppColors from '../constants/colors';
import { Typography } from '../constants/typography';
import { responsive } from '../utils/responsive';


type Props = {
  isSelectionMode: boolean;
  selectedCount: number;
  onCancel: () => void;
};

export const HistoryHeader: React.FC<Props> = ({
  isSelectionMode,
  selectedCount,
  onCancel
}) => {
  const { t } = useTranslation();

  return (
    <View style={styles.historyHeader}>
      <Text style={[Typography.title2, { color: AppColors.strong }]}>
        {isSelectionMode
          ? `Đang chọn ${selectedCount}`
          : t('history.title')
        }
      </Text>
      {isSelectionMode ? (
        <TouchableOpacity onPress={onCancel}>
          <Text style={[Typography.bodyLargeMedium, { color: AppColors.primary }]}>
            Hủy
          </Text>
        </TouchableOpacity>
      ) :

        <TouchableOpacity style={styles.periodContainer}>
          <Text style={[Typography.bodyLargeMedium, { color: AppColors.strong }]}>{t('history.period')}</Text>
          <Image resizeMode="contain" source={AppImages.arrow_down} style={styles.arrowDown} />
        </TouchableOpacity>}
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