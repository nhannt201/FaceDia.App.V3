import React from 'react';
import { useTranslation } from 'react-i18next';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  BackHandler,
  Platform,
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import RNFS from 'react-native-fs';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { Camera, useCameraDevices } from 'react-native-vision-camera';
import logger from '../utils/logger';
import AppImages from '../assets/images';
import GuideScreen from '../components/GuildeModal';
import Header from '../components/Header';
import AppColors from '../constants/colors';
import { Typography } from '../constants/typography';
import { SCREENS } from '../navigation/ScreenName';
import { responsive } from '../utils/responsive';
import useScreenTracking from '../hooks/useScreenTracking';
import MaskOvalFace from '../components/MaskOvalFace';

const CreateDiagnosisScreen = ({ navigation }: { navigation: any }) => {
  const { t } = useTranslation();
  const camera = React.useRef<Camera>(null);
  const devices = useCameraDevices();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();

  // Tối ưu padding bottom cho Android 15
  const footerPaddingBottom =
    Platform.OS === 'android'
      ? Math.max(insets.bottom - 5, 15) // Giảm 5px từ safe area bottom, tối thiểu 15px
      : 20;

  const [cameraPosition, setCameraPosition] = React.useState<'front' | 'back'>(
    'front',
  );
  const [hasFrontCamera, setHasFrontCamera] = React.useState(false);

  const device = React.useMemo(() => {
    const frontDevice = devices.find(d => d.position === 'front');
    const backDevice = devices.find(d => d.position === 'back');

    if (!frontDevice && backDevice && cameraPosition === 'front') {
      setCameraPosition('back');
    }

    setHasFrontCamera(!!frontDevice);

    return devices.find(d => d.position === cameraPosition);
  }, [devices, cameraPosition]);

  const [hasPermission, setHasPermission] = React.useState<boolean | null>(
    null,
  );
  const [showGuide, setShowGuide] = React.useState(false);
  const [isCameraActive, setIsCameraActive] = React.useState(true);

  // Thêm ref để đảm bảo callback chỉ được xử lý một lần
  const imageProcessedRef = React.useRef(false);
  // Thêm ref để track mounted state - prevent crash khi callback được gọi sau unmount
  const isMountedRef = React.useRef(true);

  useScreenTracking();

  // Reset imageProcessedRef khi màn hình được focus lại
  useFocusEffect(
    React.useCallback(() => {
      imageProcessedRef.current = false;
      setIsCameraActive(true); // Active camera khi focus lại
      isMountedRef.current = true; // Mark as mounted
      return () => {
        isMountedRef.current = false; // Mark as unmounted when screen loses focus
      };
    }, []),
  );

  // Cleanup on unmount
  React.useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      imageProcessedRef.current = false;
      logger.debug('[CreateDiagnosis] Component unmounted, cleanup complete');
    };
  }, []);

  React.useEffect(() => {
    checkPermission();
    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (navigation.canGoBack()) {
          navigation.goBack();
        } else {
          navigation.navigate(SCREENS.MAIN_TAB);
        }
        return true;
      },
    );

    return () => backHandler.remove();
  }, [navigation]);

  const checkPermission = async () => {
    setTimeout(async () => {
      const newCameraPermission = await Camera.requestCameraPermission();
      if (newCameraPermission === 'denied') {
        setHasPermission(false);
      } else {
        setHasPermission(true);
      }
    }, 1000);
  };

  const requestPermission = () => {
    checkPermission();
  };

  const validateToContinue = async (imageUri: string) => {
    // Check if component is still mounted before navigation
    if (!isMountedRef.current) {
      logger.debug(
        '[CreateDiagnosis] Component unmounted, skipping navigation',
      );
      return;
    }

    try {
      setIsCameraActive(false); // Deactive camera trước khi navigate

      // Use setTimeout to defer navigation to next tick, preventing potential native crash
      setTimeout(() => {
        if (isMountedRef.current && navigation) {
          navigation.navigate(SCREENS.PREVIEW_IMAGE, {
            image: imageUri,
          });
        }
      }, 100); // Small delay to ensure native callback completes
    } catch (error) {
      logger.error('[CreateDiagnosis] Navigation error:', error);
      imageProcessedRef.current = false;
      setIsCameraActive(true);
    }
  };

  const takePicture = async () => {
    if (camera.current) {
      try {
        const photo = await camera.current.takePhoto();
        await validateToContinue(`file://${photo.path}`);
      } catch (e) {
        logger.error('Failed to take photo:', e);
      }
    }
  };

  const selectImageFromGallery = async () => {
    // Nếu đã xử lý ảnh rồi, không làm gì thêm
    if (imageProcessedRef.current) {
      logger.debug('[ImagePicker] Already processing, skipping...');
    }

    // Check if component is still mounted
    if (!isMountedRef.current) {
      logger.debug('[ImagePicker] Component unmounted, skipping...');
      return;
    }

    try {
      // Mark as processing before launching picker
      imageProcessedRef.current = true;

      // Explicitly disable base64 to avoid huge JS memory allocations on selection
      const result = await launchImageLibrary({
        mediaType: 'photo',
        quality: 1,
        selectionLimit: 1,
        includeBase64: false,
        // Add presentationStyle to prevent potential crash on some Android devices
        presentationStyle: 'fullScreen',
      });

      // Check if component is still mounted after async operation
      if (!isMountedRef.current) {
        logger.debug(
          '[ImagePicker] Component unmounted during picker, aborting...',
        );
        imageProcessedRef.current = false;
        return;
      }

      // Reset flag if user cancelled or no result
      if (result.didCancel) {
        logger.debug('[ImagePicker] User cancelled');
        imageProcessedRef.current = false;
        return;
      }

      if (result.errorCode) {
        logger.error(
          '[ImagePicker] Error:',
          result.errorCode,
          result.errorMessage,
        );
        imageProcessedRef.current = false;
        return;
      }

      if (!result.assets || result.assets.length === 0) {
        logger.debug('[ImagePicker] No assets returned');
        imageProcessedRef.current = false;
        return;
      }

      const asset = result.assets[0];
      if (!asset || !asset.uri) {
        logger.debug('[ImagePicker] Invalid asset');
        imageProcessedRef.current = false;
        return;
      }

      // Get the image URI
      let imageUri = asset.uri;

      // Fallback: If the picker returned base64 (rare since includeBase64=false)
      if (!imageUri && (asset as any).base64) {
        const filename = `${Date.now()}.jpg`;
        const tempPath = `${RNFS.TemporaryDirectoryPath}/${filename}`;
        await RNFS.writeFile(tempPath, (asset as any).base64, 'base64');
        imageUri = `file://${tempPath}`;
      }

      // Final mounted check before navigation
      if (!isMountedRef.current) {
        logger.debug(
          '[ImagePicker] Component unmounted before navigation, aborting...',
        );
        imageProcessedRef.current = false;
        return;
      }

      if (imageUri) {
        logger.debug('[ImagePicker] Processing image:', imageUri);
        // Keep flag set, will be reset on screen focus
        await validateToContinue(imageUri);
      } else {
        logger.error('[ImagePicker] No valid URI');
        imageProcessedRef.current = false;
      }
    } catch (error) {
      logger.error('[ImagePicker] Exception:', error);
      // Only reset if still mounted
      if (isMountedRef.current) {
        imageProcessedRef.current = false;
      }
    }
  };

  const flipCamera = () => {
    setCameraPosition(prevPosition =>
      prevPosition === 'front' ? 'back' : 'front',
    );
  };
  const handleGoBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate(SCREENS.MAIN_TAB);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'top']}>
      <Header
        onBack={handleGoBack}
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
      <View style={styles.cameraContainer}>
        {hasPermission == null ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={AppColors.primary} />
          </View>
        ) : hasPermission === false ? (
          <View style={styles.permissionContainer}>
            <Text style={styles.permissionText}>
              {t('cameraPermissionDenied')}
            </Text>
            <TouchableOpacity
              style={styles.permissionButton}
              onPress={requestPermission}
            >
              <Text style={styles.permissionButtonText}>
                {t('requestPermission')}
              </Text>
            </TouchableOpacity>
          </View>
        ) : device ? (
          <>
            <Camera
              ref={camera}
              style={StyleSheet.absoluteFill}
              device={device}
              isActive={isCameraActive && isFocused}
              photo={true}
            />
            <MaskOvalFace />
          </>
        ) : null}
      </View>
      <Text style={styles.adjustYourFaceIntoTheFrame}>
        {t('adjustYourFaceIntoTheFrame')}
      </Text>
      <View style={[styles.footer, { paddingBottom: footerPaddingBottom }]}>
        <TouchableOpacity
          onPress={selectImageFromGallery}
          style={styles.galleryButton}
        >
          <Image source={AppImages.gallery} style={styles.gallery} />
        </TouchableOpacity>
        <TouchableOpacity onPress={takePicture}>
          <Image
            source={AppImages.take_a_photo}
            style={styles.captureButtonInner}
          />
        </TouchableOpacity>
        {hasFrontCamera && (
          <TouchableOpacity style={styles.switchButton} onPress={flipCamera}>
            <Image source={AppImages.flip_camera} style={styles.flipCamera} />
          </TouchableOpacity>
        )}
        {!hasFrontCamera && <View style={styles.switchButton} />}
      </View>
      <GuideScreen visible={showGuide} onClose={() => setShowGuide(false)} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  adjustYourFaceIntoTheFrame: {
    paddingHorizontal: responsive.widthPixel(40),
    color: AppColors.strong,
    textAlign: 'center',
    ...Typography.bodyLargeRegular,
  },
  gallery: {
    width: responsive.widthPixel(48),
    height: responsive.heightPixel(48),
  },
  flipCamera: {
    width: responsive.widthPixel(48),
    height: responsive.heightPixel(48),
  },
  container: {
    flex: 1,
    backgroundColor: 'white',
  },
  cameraContainer: {
    flex: 1,
    overflow: 'hidden',
    marginBottom: responsive.heightPixel(16),
  },
  camera: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  ovalMask: {
    position: 'absolute',
    top: '15%',
    left: '10%',
    right: '10%',
    height: '70%',
    borderWidth: 3,
    borderColor: 'white',
    borderRadius: 300,
    backgroundColor: 'transparent',
  },
  icArrowLeft: {
    width: responsive.widthPixel(24),
    height: responsive.heightPixel(24),
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    // paddingBottom sẽ được set động dựa trên platform
  },
  captureButtonInner: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'green',
  },
  galleryButton: {
    padding: 10,
  },
  switchButton: {
    padding: 10,
  },
  preview: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  permissionText: {
    ...Typography.bodyLargeMedium,
    color: AppColors.strong,
    textAlign: 'center',
    marginBottom: 16,
  },
  permissionButton: {
    backgroundColor: AppColors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  permissionButtonText: {
    ...Typography.bodyLargeMedium,
    color: 'white',
  },
  guideText: {
    ...Typography.bodyLargeMedium,
    textAlign: 'right',
    color: AppColors.primary,
  },
});

export default CreateDiagnosisScreen;
