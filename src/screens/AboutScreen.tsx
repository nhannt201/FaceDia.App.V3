import React from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import AppImages from '../assets/images';
import { Typography } from '../constants/typography';
import { responsive } from '../utils/responsive';
import AppColors from '../constants/colors';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import DeviceInfo from 'react-native-device-info';
import AppConfig from '../constants/appConfig';
import Share from 'react-native-share';
import logger from '../utils/logger';
import useScreenTracking from '../hooks/useScreenTracking';

const AboutScreen = () => {
  const { t } = useTranslation();

  useScreenTracking();

  const version = DeviceInfo.getVersion();

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{t('aboutApp')}</Text>
        <TouchableOpacity
          onPress={() => {
            const handleShare = async () => {
              try {
                await Share.open({
                  message: `${t('downloadApp')} ${AppConfig.playStoreUrl}`,
                });
              } catch (err: any) {
                // Ignore user-cancelled share action to avoid uncaught promise
                if (
                  err &&
                  (err.message === 'User did not share' ||
                    err.error === 'User did not share' ||
                    err.code === 'ECANCELLED')
                ) {
                  return;
                }
                logger.error(err);
              }
            };
            handleShare();
          }}
        >
          <Image
            resizeMode="contain"
            source={AppImages.ic_share_app}
            style={styles.ic_share_app}
          />
        </TouchableOpacity>
      </View>
      <ScrollView>
        <Image source={AppImages.about_app} style={styles.image} />
        <View style={styles.content}>
          <Text style={styles.sectionTitle}>{t('introduce')}</Text>
          <Text style={styles.sectionText}>{t('aboutAppIntroduce')}</Text>

          <Text style={styles.sectionTitle}>{t('privacy')}</Text>
          <Text style={styles.sectionText}>{t('aboutAppPrivacy')}</Text>
          <Text style={styles.sectionText}>{t('aboutAppPrivacy_2')}</Text>

          <View style={styles.versionContainer}>
            <Text style={styles.sectionTitle}>{t('appInfo')}</Text>
            <Text style={styles.versionText}>
              {t('version')} {version}
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  content: {
    padding: responsive.widthPixel(16),
  },
  image: {
    width: '100%',
    height: responsive.heightPixel(280),
  },
  sectionTitle: {
    ...Typography.bodyLargeSemiBold,
  },
  sectionText: {
    ...Typography.bodyLargeRead,
    marginTop: responsive.heightPixel(8),
    marginBottom: responsive.heightPixel(24),
  },
  versionText: {
    ...Typography.bodyLargeRead,
    color: AppColors.subText,
  },
  version: {
    fontSize: 14,
    color: '#999',
    textAlign: 'right',
    marginTop: 20,
  },
  header: {
    height: responsive.heightPixel(64),
    paddingHorizontal: responsive.widthPixel(16),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    ...Typography.title2,
    color: AppColors.strong,
    flex: 1,
  },
  ic_share_app: {
    width: responsive.widthPixel(24),
    height: responsive.heightPixel(24),
  },
  versionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});

export default AboutScreen;
