import React, { useEffect } from 'react';
import logger from '../utils/logger';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Image,
  BackHandler,
} from 'react-native';
import AppImages from '../assets/images';
import AppColors from '../constants/colors';
import { Typography } from '../constants/typography';
import { AcneData } from '../types/api.types';
import { responsive } from '../utils/responsive';
import { useTranslation } from 'react-i18next';
import { MIN_DETAIL_PERCENT } from '../constants/displayConfig';
import InfoModal, { InfoModalRef } from './InfoModal';
import {
  getRemoteConfig,
  getValue,
} from '@react-native-firebase/remote-config';
import { getApp } from '@react-native-firebase/app';
import { AcneItemConfig } from '../types/api.types';
import LottieView from 'lottie-react-native';

interface DetailAreaProps {
  acneData: AcneData[] | null;
  onClose: () => void;
  currentIndex: number;
  totalDetails: number;
  onNavigate: (direction: 'next' | 'prev') => void;
}

const DetailArea: React.FC<DetailAreaProps> = ({
  acneData,
  onClose,
  currentIndex,
  totalDetails,
  onNavigate,
}) => {
  const { t } = useTranslation();
  const [acneDataConfig, setAcneDataConfig] = React.useState<
    AcneItemConfig[] | null
  >(null);
  const [isInfoModalVisible, setIsInfoModalVisible] = React.useState(false);
  const modalRef = React.useRef<InfoModalRef>(null);

  useEffect(() => {
    getAcneData();
  }, []);

  const getAcneData = async () => {
    const remoteConfig = getRemoteConfig(getApp());
    const acneData = getValue(remoteConfig, 'acne_data').asString();
    const parsedData = JSON.parse(acneData);
    setAcneDataConfig(parsedData);
  };

  const getAcneName = (acneType: string) => {
    if (acneDataConfig && acneDataConfig.length > 0) {
      const acne = acneDataConfig?.find(
        (item: any) => item.acneType.toLowerCase() === acneType.toLowerCase(),
      );
      return acne?.data.name[t('language')];
    }
    return 'Unknown';
  };

  const handleOpenModal = async (acne: string) => {
    try {
      const newData: AcneItemConfig | undefined = acneDataConfig?.find(
        (item: any) => item.acneType.toLowerCase() === acne.toLowerCase(),
      );

      if (newData) {
        modalRef.current?.updateModalData(newData);
        setIsInfoModalVisible(true);
      }
    } catch (error) {
      logger.error('Error:', error);
    }
  };

  const data = acneData
    ?.filter(item => item.percent * 100 > MIN_DETAIL_PERCENT)
    .sort((a, b) => b.percent - a.percent);

  const getBarColor = (percent: number) => {
    if (percent > 75) return AppColors.danger;
    if (percent > 50) return AppColors.warning;
    return AppColors.yellow;
  };

  // Add back handler
  useEffect(() => {
    const backAction = () => {
      onClose();
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );

    return () => backHandler.remove();
  }, [onClose]);

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>
            {t('acnes_info')} ({currentIndex + 1}/{totalDetails})
          </Text>
          <View style={styles.headerActions}>
            {totalDetails > 1 && (
              <View style={styles.navigationButtons}>
                <TouchableOpacity
                  onPress={() => onNavigate('prev')}
                  disabled={currentIndex === 0}
                  style={[
                    styles.navButton,
                    currentIndex === 0 && styles.navButtonDisabled,
                  ]}
                >
                  <Image
                    source={AppImages.ic_arrow_left}
                    style={styles.navIcon}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => onNavigate('next')}
                  disabled={currentIndex === totalDetails - 1}
                  style={[
                    styles.navButton,
                    currentIndex === totalDetails - 1 &&
                      styles.navButtonDisabled,
                  ]}
                >
                  <Image
                    source={AppImages.ic_arrow_left}
                    style={[styles.navIcon, styles.rotateIcon]}
                  />
                </TouchableOpacity>
              </View>
            )}
            <TouchableOpacity onPress={onClose}>
              <Image source={AppImages.ic_close} style={styles.closeIcon} />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          style={styles.scrollView}
          bounces={false} // Optional: prevent bounce effect
          showsVerticalScrollIndicator={true} // Show scroll indicator
        >
          {data && data.length > 0 ? (
            data.map((item, index) => {
              const percent = item.percent * 100;
              const barColor = getBarColor(percent);

              return (
                <View key={index} style={styles.typeRow}>
                  <View style={styles.typeContent}>
                    <View style={styles.typeTextContainer}>
                      <Text style={styles.conclusionText}>
                        {getAcneName(item.type)}
                      </Text>
                      <TouchableOpacity
                        onPress={() => handleOpenModal(item.type)}
                      >
                        <Image
                          source={AppImages.ic_info_circle}
                          style={styles.infoIcon}
                        />
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.percentText}>
                      {percent.toFixed(1)}%
                    </Text>
                  </View>
                  <View style={styles.progressBarContainer}>
                    <View
                      style={[
                        styles.progressBar,
                        {
                          width: `${percent}%`,
                          backgroundColor: barColor,
                        },
                      ]}
                    />
                  </View>
                </View>
              );
            })
          ) : (
            <View style={styles.loadingContainer}>
              <LottieView
                source={require('../assets/animations/notfound.json')}
                autoPlay
                loop={false}
                style={[styles.lottie, { width: responsive.widthPixel(400) }]} // Update marginBottom
              />
              <Text style={styles.noDataText}>{t('no_data')}</Text>
            </View>
          )}
        </ScrollView>
      </View>
      <InfoModal
        ref={modalRef}
        visible={isInfoModalVisible}
        onClose={() => setIsInfoModalVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: AppColors.white,
    borderTopLeftRadius: responsive.widthPixel(20),
    borderTopRightRadius: responsive.widthPixel(20),
  },
  content: {
    backgroundColor: AppColors.white,
    maxHeight: '100%',
    // maxHeight: responsive.heightPixel(340),
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: responsive.heightPixel(16),
    borderBottomWidth: 1,
    borderBottomColor: AppColors.stroke,
  },
  headerTitle: {
    ...Typography.bodyLargeSemiBold,
    color: AppColors.strong,
  },
  scrollView: {
    flexGrow: 0, // Prevent scroll view from expanding
    paddingLeft: responsive.widthPixel(16),
    paddingRight: responsive.widthPixel(16),
  },
  typeRow: {
    paddingVertical: responsive.heightPixel(14),
    borderBottomWidth: 0.5,
    borderBottomColor: AppColors.stroke,
  },
  typeContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: responsive.heightPixel(8),
  },
  typeTextContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: responsive.widthPixel(8),
  },
  conclusionText: {
    ...Typography.bodySmallRegular,
    color: AppColors.strong,
  },
  percentText: {
    ...Typography.bodySmallBold,
    color: AppColors.strong,
  },
  infoIcon: {
    width: responsive.widthPixel(16),
    height: responsive.widthPixel(16),
  },
  progressBarContainer: {
    height: responsive.heightPixel(6),
    backgroundColor: AppColors.light,
    borderRadius: responsive.widthPixel(3),
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: responsive.widthPixel(3),
  },
  noDataText: {
    ...Typography.bodyLargeRegular,
    color: AppColors.strong,
    textAlign: 'center',
    marginTop: responsive.heightPixel(16),
  },
  closeIcon: {
    width: responsive.widthPixel(24),
    height: responsive.widthPixel(24),
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: responsive.heightPixel(20),
  },
  lottie: {
    width: responsive.widthPixel(120),
    height: responsive.widthPixel(120),
    marginBottom: responsive.heightPixel(16),
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: responsive.widthPixel(12),
  },
  navigationButtons: {
    flexDirection: 'row',
    gap: responsive.widthPixel(8),
  },
  navButton: {
    padding: responsive.widthPixel(4),
  },
  navButtonDisabled: {
    opacity: 0.5,
  },
  navIcon: {
    width: responsive.widthPixel(20),
    height: responsive.widthPixel(20),
  },
  rotateIcon: {
    transform: [{ rotate: '180deg' }],
  },
});

export default DetailArea;
