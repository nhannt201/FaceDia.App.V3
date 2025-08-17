import {
  getFirestore,
  collection,
  doc,
} from '@react-native-firebase/firestore';
import {
  getRemoteConfig,
  getValue,
} from '@react-native-firebase/remote-config';
import { getApp } from '@react-native-firebase/app';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BackHandler,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
  Platform,
} from 'react-native';
import ImageView from 'react-native-image-viewing';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import ViewShot, { captureRef } from 'react-native-view-shot';
import AppImages from '../assets/images';
import { AcneAreasIcon } from '../components/AcneAreasIcon';
import Button from '../components/Button';
import CustomSwitch from '../components/CustomSwitch';
import DeleteConfirmModal from '../components/DeleteConfirmModal';
import Header from '../components/Header';
import InfoModal, { InfoModalRef } from '../components/InfoModal';
import RateModal from '../components/RateModal';
import AppColors from '../constants/colors';
import { Typography } from '../constants/typography';
import { useDeleteConfirm } from '../hooks/useDeleteConfirm';
import { SCREENS } from '../navigation/ScreenName';
import {
  AcneData,
  AcneItemConfig,
  ImageAnalysisResponse,
} from '../types/api.types';
import { diagnosisStorage } from '../utils/diagnosisStorage';
import { responsive } from '../utils/responsive';
import Share from 'react-native-share';

import { MIN_AVG_PERCENT } from '../constants/displayConfig';
import useScreenTracking from '../hooks/useScreenTracking';
import { cropImageToFace } from '../utils/imageCropping';
import { transformCoordinates } from '../utils/coordinateTransform';
import DetailArea from '../components/DetailArea';
import LottieView from 'lottie-react-native';

const ZOOM_LEVEL = 4; // Customize this value to change zoom level (e.g., 2 = 2x zoom, 4 = 4x zoom)

interface ResultDiagnosisProps {
  route: {
    params: {
      image: string;
      diagnosisResult: ImageAnalysisResponse;
    };
  };
  navigation: any;
}

const ResultDiagnosis = ({ route, navigation }: ResultDiagnosisProps) => {
  const { t } = useTranslation();
  useScreenTracking();
  const viewRef = useRef<View>(null);
  const { image, diagnosisResult } = route.params;
  const insets = useSafeAreaInsets();

  // Tối ưu padding bottom cho footer trên Android 15
  const footerPaddingBottom =
    Platform.OS === 'android'
      ? Math.max(insets.bottom - 8, 16) // Giảm 8px từ safe area bottom, tối thiểu 16px
      : responsive.heightPixel(32);

  // Initialize displayImage as the original image
  const [displayImage, setDisplayImage] = useState<string>(image);
  const [zoomed, setZoomed] = useState(false);
  const [zoomStyle, setZoomStyle] = useState({});
  const [isImageLoading, setIsImageLoading] = useState(true);
  const [currentDetailIndex, setCurrentDetailIndex] = useState<number>(-1);

  useEffect(() => {
    const processImageForDisplay = async () => {
      try {
        setIsImageLoading(true);
        // Only attempt to crop if image exists
        if (image) {
          const cropResult = await cropImageToFace(image);
          const croppedImageUri = cropResult?.uri ?? null;
          // Verify the cropped image exists before setting
          if (croppedImageUri) {
            Image.getSize(
              croppedImageUri,
              (width, height) => {
                setOriginalImageDimensions({ width, height });
                setDisplayImage(croppedImageUri);
                setIsImageLoading(false);
              },
              error => {
                console.error('Error loading image:', error);
                setDisplayImage(image); // Fallback to original image
                setIsImageLoading(false);
              },
            );
          } else {
            setDisplayImage(image); // Fallback to original image
            setIsImageLoading(false);
          }
        } else {
          setIsImageLoading(false);
        }
      } catch (error) {
        console.error('Error processing image:', error);
        setDisplayImage(image); // Fallback to original image
        setIsImageLoading(false);
      }
    };

    processImageForDisplay();
  }, [image]);

  const [originalImageDimensions, setOriginalImageDimensions] = React.useState<{
    width: number;
    height: number;
  }>({ width: 0, height: 0 });

  const [sortedAverage, setSortedAverage] = React.useState<AcneData[]>([]);
  const [showDiagnosisArea, setShowDiagnosisArea] = React.useState(true);

  const [firstAcne, setFirstAcne] = React.useState<AcneData | null>(null);
  const [secondAcne, setSecondAcne] = React.useState<AcneData | null>(null);

  const [showRateModal, setShowRateModal] = React.useState(false);

  const [showGuideText, setShowGuideText] = React.useState(true);

  const { visible, show, hide, handleConfirm, message } = useDeleteConfirm();

  const [isImageZoomVisible, setIsImageZoomVisible] = React.useState(false);
  const [acneDataConfig, setAcneDataConfig] = React.useState<
    AcneItemConfig[] | null
  >(null);

  const modalRef = useRef<InfoModalRef>(null);
  const [modalVisible, setModalVisible] = React.useState(false);

  const [details, setDetails] = React.useState<any[]>([]);

  const viewWidth = responsive.widthPixel(375); // Assuming this is the width of the image
  const viewHeight = responsive.widthPixel(375); // Assuming this is the height of the image

  const [detailModalVisible, setDetailModalVisible] = React.useState(false);
  const [selectedAcneData, setSelectedAcneData] = React.useState<any | null>(
    null,
  );

  useEffect(() => {
    getAcneData();
    setDetails(diagnosisResult.details);
  }, [diagnosisResult.details]);

  const getAcneData = async () => {
    const remoteConfig = getRemoteConfig(getApp());
    const acneData = getValue(remoteConfig, 'acne_data').asString();
    const parsedData = JSON.parse(acneData);
    setAcneDataConfig(parsedData);
  };

  const handleDelete = async (id: string) => {
    show({
      onConfirm: async () => {
        await diagnosisStorage.delete(id);
        backToMain();
      },
      message: t('doYouWantDelete'),
    });
  };

  const handleRate = () => {
    setShowRateModal(true);
  };

  const handleRateSubmit = async (isCorrect: boolean) => {
    setShowRateModal(false);
    const refId = diagnosisResult.refId;
    Toast.show({
      type: 'success',
      text1: t('thankYouForRating'),
      position: 'bottom',
    });
    const firestore = getFirestore(getApp());
    const ratingRef = doc(collection(firestore, 'ratings'), refId);
    const currentDoc = await ratingRef.get();

    if (!currentDoc.exists) {
      // Nếu refId chưa tồn tại, thêm mới
      await ratingRef.set({
        correct: isCorrect,
      });
    } else {
      // Nếu refId đã tồn tại, cập nhật
      await ratingRef.update({
        correct: isCorrect,
      });
    }
  };

  const backToMain = useCallback(() => {
    navigation.reset({
      index: 0,
      routes: [{ name: SCREENS.MAIN_TAB }],
    });
  }, [navigation]);

  useEffect(() => {
    let backActionHandled = false;

    const backAction = () => {
      if (backActionHandled) {
        return true;
      }

      // First check and close any open modals
      if (modalVisible) {
        setModalVisible(false);
        backActionHandled = true;
        return true;
      }
      if (showRateModal) {
        setShowRateModal(false);
        backActionHandled = true;
        return true;
      }
      if (detailModalVisible) {
        setDetailModalVisible(false);
        backActionHandled = true;
        return true;
      }
      if (isImageZoomVisible) {
        setIsImageZoomVisible(false);
        backActionHandled = true;
        return true;
      }
      if (visible) {
        hide();
        backActionHandled = true;
        return true;
      }

      // If no modals are open, go back to home
      backToMain();
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );

    return () => {
      backHandler.remove();
    };
  }, [
    navigation,
    modalVisible,
    showRateModal,
    visible,
    detailModalVisible,
    isImageZoomVisible,
    hide,
    backToMain,
  ]);

  const handleShare = async () => {
    try {
      const uri = await captureRef(viewRef, {
        format: 'jpg',
        quality: 1,
      });

      await Share.open({
        url: uri,
        type: 'image/jpeg',
      });
    } catch (err) {
      console.log(err);
    }
  };

  useEffect(() => {
    const findAcne = () => {
      if (!diagnosisResult.average || diagnosisResult.average.length === 0) {
        setFirstAcne(null);
        setSecondAcne(null);
        return;
      }
      const result = [...diagnosisResult.average].sort(
        (a, b) => b.percent - a.percent,
      );
      const sortedAcne = result.filter(
        item => item.percent * 100 > MIN_AVG_PERCENT,
      );
      setSortedAverage(sortedAcne);
      setFirstAcne(sortedAcne[0]);
      setSecondAcne(sortedAcne.length > 1 ? sortedAcne[1] : null);
    };

    findAcne();
  }, [diagnosisResult.average]);

  const checkAcneExist = (acne: string) => {
    if (acneDataConfig && acneDataConfig.length > 0) {
      return acneDataConfig?.find(
        (item: any) => item.acneType.toLowerCase() === acne.toLowerCase(),
      );
    }
    return false;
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

  const getAnceInfo = (acneType: string): AcneItemConfig | undefined => {
    return acneDataConfig?.find(
      (item: any) => item.acneType.toLowerCase() === acneType.toLowerCase(),
    );
  };

  const handleOpenModal = async (acneType: string) => {
    try {
      modalRef.current?.updateModalData(
        getAnceInfo(acneType) ?? {
          acneType: '',
          imageLink: '',
          data: {
            name: '',
            reason: [],
            resolve: [],
          },
        },
      );
      setModalVisible(true);
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const handleZoom = (boxStyle: {
    left: number;
    top: number;
    width: number;
    height: number;
  }) => {
    const containerSize = responsive.widthPixel(375);

    // Calculate the center points of the container and detail box
    const containerCenterX = containerSize / 2;
    const containerCenterY = containerSize / 2;
    const detailCenterX = boxStyle.left + boxStyle.width / 2;
    const detailCenterY = boxStyle.top + boxStyle.height / 2;

    // Calculate initial translation to center the point
    let deltaX = containerCenterX - detailCenterX;
    let deltaY = containerCenterY - detailCenterY;

    // Calculate boundaries for the zoomed image
    const maxTranslateX = (containerSize * (ZOOM_LEVEL - 1)) / 2;
    const maxTranslateY = (containerSize * (ZOOM_LEVEL - 1)) / 2;

    // Constrain translation within boundaries
    deltaX = Math.max(
      -maxTranslateX,
      Math.min(maxTranslateX, deltaX * ZOOM_LEVEL),
    );
    deltaY = Math.max(
      -maxTranslateY,
      Math.min(maxTranslateY, deltaY * ZOOM_LEVEL),
    );

    // Apply constrained transformation
    setZoomStyle({
      transform: [
        { translateX: deltaX },
        { translateY: deltaY },
        { scale: ZOOM_LEVEL },
      ],
      width: containerSize,
      height: containerSize,
    });
    setZoomed(true);
  };

  const handleNavigateDetail = (direction: 'next' | 'prev') => {
    if (direction === 'next') {
      setCurrentDetailIndex(prev =>
        prev < details.length - 1 ? prev + 1 : prev,
      );
    } else {
      setCurrentDetailIndex(prev => (prev > 0 ? prev - 1 : prev));
    }
  };

  useEffect(() => {
    if (currentDetailIndex >= 0 && details[currentDetailIndex]) {
      const detail = details[currentDetailIndex];
      const topLeft = transformCoordinates(
        detail.x1,
        detail.y1,
        originalImageDimensions.width,
        originalImageDimensions.height,
      );
      const bottomRight = transformCoordinates(
        detail.x2,
        detail.y2,
        originalImageDimensions.width,
        originalImageDimensions.height,
      );

      const boxStyle = {
        left: topLeft.x,
        top: topLeft.y,
        width: Math.abs(bottomRight.x - topLeft.x),
        height: Math.abs(bottomRight.y - topLeft.y),
      };

      handleZoom(boxStyle);
      setSelectedAcneData(detail.data);
    }
  }, [currentDetailIndex, details, originalImageDimensions]);

  const handleDetailPress = (index: number) => {
    setCurrentDetailIndex(index);
    setShowGuideText(false);
  };

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'top', 'bottom']}>
      <Header
        onBack={backToMain}
        title={t('resultDiagnosis')}
        widthIcon={responsive.widthPixel(50)}
        rightIcon={
          <TouchableOpacity
            hitSlop={responsive.widthPixel(10)}
            onPress={handleShare}
          >
            <Image
              source={AppImages.ic_share_app}
              resizeMode="contain"
              style={styles.shareButton}
            />
          </TouchableOpacity>
        }
      />
      <ScrollView
        style={styles.container}
        scrollEnabled={!zoomed} // Disable main scroll when zoomed
      >
        <View
          style={[
            styles.imageContainer,
            { overflow: currentDetailIndex >= 0 ? 'hidden' : 'visible' },
          ]}
        >
          <ViewShot ref={viewRef} style={styles.imageContainer}>
            <TouchableWithoutFeedback
              onPress={() => zoomed && setZoomed(false)}
            >
              <View style={{ flex: 1 }}>
                {displayImage ? (
                  <Image
                    source={{ uri: displayImage }}
                    resizeMode="cover"
                    style={[styles.image, zoomed ? zoomStyle : null]}
                    onError={error => {
                      console.error('Image loading error:', error);
                      setIsImageLoading(false);
                    }}
                  />
                ) : null}
                {isImageLoading && (
                  <View style={styles.loadingContainer}>
                    <LottieView
                      source={require('../assets/animations/loading-image.json')}
                      autoPlay
                      loop
                      style={styles.lottie}
                    />
                  </View>
                )}
              </View>
            </TouchableWithoutFeedback>
            {sortedAverage.length > 0 &&
              showDiagnosisArea === true &&
              zoomed !== true &&
              !isImageLoading && // Only show markers when image is loaded
              details.map((detail, index) => {
                const topLeft = transformCoordinates(
                  detail.x1,
                  detail.y1,
                  originalImageDimensions.width,
                  originalImageDimensions.height,
                );
                const bottomRight = transformCoordinates(
                  detail.x2,
                  detail.y2,
                  originalImageDimensions.width,
                  originalImageDimensions.height,
                );

                const boxStyle = {
                  left: topLeft.x,
                  top: topLeft.y,
                  width: Math.abs(bottomRight.x - topLeft.x),
                  height: Math.abs(bottomRight.y - topLeft.y),
                };

                const isShowGuide =
                  showGuideText && index === details.length - 1;
                const baseLength = Math.min(boxStyle.width, boxStyle.height);

                return (
                  <View
                    key={index}
                    style={{
                      position: 'absolute',
                      left: boxStyle.left,
                      top: boxStyle.top,
                      width: boxStyle.width,
                      alignItems: 'center',
                    }}
                  >
                    <TouchableOpacity
                      onPress={() => handleDetailPress(index)}
                      style={{
                        width: boxStyle.width,
                        height: boxStyle.height,
                        justifyContent: 'center',
                        alignItems: 'center',
                      }}
                    >
                      <View
                        style={[
                          styles.dotContainer,
                          {
                            width: baseLength,
                            height: baseLength,
                            borderRadius: baseLength / 2,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.dot,
                            {
                              width: baseLength * 0.4,
                              height: baseLength * 0.4,
                              borderRadius: (baseLength * 0.4) / 2,
                            },
                          ]}
                        />
                      </View>
                    </TouchableOpacity>

                    {isShowGuide && !isImageLoading && (
                      <>
                        <View style={styles.arrow} />
                        <Text style={styles.guideText}>
                          {t('clickToSeeDetail')}
                        </Text>
                      </>
                    )}
                  </View>
                );
              })}
          </ViewShot>
          {!zoomed && sortedAverage.length > 0 && (
            <TouchableOpacity
              onPress={() => setIsImageZoomVisible(true)}
              style={styles.zoomButtonContainer}
            >
              <Image
                source={AppImages.ic_zoom_image}
                resizeMode="contain"
                style={styles.zoomButton}
              />
            </TouchableOpacity>
          )}
        </View>

        {!zoomed ? (
          <View style={styles.contentContainer}>
            {sortedAverage.length > 0 && (
              <View style={styles.switchContainer}>
                <Text style={styles.resultTitle}>
                  {t('showDiagnosisArea')}{' '}
                </Text>
                <CustomSwitch
                  value={showDiagnosisArea}
                  onValueChange={setShowDiagnosisArea}
                  trackColor={{
                    false: AppColors.stroke,
                    true: AppColors.primary,
                  }}
                  thumbColor={AppColors.white}
                />
              </View>
            )}

            <View style={styles.resultContainer}>
              <Text style={styles.resultTitle}>{t('result')}</Text>
              <View style={styles.resultTextContainer}>
                <AcneAreasIcon
                  numberAreas={sortedAverage.length > 0 ? details.length : 0}
                />
                <Text style={styles.affectedText}>
                  {sortedAverage.length > 0 ? details.length : 0}{' '}
                  {t('acneAreas')}
                </Text>
              </View>
            </View>
            {firstAcne ? (
              <Text>
                <Text style={styles.conclusionText}>{t('imageShowMatch')}</Text>
                <Text style={styles.percentText}>100%</Text>
                <Text style={styles.conclusionText}>{t('maybeYouHave')}</Text>
                <Text style={styles.percentText}>
                  {getAcneName(firstAcne?.type) || ''} (
                  {(firstAcne?.percent * 100).toFixed(1)}%)
                </Text>
              </Text>
            ) : (
              <Text style={styles.conclusionText}>{t('noAcne')}</Text>
            )}

            <View style={styles.warningContainer}>
              <Text style={styles.warningText}>{t('warning')}</Text>
            </View>

            {firstAcne && (
              <View style={styles.conclusionContainer}>
                <Text style={styles.resultTitle}>{t('conclusion')}</Text>
                <Text>
                  <Text style={styles.conclusionText}>
                    {t('possibleYouHave')}
                  </Text>
                  <Text style={styles.percentText}>
                    {getAcneName(firstAcne?.type) || ''}
                  </Text>
                  {secondAcne && (
                    <Text style={styles.conclusionText}>{t('and')}</Text>
                  )}
                  {secondAcne && (
                    <Text style={styles.percentText}>
                      {getAcneName(secondAcne?.type) || ''}
                    </Text>
                  )}
                </Text>
              </View>
            )}

            {sortedAverage.length > 0 && (
              <View style={styles.typeContainer}>
                <Text style={styles.typeTitle}>{t('acneInfo')}</Text>
                {sortedAverage.map((item: any, index: any) => {
                  const acneInfo = getAnceInfo(item.type);
                  if (acneInfo?.imageLink) {
                    Image.prefetch(acneInfo.imageLink);
                  }
                  const percent = item.percent * 100;

                  // Điều chỉnh lại logic màu sắc theo thứ tự mức độ giảm dần
                  let barColor = AppColors.yellow; // Màu vàng cho mức thấp (<50%)
                  if (percent > 75) {
                    barColor = AppColors.danger; // Màu đỏ cho mức nghiêm trọng (>75%)
                  } else if (percent > 50) {
                    barColor = AppColors.warning; // Màu cam cho mức trung bình (50-75%)
                  }

                  return (
                    <View key={index} style={styles.typeRow}>
                      <View style={styles.typeContent}>
                        <View style={styles.typeTextContainer}>
                          <Text style={styles.conclusionText}>
                            {getAcneName(item.type) || ''}
                          </Text>
                          {checkAcneExist(item.type) && (
                            <TouchableOpacity
                              onPress={() => {
                                handleOpenModal(item.type);
                              }}
                            >
                              <Image
                                source={AppImages.ic_info_circle}
                                style={styles.infoIcon}
                                resizeMode="contain"
                              />
                            </TouchableOpacity>
                          )}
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
                })}
              </View>
            )}
          </View>
        ) : (
          <View style={styles.zoomedContentContainer}>
            <DetailArea
              acneData={selectedAcneData}
              onClose={() => {
                setZoomed(false);
                setCurrentDetailIndex(-1);
              }}
              currentIndex={currentDetailIndex}
              totalDetails={details.length}
              onNavigate={handleNavigateDetail}
            />
          </View>
        )}
      </ScrollView>
      {!zoomed && (
        <View style={[styles.footer, { paddingBottom: footerPaddingBottom }]}>
          <Button
            variant="secondary" // Changed to secondary
            title={t('delete')}
            onPress={() => handleDelete(diagnosisResult.refId)}
          />
          <Button
            variant="primary"
            title={t('rate')}
            onPress={handleRate}
            flex
          />
        </View>
      )}
      <InfoModal
        ref={modalRef}
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
      />
      <RateModal
        visible={showRateModal}
        onClose={() => setShowRateModal(false)}
        onSubmit={handleRateSubmit}
      />
      <DeleteConfirmModal
        visible={visible}
        onClose={hide}
        onConfirm={handleConfirm}
        message={message}
      />
      <ImageView
        images={[
          {
            uri: image,
          },
        ]}
        imageIndex={0}
        visible={isImageZoomVisible}
        onRequestClose={() => setIsImageZoomVisible(false)}
      />
      <Toast position="bottom" bottomOffset={20} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  imageContainer: {
    width: responsive.widthPixel(375),
    height: responsive.widthPixel(375),
    position: 'relative',
  },
  image: {
    width: responsive.widthPixel(375),
    height: responsive.widthPixel(375),
  },
  switchContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: responsive.heightPixel(16),
  },
  resultContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flex: 1,
  },
  resultTextContainer: {
    flex: 1,

    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  resultTitle: {
    flex: 1,
    ...Typography.bodyLargeSemiBold,
    marginBottom: responsive.heightPixel(8),
  },

  affectedText: {
    ...Typography.bodySmallRegular,

    textAlign: 'right',
    color: AppColors.strong,
    marginLeft: responsive.widthPixel(4),
  },
  conclusionContainer: {},
  conclusionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  conclusionText: {
    ...Typography.bodySmallRegular,
    color: AppColors.strong,
  },
  percentText: {
    ...Typography.bodySmallBold,
    color: AppColors.strong,
  },
  typeContainer: {
    marginTop: responsive.heightPixel(24),
  },
  typeTitle: {
    ...Typography.bodyLargeSemiBold,
    marginBottom: 8,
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
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  deleteButton: {
    flex: 1,
    marginRight: 8,
  },
  evaluateButton: {
    flex: 1,
    marginLeft: 8,
    backgroundColor: '#2E7D32',
  },
  footer: {
    padding: responsive.heightPixel(12),
    // paddingBottom sẽ được set động dựa trên platform
    flexDirection: 'row',
    gap: 12,
  },
  shareButton: {
    width: responsive.widthPixel(24),
    height: responsive.heightPixel(24),
  },
  contentContainer: {
    paddingHorizontal: responsive.widthPixel(16),
    paddingVertical: responsive.heightPixel(16),
  },
  warningContainer: {
    paddingHorizontal: responsive.widthPixel(9),
    paddingVertical: responsive.heightPixel(12),
    borderRadius: 8,
    marginTop: responsive.heightPixel(12),
    marginBottom: responsive.heightPixel(24),
    alignItems: 'center',
    backgroundColor: '#F6F6F6',
    borderColor: AppColors.stroke,
    borderWidth: 1,
  },
  warningIcon: {
    width: responsive.widthPixel(24),
    height: responsive.widthPixel(24),
    marginRight: responsive.widthPixel(8),
  },
  warningText: {
    ...Typography.bodySmallRegular,
    flex: 1,
    color: AppColors.subText,
  },
  infoIcon: {
    width: responsive.widthPixel(16),
    height: responsive.widthPixel(16),
  },
  typeTextContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: responsive.widthPixel(8),
  },
  closeButton: {
    width: responsive.widthPixel(24),
    height: responsive.widthPixel(24),
    tintColor: AppColors.white,
    position: 'absolute',
    right: responsive.widthPixel(16),
    top: responsive.heightPixel(16),
    zIndex: 1000,
  },
  zoomButtonContainer: {
    position: 'absolute',
    right: responsive.widthPixel(16),
    bottom: responsive.heightPixel(16),
  },
  zoomButton: {
    width: responsive.widthPixel(40),
    height: responsive.widthPixel(40),
  },
  areaContainer: {
    position: 'absolute',
    borderStyle: 'solid',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dot: {
    width: responsive.widthPixel(12),
    height: responsive.widthPixel(12),
    backgroundColor: AppColors.white,
  },
  dotContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  guideText: {
    ...Typography.bodySmallRegular,
    color: AppColors.white,
    fontSize: 10,
    width: 80,
    backgroundColor: 'rgba(0, 0, 0, 0.7)', // Đậm hơn để dễ đọc
    paddingVertical: 4, // Thêm padding trên/dưới cho thoáng
    paddingHorizontal: 8,
    borderRadius: 8,
    textAlign: 'center', // Căn giữa
  },
  arrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderBottomWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: 'rgba(0, 0, 0, 0.7)',
    marginBottom: -1,
  },
  loadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: AppColors.white,
  },
  lottie: {
    width: responsive.widthPixel(300),
    height: responsive.widthPixel(300),
  },
  zoomedContentContainer: {
    flex: 1,
    height: responsive.heightPixel(340),
  },
});

export default ResultDiagnosis;
