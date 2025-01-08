import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { DiagnosisRecord } from '../types/index';
import { useTranslation } from 'react-i18next';
import { Typography } from '../constants/typography';
import { responsive } from '../utils/responsive';
import AppColors from '../constants/colors';
import AppImages from '../assets/images';

type Props = {
  item: DiagnosisRecord;
};

export const DiagnosisItem: React.FC<Props> = ({ item }) => {
  const { t } = useTranslation();

  const acneAreasIconColor = (numberAreas: number) => {
    switch (numberAreas) {
      case 1:
        return AppColors.secondary;
      case 2:
        return AppColors.info;
      default:
        return AppColors.primary;
    }
  }
  return (
    <TouchableOpacity style={styles.diagnosisItem}>
      <View style={styles.itemLeft}>
        <View style={styles.thumbnailContainer}>
          <View style={styles.thumbnail} />
        </View>
        <View style={styles.itemInfoContainer}>
          <View style={styles.itemInfo}>
            <Text style={Typography.bodyLargeMedium}>{item.id}</Text>
            <View style={styles.acneAreasContainer}>
              <View style={[styles.acneAreasIcon, { backgroundColor: acneAreasIconColor(item.acneAreas) }]} />
              <Text style={Typography.bodySmall}>{item.acneAreas} {t('acneAreas')}</Text>
            </View>
          </View>

          <View style={styles.itemRight}>
            <Text style={[Typography.bodySmall, { color: AppColors.subText }]}>{item.date} {item.time}</Text>
            <Image source={AppImages.ic_arrow_right} style={styles.chevronIcon} />
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  diagnosisItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  itemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  thumbnailContainer: {
    marginRight: 12,
  },
  thumbnail: {
    width: 50,
    height: 50,
    backgroundColor: '#eee',
    borderRadius: 8,
  },
  itemInfo: {
    justifyContent: 'center',
    flex: 1,
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '500',
  },
  itemSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  itemDate: {
    color: '#666',

  },
  acneAreasContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: responsive.widthPixel(4),
  },
  acneAreasIcon: {
    width: responsive.widthPixel(4),
    height: responsive.widthPixel(12),
    backgroundColor: '#eee',
    borderRadius: 8,

  },
  itemRight: {
    alignItems: 'center',
    gap: responsive.widthPixel(6),
    flexDirection: 'row',
  },
  chevronIcon: {
    width: responsive.widthPixel(4),
    height: responsive.widthPixel(8),
  },
  itemInfoContainer: {
    flex: 1,
    borderBottomWidth: 1,
    alignItems: 'flex-start',
    borderBottomColor: AppColors.stroke,
    flexDirection: 'row',
    paddingVertical: responsive.heightPixel(12),
  },
}); 