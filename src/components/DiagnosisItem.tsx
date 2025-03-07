import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { DiagnosisRecord } from '../types/index';
import { useTranslation } from 'react-i18next';
import { Typography } from '../constants/typography';
import { responsive } from '../utils/responsive';
import AppColors from '../constants/colors';
import AppImages from '../assets/images';
import { AcneAreasIcon } from './AcneAreasIcon';
import { formatTimestamp } from '../utils/dateFormat';

type Props = {
  item: DiagnosisRecord;
  isSelectionMode?: boolean;
  isSelected?: boolean;
  onLongPress?: () => void;
  onSelect?: () => void;
  onPress?: () => void;
};

export const DiagnosisItem: React.FC<Props> = ({
  item,
  isSelectionMode,
  isSelected,
  onLongPress,
  onSelect,
  onPress,
}) => {
  const { t } = useTranslation();

  const handlePress = () => {
    if (isSelectionMode) {
      onSelect?.();
    } else {
      onPress?.();
    }
  };

  return (
    <TouchableOpacity
      style={styles.diagnosisItem}
      onPress={handlePress}
      onLongPress={onLongPress}
    >
      <View style={styles.itemLeft}>
        <View style={styles.thumbnailContainer}>
          <Image
            source={{ uri: item.imageUri }}
            style={styles.thumbnail}
            resizeMode="contain"
          />
        </View>
        <View style={styles.itemInfoContainer}>
          <View style={styles.itemInfo}>
            <Text style={Typography.bodyLargeMedium}>{item.id ?? ''}</Text>
            <View style={styles.acneAreasContainer}>
              <AcneAreasIcon
                numberAreas={
                  item.result.average.length === 0
                    ? 0
                    : item.result.details.length
                }
              />
              <Text style={Typography.bodySmall}>
                {item.result.average.length === 0
                  ? 0
                  : item.result.details.length}{' '}
                {t('acneAreas')}
              </Text>
            </View>
          </View>

          <View style={styles.itemRight}>
            <Text style={[Typography.bodySmall, { color: AppColors.subText }]}>
              {formatTimestamp(item.timestamp)}
            </Text>
            <Image
              source={AppImages.ic_arrow_right}
              style={styles.chevronIcon}
              resizeMode="contain"
            />
          </View>
        </View>
      </View>
      {isSelectionMode && (
        <Image
          source={
            isSelected
              ? AppImages.radio_button_active
              : AppImages.radio_button_inactive
          }
          style={styles.checkIcon}
        />
      )}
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
    flex: 1,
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
  checkboxContainer: {
    marginRight: responsive.widthPixel(12),
  },
  checkbox: {
    width: responsive.widthPixel(24),
    height: responsive.widthPixel(24),
    borderRadius: responsive.widthPixel(12),
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },

  checkIcon: {
    width: responsive.widthPixel(20),
    height: responsive.widthPixel(20),
    marginLeft: responsive.widthPixel(6),
    marginTop: responsive.heightPixel(12),
  },
});
