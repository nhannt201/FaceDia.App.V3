import React from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Linking, StyleSheet, Text, View } from 'react-native';
import AppImages from '../assets/images';
import Button from '../components/Button';
import colors from '../constants/colors';
import { Typography } from '../constants/typography';
import { responsive } from '../utils/responsive';

const FindSpaScreen = () => {
  const { t } = useTranslation();
  const openMap = () => {
    const url = 'https://www.google.com/maps/search/?api=1&query=spa';
    Linking.openURL(url);
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.container}>
        <Image
          source={AppImages.spa}
          style={styles.spaImage}
          resizeMode="contain"
        />
        <Text style={styles.text}>{t('find_spa_to_get_recommendation')}</Text>

        <Button title={t('find_spa_nearby')} onPress={openMap} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  spaImage: {
    width: responsive.widthPixel(120),
    height: responsive.widthPixel(120),
    marginBottom: responsive.heightPixel(12),
  },
  text: {
    ...Typography.bodySmall,
    color: colors.strong,
    textAlign: 'center',
    marginBottom: responsive.heightPixel(32),
  },
  requestPermission: {
    ...Typography.bodySmall,
    color: colors.primary,
    fontSize: responsive.fontSize(16),
    fontWeight: 'bold',
    marginTop: responsive.heightPixel(12),
  },
});

export default FindSpaScreen;
