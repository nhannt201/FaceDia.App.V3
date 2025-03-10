import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from 'react-native';
import AppImages from '../assets/images';
import { responsive } from '../utils/responsive';
import { Typography } from '../constants/typography';
import AppColors from '../constants/colors';

interface HeaderHomeProps {
  onRateApp: () => void;
  onFeedback: () => void;
  isLoading: boolean;
  isLoadingFeedback: boolean;
}

export const HeaderHome: React.FC<HeaderHomeProps> = ({
  onRateApp,
  onFeedback,
  isLoading,
  isLoadingFeedback,
}) => {
  const { t } = useTranslation();

  return (
    <View style={styles.header}>
      <Image source={AppImages.logo} style={styles.avatar} />
      <View style={styles.titleContainer}>
        <Text style={Typography.title2}>FaceDia</Text>
        <Text style={Typography.bodySmall}>{t('appTitle')}</Text>
      </View>
      <View style={styles.actionsContainer}>
        <TouchableOpacity
          onPress={onRateApp}
          disabled={isLoading}
          style={styles.actionButton}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color={AppColors.primary} />
          ) : (
            <Image
              source={AppImages.rate_app}
              resizeMode="contain"
              style={styles.themeIcon}
            />
          )}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onFeedback}
          disabled={isLoadingFeedback}
          style={styles.actionButton}
        >
          {isLoadingFeedback ? (
            <ActivityIndicator size="small" color={AppColors.primary} />
          ) : (
            <Image
              source={AppImages.ic_feedback}
              resizeMode="contain"
              style={styles.feedbackIcon}
            />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: responsive.widthPixel(16),
    height: responsive.heightPixel(64),
  },
  actionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: responsive.widthPixel(8),
  },
  actionButton: {
    justifyContent: 'center',
    alignItems: 'center',
    width: responsive.widthPixel(40),
    height: responsive.heightPixel(40),
    backgroundColor: AppColors.light,
    borderRadius: 20,
  },
  avatar: {
    width: responsive.widthPixel(40),
    height: responsive.heightPixel(40),
    borderRadius: 20,
  },
  titleContainer: {
    flex: 1,
    marginLeft: responsive.widthPixel(12),
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  themeIcon: {
    width: responsive.widthPixel(40),
    height: responsive.heightPixel(40),
  },
  feedbackIcon: {
    width: responsive.widthPixel(15),
    height: responsive.heightPixel(15),
    backgroundColor: AppColors.light,
  },
});
