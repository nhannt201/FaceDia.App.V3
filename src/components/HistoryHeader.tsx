import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppImages from '../assets/images';
import AppColors from '../constants/colors';
import { Typography } from '../constants/typography';
import { responsive } from '../utils/responsive';
import DateRangePickerModal from './DateRangePickerModal';

type Props = {
  isSelectionMode: boolean;
  selectedCount: number;
  onCancel: () => void;
  onDateRangeSelect: (startDate: Date, endDate: Date) => void;
  dateRange: { start: Date; end: Date };
};

export const HistoryHeader: React.FC<Props> = ({
  isSelectionMode,
  selectedCount,
  onCancel,
  onDateRangeSelect,
  dateRange,
}) => {
  const { t } = useTranslation();
  const [modalVisible, setModalVisible] = useState(false);

  const handleDateRangeSelect = (startDate: Date, endDate: Date) => {
    onDateRangeSelect(startDate, endDate);
  };

  const getDateRangeText = () => {
    const startDate = dateRange.start;
    const endDate = dateRange.end;
    const timeDiff = Math.abs(endDate.getTime() - startDate.getTime());
    const dayDiff = Math.ceil(timeDiff / (1000 * 3600 * 24));

    return `${dayDiff} ${t('days')}`;
  };

  return (
    <View style={styles.historyHeader}>
      <Text style={[Typography.title2, { color: AppColors.strong }]}>
        {isSelectionMode ? `Đang chọn ${selectedCount}` : t('history.title')}
      </Text>
      {isSelectionMode ? (
        <TouchableOpacity onPress={onCancel}>
          <Text
            style={[Typography.bodyLargeMedium, { color: AppColors.primary }]}
          >
            {t('cancel')}
          </Text>
        </TouchableOpacity>
      ) : (
        <>
          <TouchableOpacity
            style={styles.periodContainer}
            onPress={() => setModalVisible(true)}
          >
            <Text
              style={[Typography.bodyLargeMedium, { color: AppColors.strong }]}
            >
              {' '}
              {getDateRangeText()}
            </Text>
            <Image
              resizeMode="contain"
              source={AppImages.arrow_down}
              style={styles.arrowDown}
            />
          </TouchableOpacity>
          <DateRangePickerModal
            visible={modalVisible}
            onClose={() => setModalVisible(false)}
            onSelect={handleDateRangeSelect}
            dateRange={dateRange}
          />
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    height: responsive.heightPixel(40),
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
