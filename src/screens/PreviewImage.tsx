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
import AppConfig from '../constants/appConfig';
import { imageStorage } from '../utils/imageStorage';
import useScreenTracking from '../hooks/useScreenTracking';
import RNPhotoManipulator from 'react-native-photo-manipulator';
import {
  cropImageToFace,
  CUSTOM_FACE_DETECION_OPTIONS,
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

  const [resultData, setResultData] = useState<any>(null);
  const [interstitialAdLoaded, setInterstitialAdLoaded] = useState(false);

  // Dùng useRef để theo dõi xem người dùng đã nhận thưởng từ Rewarded Ad hay chưa
  const rewardEarnedRef = useRef(false);

  const [processedImageForUpload, setProcessedImageForUpload] = useState<
    string | null
  >(null);
  const [uploadProgress, setUploadProgress] = useState(5); // Bắt đầu từ 5%

  // Modify useEffect to use the new face-based cropping
  useEffect(() => {
    const processImageForUpload = async () => {
      const croppedImage = await cropImageToFace(image);
      setProcessedImageForUpload(croppedImage);
    };

    processImageForUpload();
  }, [image]);

  // Add silent image processing when component mounts
  useEffect(() => {
    const processImageForUpload = async () => {
      try {
        const getSize = () =>
          new Promise(resolve => {
            Image.getSize(image, (width, height) => {
              resolve({ width, height });
            });
          });

        const dimensions: any = await getSize();
        const size = Math.min(dimensions.width, dimensions.height);
        const x = (dimensions.width - size) / 2;
        const y = (dimensions.height - size) / 2;

        const result = await RNPhotoManipulator.crop(
          image,
          {
            x,
            y,
            width: size,
            height: size,
          },
          { width: size, height: size },
        );

        setProcessedImageForUpload(result);
      } catch (error) {
        console.error('Error processing image:', error);
        setProcessedImageForUpload(image); // Fallback to original if processing fails
      }
    };

    processImageForUpload();
  }, [image]);

  // Cấu hình Rewarded Ad
  useEffect(() => {
    const unsubscribeRewardedLoaded = rewardedInterstitialAd.addAdEventListener(
      RewardedAdEventType.LOADED,
      () => {
        console.log('Rewarded Ad loaded');
        rewardEarnedRef.current = false; // Reset lại flag khi tải ad mới
      },
    );

    const unsubscribeRewardedEarned = rewardedInterstitialAd.addAdEventListener(
      RewardedAdEventType.EARNED_REWARD,
      () => {
        console.log('User earned reward');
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
        console.log('Rewarded Ad closed');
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
        console.log('Interstitial Ad loaded');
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
  const showAds = (resultParam: any) => {
    try {
      rewardedInterstitialAd.show();
    } catch (error) {
      console.log('Lỗi khi hiển thị Rewarded Xen kẽ Ad:', error);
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
    const detectFace = async () => {
      const faces = await FaceDetection.detect(
        image,
        CUSTOM_FACE_DETECION_OPTIONS,
      );
      if (faces.length > 1) {
        setMessageError(t('multipleFacesDetected'));
      }
      if (faces.length === 0) {
        setMessageError(t('noFaceDetected'));
      }
      if (faces.length === 1) {
        const widthFace = faces[0].frame.width;
        const widthImage = (await Image.getSize(image)).width;
        if (widthFace < widthImage * 0.6) {
          setMessageError(t('faceTooSmall'));
        }
      }
      setIsDone(true);
    };
    detectFace();
  }, [image, t]);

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

      // Save image to permanent storage first
      const permanentUri = await imageStorage.saveImage(image);

      // Use processed (square) image for analysis
      const imageForAnalysis = processedImageForUpload || image;

      let result: any;
      const maxRetry = 5;
      let attempt = 0;

      while (attempt <= maxRetry) {
        try {
          result = await dispatch(
            performDiagnosis({
              imageFile: {
                uri: imageForAnalysis,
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
            await new Promise(resolve => setTimeout(resolve, 5000));
          } else {
            clearInterval(progressInterval);
            Alert.alert(t('error'), error.message || t('diagnosisFailed'), [
              { text: t('ok'), onPress: () => {} },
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
      console.error('Error in diagnosis process:', error);
      setMessageError(t('diagnosisFailed'));
      setIsLoading(false);
      setUploadProgress(5);
      setRetryAttempt(0);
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
    <SafeAreaView style={styles.container} edges={['left', 'right', 'top']}>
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
          onPress={handleDiagnose}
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
