import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Linking,
  ActivityIndicator,
} from 'react-native';
import AppImages from '../assets/images';
import { responsive } from '../utils/responsive';
import { Typography } from '../constants/typography';
import AppColors from '../constants/colors';

interface HeaderHomeProps {
  onRateApp: () => void;
  isLoading: boolean;
}

export const HeaderHome: React.FC<HeaderHomeProps> = ({
  onRateApp,
  isLoading,
}) => {
  const { t } = useTranslation();

  return (
    <View style={styles.header}>
      <Image source={AppImages.logo} style={styles.avatar} />
      <View style={styles.titleContainer}>
        <Text style={Typography.title2}>FaceDia</Text>
        <Text style={Typography.bodySmall}>{t('appTitle')}</Text>
      </View>
      <TouchableOpacity
        onPress={onRateApp}
        disabled={isLoading}
        style={styles.rateAppButton}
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
  rateAppButton: {
    justifyContent: 'center',
    alignItems: 'center',
    width: responsive.widthPixel(40),
    height: responsive.heightPixel(40),
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  titleContainer: {
    flex: 1,
    marginLeft: responsive.widthPixel(12),
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2D6A4F',
  },
  subtitle: {
    fontSize: 16,
    color: '#333',
  },

  themeIcon: {
    width: responsive.widthPixel(40),
    height: responsive.heightPixel(40),
  },
});
