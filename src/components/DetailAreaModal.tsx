import React, { useEffect } from 'react';
import {
  BackHandler,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AppImages from '../assets/images';
import AppColors from '../constants/colors';
import { Typography } from '../constants/typography';
import { AcneData, AcneItemConfig } from '../types/api.types';
import { responsive } from '../utils/responsive';
import { useTranslation } from 'react-i18next';
import {
  getRemoteConfig,
  getValue,
} from '@react-native-firebase/remote-config';
import { getApp } from '@react-native-firebase/app';
import InfoModal, { InfoModalRef } from './InfoModal';
import { MIN_DETAIL_PERCENT } from '../constants/displayConfig';
import ImageView from 'react-native-image-viewing'; // new import

interface DetailAreaModalProps {
  visible: boolean;
  onClose: () => void;
  acneData: AcneData[] | null;
  croppedImage: string | null;
}

const DetailAreaModal: React.FC<DetailAreaModalProps> = ({
  visible,
  onClose,
  acneData,
  croppedImage,
}) => {
  const { t } = useTranslation();
  const [acneDataConfig, setAcneDataConfig] = React.useState<
    AcneItemConfig[] | null
  >(null);
  const [isInfoModalVisible, setIsInfoModalVisible] = React.useState(false);
  const modalRef = React.useRef<InfoModalRef>(null);
  const [zoomVisible, setZoomVisible] = React.useState(false); // new state

  useEffect(() => {
    getAcneData();
  }, []);

  React.useEffect(() => {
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

  const getBarColor = (percent: number) => {
    if (percent > 75) return AppColors.danger;
    if (percent > 50) return AppColors.warning;
    return AppColors.yellow;
  };

  const checkAcneExist = (acne: string) => {
    if (acneDataConfig && acneDataConfig.length > 0) {
      return acneDataConfig?.find(
        (item: any) => item.acneType.toLowerCase() === acne.toLowerCase(),
      );
    }
    return false;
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
      console.error('Error:', error);
    }
  };

  const data = acneData
    ?.filter(item => item.percent * 100 > MIN_DETAIL_PERCENT)
    .sort((a, b) => b.percent - a.percent);

  return (
    <>
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={onClose}
      >
        <TouchableOpacity
          style={styles.container}
          activeOpacity={1}
          onPress={onClose}
        >
          <TouchableOpacity
            style={styles.content}
            activeOpacity={1}
            onPress={e => e.stopPropagation()}
          >
            <View style={styles.handleBar} />
            <View style={styles.header}>
              <Text style={styles.headerTitle}>{t('acnes_info')}</Text>
              <TouchableOpacity onPress={onClose}>
                <Image source={AppImages.ic_close} style={styles.closeIcon} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.scrollView}
              showsVerticalScrollIndicator={false}
              removeClippedSubviews={true}
              scrollEventThrottle={16}
            >
              {croppedImage && (
                <TouchableOpacity onPress={() => setZoomVisible(true)}>
                  <Image
                    source={{ uri: croppedImage }}
                    style={styles.croppedImage}
                  />
                </TouchableOpacity>
              )}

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
                <Text style={styles.noDataText}>{t('no_data')}</Text>
              )}
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
      {/* New Image zoom viewer */}
      <ImageView
        images={[{ uri: croppedImage || '' }]}
        imageIndex={0}
        visible={zoomVisible}
        onRequestClose={() => setZoomVisible(false)}
      />
      <InfoModal
        ref={modalRef}
        visible={isInfoModalVisible}
        onClose={() => setIsInfoModalVisible(false)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  content: {
    backgroundColor: AppColors.white,
    borderTopLeftRadius: responsive.widthPixel(20),
    borderTopRightRadius: responsive.widthPixel(20),
    maxHeight: '80%',
  },
  handleBar: {
    width: responsive.widthPixel(32),
    height: responsive.heightPixel(4),
    backgroundColor: AppColors.stroke,
    borderRadius: responsive.widthPixel(2),
    alignSelf: 'center',
    marginTop: responsive.heightPixel(8),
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
  closeIcon: {
    width: responsive.widthPixel(24),
    height: responsive.widthPixel(24),
  },
  scrollView: {
    padding: responsive.widthPixel(16),
    paddingBottom: responsive.heightPixel(32), // Add bottom padding for better scroll experience
  },
  croppedImage: {
    width: responsive.widthPixel(120),
    height: responsive.widthPixel(120),
    borderRadius: responsive.widthPixel(12),
    alignSelf: 'center',
    marginBottom: responsive.heightPixel(24),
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
});

export default DetailAreaModal;
