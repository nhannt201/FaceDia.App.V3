import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  Alert,
  Platform,
} from 'react-native';
import { responsive } from '../utils/responsive';
import { useTranslation } from 'react-i18next';
import { Typography } from '../constants/typography';
import AppColors from '../constants/colors';
import Header from '../components/Header';
import GuideScreen from '../components/GuildeModal';
import LoadingModal from '../components/LoadingModal';
import { useDispatch } from 'react-redux';
import { AppDispatch } from '../store/store';
import { performDiagnosis } from '../store/slices/diagnosisSlice';
import { SCREENS } from '../navigation/ScreenName';
import Button from '../components/Button';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { diagnosisStorage } from '../utils/diagnosisStorage';
import NetInfo from '@react-native-community/netinfo';
import FaceDetection from '@react-native-ml-kit/face-detection';
import {
  AdEventType,
  InterstitialAd,
  RewardedAdEventType,
  RewardedInterstitialAd,
  TestIds,
} from 'react-native-google-mobile-ads';
import logger from '../utils/logger';
import AppConfig from '../constants/appConfig';
import { imageStorage } from '../utils/imageStorage';
import useScreenTracking from '../hooks/useScreenTracking';
import RNPhotoManipulator from 'react-native-photo-manipulator';
import {
  cropImageToFace,
  CUSTOM_FACE_DETECION_OPTIONS,
  resizeImageForMlKit,
} from '../utils/imageCropping';

// Test ID (dùng ID thực khi deploy)
const adUnitId = __DEV__
  ? TestIds.REWARDED_INTERSTITIAL
  : 'ca-app-pub-9135456019257946/2905205830';

const rewardedInterstitialAd = RewardedInterstitialAd.createForAdRequest(
  adUnitId,
  {
    requestNonPersonalizedAdsOnly: true,
    keywords: AppConfig.adKeywords,
  },
);

// Khởi tạo Interstitial Ad để hiển thị khi đóng reward sớm
const interstitialAdUnitId = __DEV__
  ? TestIds.INTERSTITIAL
  : 'ca-app-pub-9135456019257946/1810948144'; // Thay bằng ad unit id của bạn

const interstitialAd = InterstitialAd.createForAdRequest(interstitialAdUnitId, {
  requestNonPersonalizedAdsOnly: true,
  keywords: AppConfig.adKeywords,
});

type PreviewImageProps = {
  route: {
    params: {
      image: string;
    };
  };
  navigation: any;
};

const PreviewImage = ({ navigation, route }: PreviewImageProps) => {
  const dispatch = useDispatch<AppDispatch>();
  useScreenTracking();
  const { t } = useTranslation();
  const { image } = route.params;
  const insets = useSafeAreaInsets();

  // Tối ưu padding bottom cho footer trên Android 15
  const footerPaddingBottom =
    Platform.OS === 'android'
      ? Math.max(insets.bottom - 8, 16) // Giảm 8px từ safe area bottom, tối thiểu 16px
      : 32;

  const [showGuide, setShowGuide] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState<boolean | null>(null);
  const [messageError, setMessageError] = React.useState('');
  const [isDone, setIsDone] = React.useState(false);
  const abortControllerRef = React.useRef<AbortController | null>(null);
  const [retryAttempt, setRetryAttempt] = useState(0);

  const [resultData, setResultData] = useState<unknown>(null);
  const [interstitialAdLoaded, setInterstitialAdLoaded] = useState(false);

  // Dùng useRef để theo dõi xem người dùng đã nhận thưởng từ Rewarded Ad hay chưa
  const rewardEarnedRef = useRef(false);

  const [processedImageForUpload, setProcessedImageForUpload] = useState<
    string | null
  >(null);
  const [processedCropRect, setProcessedCropRect] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [processedImageDimensions, setProcessedImageDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [detectedFaces, setDetectedFaces] = useState<any[] | null>(null);
  const [uploadProgress, setUploadProgress] = useState(5); // Bắt đầu từ 5%

  // Prepare processedImageForUpload: prefer face crop, otherwise a resized image
  useEffect(() => {
    let mounted = true;
    const process = async () => {
      try {
        // Try face crop first (this uses ML Kit too but on the original image)
        const cropResult = await cropImageToFace(image);
        if (!mounted) return;
        if (cropResult && cropResult.uri && cropResult.uri !== image) {
          setProcessedImageForUpload(cropResult.uri);
          if (cropResult.cropRect) setProcessedCropRect(cropResult.cropRect);
          return;
        }

        // If crop didn't produce a smaller/safer image, resize for ML Kit and upload
        const resized = await resizeImageForMlKit(image, 600);
        if (!mounted) return;
        setProcessedImageForUpload(resized.uri);
        setProcessedCropRect(null);
      } catch (err) {
        logger.error('Error preparing processed image:', err);
        if (mounted) setProcessedImageForUpload(image);
      }
    };

    process();
    return () => {
      mounted = false;
    };
  }, [image]);

  // Cấu hình Rewarded Ad
  useEffect(() => {
    const unsubscribeRewardedLoaded = rewardedInterstitialAd.addAdEventListener(
      RewardedAdEventType.LOADED,
      () => {
        logger.debug('Rewarded Ad loaded');
        rewardEarnedRef.current = false; // Reset lại flag khi tải ad mới
      },
    );

    const unsubscribeRewardedEarned = rewardedInterstitialAd.addAdEventListener(
      RewardedAdEventType.EARNED_REWARD,
      () => {
        logger.debug('User earned reward');
        rewardEarnedRef.current = true;
        // Nếu người dùng nhận thưởng, chuyển ngay sang kết quả
        navigation.navigate(SCREENS.RESULT_DIAGNOSIS, {
          image,
          diagnosisResult: resultData,
        });
      },
    );

    // Sự kiện khi Rewarded Ad bị đóng
    const unsubscribeRewardedClosed = rewardedInterstitialAd.addAdEventListener(
      AdEventType.CLOSED,
      () => {
        logger.debug('Rewarded Ad closed');
        // Nếu chưa nhận thưởng (người dùng đóng sớm)
        if (!rewardEarnedRef.current) {
          try {
            interstitialAd.show();
          } catch {
            navigation.navigate(SCREENS.RESULT_DIAGNOSIS, {
              image,
              diagnosisResult: resultData,
            });
          }
        }
        // Reset trạng thái và tải lại Rewarded Ad cho lần sử dụng sau
        rewardedInterstitialAd.load();
      },
    );

    // Tải Rewarded Ad lần đầu
    rewardedInterstitialAd.load();

    return () => {
      unsubscribeRewardedLoaded();
      unsubscribeRewardedEarned();
      unsubscribeRewardedClosed();
    };
  }, [image, navigation, resultData, interstitialAdLoaded]);

  // Cấu hình Interstitial Ad
  useEffect(() => {
    const unsubscribeInterstitialLoaded = interstitialAd.addAdEventListener(
      AdEventType.LOADED,
      () => {
        logger.debug('Interstitial Ad loaded');
        setInterstitialAdLoaded(true);
      },
    );

    const unsubscribeInterstitialClosed = interstitialAd.addAdEventListener(
      AdEventType.CLOSED,
      () => {
        // Khi Interstitial Ad đóng, chuyển sang kết quả
        navigation.navigate(SCREENS.RESULT_DIAGNOSIS, {
          image,
          diagnosisResult: resultData,
        });
        // Reset trạng thái và tải lại Interstitial Ad cho lần sử dụng sau
        setInterstitialAdLoaded(false);
        interstitialAd.load();
      },
    );

    // Tải Interstitial Ad lần đầu
    interstitialAd.load();

    return () => {
      unsubscribeInterstitialLoaded();
      unsubscribeInterstitialClosed();
    };
  }, [image, navigation, resultData]);

  // Hàm xử lý hiển thị quảng cáo
  const showAds = (resultParam: unknown) => {
    try {
      rewardedInterstitialAd.show();
    } catch (error) {
      logger.error('Lỗi khi hiển thị Rewarded Xen kẽ Ad:', error);
      // Nếu có lỗi hiển thị Rewarded Ad, thử hiển thị Interstitial Ad
      try {
        interstitialAd.show();
      } catch {
        navigation.navigate(SCREENS.RESULT_DIAGNOSIS, {
          image,
          diagnosisResult: resultParam,
        });
      }
    }
  };

  React.useEffect(() => {
    // Use processedImageForUpload for face detection to avoid allocating huge native buffers
    let mounted = true;
    const detectFace = async () => {
      try {
        const targetImage = processedImageForUpload || image;

        const faces = await FaceDetection.detect(
          targetImage,
          CUSTOM_FACE_DETECION_OPTIONS,
        );

        // store detected faces for later (used to crop original high-quality image)
        if (mounted) setDetectedFaces(faces);

        if (!mounted) return;

        if (faces.length > 1) {
          setMessageError(t('multipleFacesDetected'));
        } else if (faces.length === 0) {
          setMessageError(t('noFaceDetected'));
        } else if (faces.length === 1) {
          const widthFace = faces[0].frame.width;
          // Prefer to use Image.getSize on the smaller processed image when possible
          const sizePromise = new Promise<{ width: number; height: number }>(
            resolve => {
              try {
                Image.getSize(
                  targetImage,
                  (w, h) => resolve({ width: w, height: h }),
                  () => resolve({ width: 0, height: 0 }),
                );
              } catch (e) {
                resolve({ width: 0, height: 0 });
              }
            },
          );
          const { width: widthImage, height: heightImage } = await sizePromise;
          if (mounted)
            setProcessedImageDimensions({
              width: widthImage,
              height: heightImage,
            });
          if (widthImage > 0 && widthFace < widthImage * 0.6) {
            setMessageError(t('faceTooSmall'));
          }
        }
      } catch (err) {
        // Detailed logging/metrics for detection failure to aid diagnosis
        try {
          logger.error('Face detection FAILED', {
            image,
            processedImageForUpload,
            error: err,
            timestamp: new Date().toISOString(),
          });
        } catch (loggingErr) {
          logger.error('Failed logging detection error:', loggingErr);
        }

        // If detect fails due to OOM or other native errors, provide a user-friendly message
        setMessageError(t('detectionFailed') || 'Detection failed');
      } finally {
        if (mounted) setIsDone(true);
      }
    };

    // Only run detection after we have prepared a processed image to reduce memory usage
    if (processedImageForUpload !== null) {
      detectFace();
    }

    return () => {
      mounted = false;
    };
  }, [processedImageForUpload, image, t]);

  const handleTryAgain = () => {
    navigation.goBack(); // Quay lại màn chụp ảnh
  };

  const checkInternetAndNavigate = async () => {
    const netInfo = await NetInfo.fetch();
    return netInfo.isConnected;
  };

  const handleDiagnose = async () => {
    const isConnected = await checkInternetAndNavigate();

    if (!isConnected) {
      setMessageError(t('pleaseCheckYourInternetConnection'));
      setIsLoading(true);
      setTimeout(() => {
        setIsLoading(false);
      }, 1000);
      return;
    }
    if (messageError !== '') {
      setIsLoading(true);
      setTimeout(() => {
        setIsLoading(false);
      }, 1000);
      setMessageError(messageError);
      return;
    }

    setMessageError('');
    setIsLoading(true);
    setRetryAttempt(0);
    setUploadProgress(5); // Bắt đầu từ 5% để luôn hiển thị progress
    abortControllerRef.current = new AbortController();

    // Simulate upload progress
    const progressInterval = setInterval(() => {
      setUploadProgress(prev => {
        if (prev >= 95) {
          clearInterval(progressInterval);
          return prev;
        }
        return prev + Math.random() * 8; // Tăng từ từ hơn
      });
    }, 800); // Chậm hơn để realistic hơn

    try {
      // Cleanup trước khi navigate
      const cleanup = () => {
        clearInterval(progressInterval);
        if (abortControllerRef.current) {
          abortControllerRef.current.abort();
        }
        setIsLoading(false);
        setRetryAttempt(0);
        setUploadProgress(5); // Reset về 5%
      };

      // Save image to permanent storage first (keep original full quality)
      const permanentUri = await imageStorage.saveImage(image);

      // Use processed (cropped/resized) image for ML analysis to avoid OOM
      const imageForAnalysis = processedImageForUpload || image;

      let result: any;
      const maxRetry = 5;
      let attempt = 0;

      while (attempt <= maxRetry) {
        try {
          // Attempt to crop the original high-quality image using the face
          // bounding box detected on the processed image. This preserves upload
          // quality while only sending the face region.
          let uploadUri = permanentUri;
          try {
            if (
              detectedFaces &&
              detectedFaces.length === 1 &&
              processedImageDimensions
            ) {
              const face = detectedFaces[0];
              const frame = face.frame; // coordinates relative to processed image

              // If we have a cropRect (processed image is a crop of original), map processed cropRect + frame back to original
              if (processedCropRect) {
                // processed image = cropRect of original, so originalCoord = cropRect.offset + frame
                const cropRect = {
                  x: processedCropRect.x + Math.round(frame.left),
                  y: processedCropRect.y + Math.round(frame.top),
                  width: Math.round(frame.width),
                  height: Math.round(frame.height),
                };

                // Ensure within original bounds by getting original size
                const origSize = await new Promise<{
                  width: number;
                  height: number;
                }>(resolve => {
                  Image.getSize(
                    image,
                    (w, h) => resolve({ width: w, height: h }),
                    () => resolve({ width: 0, height: 0 }),
                  );
                });
                const origW = origSize.width || cropRect.x + cropRect.width;
                const origH = origSize.height || cropRect.y + cropRect.height;

                cropRect.x = Math.max(0, Math.min(cropRect.x, origW - 1));
                cropRect.y = Math.max(0, Math.min(cropRect.y, origH - 1));
                cropRect.width = Math.min(cropRect.width, origW - cropRect.x);
                cropRect.height = Math.min(cropRect.height, origH - cropRect.y);

                const croppedFromOriginal = await RNPhotoManipulator.crop(
                  permanentUri,
                  cropRect,
                  {
                    width: cropRect.width,
                    height: cropRect.height,
                  },
                );
                if (croppedFromOriginal) uploadUri = croppedFromOriginal;
              } else {
                // processed image is a resized version of original; map via scale
                const procW = processedImageDimensions.width;
                const procH = processedImageDimensions.height;

                // Get original image dimensions
                const origSize = await new Promise<{
                  width: number;
                  height: number;
                }>(resolve => {
                  Image.getSize(
                    image,
                    (w, h) => resolve({ width: w, height: h }),
                    () => resolve({ width: 0, height: 0 }),
                  );
                });

                const origW = origSize.width || procW;
                const origH = origSize.height || procH;

                // Compute scale factors
                const scaleX = origW / procW;
                const scaleY = origH / procH;

                const cropRect = {
                  x: Math.max(0, Math.round(frame.left * scaleX)),
                  y: Math.max(0, Math.round(frame.top * scaleY)),
                  width: Math.min(Math.round(frame.width * scaleX), origW),
                  height: Math.min(Math.round(frame.height * scaleY), origH),
                };

                const croppedFromOriginal = await RNPhotoManipulator.crop(
                  permanentUri,
                  cropRect,
                  {
                    width: cropRect.width,
                    height: cropRect.height,
                  },
                );

                if (croppedFromOriginal) {
                  uploadUri = croppedFromOriginal;
                }
              }
            }
          } catch (cropErr) {
            if (__DEV__) {
              logger.warn(
                'Failed to crop original image for upload, using full image',
                cropErr,
              );
            }
            uploadUri = permanentUri;
          }

          // Log which URI will be uploaded (helps detect fallback to full image)
          if (__DEV__) {
            logger.debug('Using cropped image URI for upload:', uploadUri);
          }
          result = await dispatch(
            performDiagnosis({
              imageFile: {
                uri: uploadUri,
                type: 'image/jpeg',
                name: 'image.jpg',
              },
              signal: abortControllerRef.current.signal,
            }),
          ).unwrap();
          // Nếu thành công, thoát vòng lặp
          break;
        } catch (error: any) {
          if (error === 'ERR_CANCELED') {
            clearInterval(progressInterval);
            setIsLoading(false);
            setUploadProgress(5);
            return;
          }
          attempt++;
          setRetryAttempt(attempt);
          if (attempt < maxRetry) {
            // Reset progress về 5% khi retry
            setUploadProgress(5);
            // Chờ 5 giây trước khi thử lại
            await new Promise<void>(resolve => setTimeout(resolve, 5000));
          } else {
            clearInterval(progressInterval);
            Alert.alert(t('error'), error.message || t('diagnosisFailed'), [
              { text: t('ok'), onPress: () => { } },
            ]);
            setIsLoading(false);
            setUploadProgress(5);
            abortControllerRef.current = null;
            return;
          }
        }
      }

      if (result && result.refId) {
        if (result?.imageQuality?.isBright === true) {
          setMessageError(t('imageNotBright'));
          clearInterval(progressInterval);
          setIsLoading(false);
          setUploadProgress(5);
          return;
        }
        if (result?.imageQuality?.isSharp === true) {
          setMessageError(t('imageNotSharp'));
          clearInterval(progressInterval);
          setIsLoading(false);
          setUploadProgress(5);
          return;
        }
        // Lưu kết quả với URI mới
        await diagnosisStorage.save(result.refId, {
          timestamp: new Date().toISOString(),
          imageUri: permanentUri,
          result,
        });

        setResultData(result);

        // Set progress to 100% when done
        setUploadProgress(100);

        cleanup();
        // Thêm timeout nhỏ để đảm bảo animation nodes được cleanup
        setTimeout(() => {
          showAds(result);
        }, 0);
      } else {
        setMessageError(result?.toString() ?? t('diagnosisFailed'));
      }
    } catch (error) {
      clearInterval(progressInterval);
      logger.error('Error in diagnosis process:', error);
      setMessageError(t('diagnosisFailed'));
      setIsLoading(false);
      setUploadProgress(5);
      setRetryAttempt(0);
    }
  };

  // Trước khi chạy chẩn đoán trên Android, yêu cầu người dùng xem quảng cáo
  const handleDiagnoseWithConsent = () => {
    if (Platform.OS === 'android') {
      Alert.alert(
        t('adConsentTitle'),
        t('adConsentMessage'),
        [
          {
            text: t('adConsentDecline'),
            onPress: () => {
              // Try to navigate to Home inside MainTab; if nested, navigate with params
              try {
                navigation.navigate(SCREENS.MAIN_TAB, { screen: SCREENS.HOME });
              } catch (e) {
                // Fallback to goBack if navigate fails
                if (navigation.goBack) navigation.goBack();
              }
            },
            style: 'cancel',
          },
          {
            text: t('adConsentWatch'),
            onPress: () => {
              handleDiagnose();
            },
          },
        ],
        { cancelable: false },
      );
    } else {
      handleDiagnose();
    }
  };

  const handleCancelDiagnosis = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsLoading(false);
      setUploadProgress(5);
    }
  };

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);
  return (
    <SafeAreaView
      style={styles.container}
      edges={['left', 'right', 'top', 'bottom']}
    >
      <View>
        <Header
          onBack={() => navigation.goBack()}
          title={t('createNew')}
          rightIcon={
            <TouchableOpacity
              hitSlop={responsive.widthPixel(10)}
              onPress={() => setShowGuide(true)}
            >
              <Text style={styles.guideText}>{t('guide')}</Text>
            </TouchableOpacity>
          }
        />
        <View style={styles.imageContainer}>
          <Image
            source={{ uri: image }}
            style={styles.previewImage}
            resizeMode="cover"
          />
        </View>
        {isDone ? (
          <Text style={styles.checkYourPhotoText}>
            {messageError !== ''
              ? messageError === 'ERR_BAD_RESPONSE' ||
                messageError === 'ERR_FR_MAX_BODY_LENGTH_EXCEEDED' ||
                messageError === 'AN_UNEXPECTED_ERROR_OCCURRED' ||
                messageError === 'ECONNABORTED'
                ? t(messageError)
                : messageError
              : t('readyToDiagnose')}
          </Text>
        ) : (
          <Text style={styles.checkYourPhotoText}>{t('inProgress')}</Text>
        )}
      </View>
      <View style={[styles.footer, { paddingBottom: footerPaddingBottom }]}>
        <Button
          variant="secondary"
          title={t('tryAgain')}
          onPress={handleTryAgain}
        />
        <Button
          disabled={
            messageError === 'AN_UNEXPECTED_ERROR_OCCURRED'
              ? false
              : messageError !== '' || isDone === false
          }
          variant="primary"
          title={t('diagnose')}
          onPress={handleDiagnoseWithConsent}
          flex
        />
      </View>
      <GuideScreen visible={showGuide} onClose={() => setShowGuide(false)} />
      <LoadingModal
        visible={isLoading ?? false}
        onCancel={handleCancelDiagnosis}
        retryAttempt={retryAttempt}
        maxRetry={5}
        uploadProgress={uploadProgress}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.white,
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingTop: 44,
  },
  backButton: {
    padding: 8,
  },
  icArrowLeft: {
    width: responsive.widthPixel(24),
    height: responsive.heightPixel(24),
  },
  imageContainer: {
    marginBottom: responsive.heightPixel(16),
  },
  previewImage: {
    width: '100%',
    height: responsive.heightPixel(500),
  },
  guideText: {
    ...Typography.bodyLargeMedium,
    textAlign: 'right',
    color: AppColors.primary,
  },
  footer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 16,
    // paddingBottom sẽ được set động dựa trên platform
    gap: 12,
  },
  checkYourPhotoText: {
    ...Typography.bodyLargeRegular,
    color: AppColors.strong,
    textAlign: 'center',
  },
});

export default PreviewImage;
