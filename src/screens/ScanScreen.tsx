import React, {useState, useMemo, useCallback, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  PermissionsAndroid,
  Platform,
  Image,
  ActivityIndicator,
  PanResponder,
  Dimensions,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {StackNavigationProp} from '@react-navigation/stack';
import {useTranslation} from 'react-i18next';
import {useDispatch, useSelector} from 'react-redux';
import {launchCamera, launchImageLibrary} from 'react-native-image-picker';
import {
  ArrowLeft,
  Camera,
  Lightbulb,
  Focus,
  Ban,
  Crop,
  Maximize,
} from 'lucide-react-native';
import {useThemeColors} from '@/theme/ThemeProvider';
import {ColorPalette} from '@/theme/colors';
import {Typography} from '@/theme/typography';
import {Spacing, BorderRadius, Shadow} from '@/theme/spacing';
import {AppButton} from '@/components';
import {ScreenName} from '@/navigation/ScreenName';
import {AppDispatch, RootState} from '@/store/store';
import {startScan, scanSuccess, scanFailed} from '@/store/slices/scanSlice';
import {runInference, generateScanId} from '@/services/mlService';
import {scanStorage} from '@/services/storage';
import {ScanResult} from '@/types';
import ImageEditor from '@react-native-community/image-editor';

interface CropRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

const MIN_CROP_SIZE = 80;

const ScanScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<StackNavigationProp<any>>();
  const {t} = useTranslation();
  const dispatch = useDispatch<AppDispatch>();
  const sensitivity = useSelector(
    (state: RootState) => state.settings.sensitivity,
  );
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [cropEnabled, setCropEnabled] = useState(false);
  const [cropRegion, setCropRegion] = useState<CropRegion | null>(null);
  const [previewSize, setPreviewSize] = useState({width: 0, height: 0});
  const [imageNaturalSize, setImageNaturalSize] = useState({
    width: 0,
    height: 0,
  });
  // Actual rendered image rect inside the contain-mode container
  const renderedImage = useMemo(() => {
    if (
      previewSize.width === 0 ||
      previewSize.height === 0 ||
      imageNaturalSize.width === 0 ||
      imageNaturalSize.height === 0
    ) {
      return {x: 0, y: 0, width: 0, height: 0};
    }
    const scaleX = previewSize.width / imageNaturalSize.width;
    const scaleY = previewSize.height / imageNaturalSize.height;
    const scale = Math.min(scaleX, scaleY);
    const rw = imageNaturalSize.width * scale;
    const rh = imageNaturalSize.height * scale;
    return {
      x: (previewSize.width - rw) / 2,
      y: (previewSize.height - rh) / 2,
      width: rw,
      height: rh,
    };
  }, [previewSize, imageNaturalSize]);
  const dragStart = useRef({x: 0, y: 0});
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const cropPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => cropEnabled,
        onMoveShouldSetPanResponder: () => cropEnabled,
        onPanResponderGrant: evt => {
          const touchX = evt.nativeEvent.locationX;
          const touchY = evt.nativeEvent.locationY;
          // Clamp to rendered image bounds
          const cx = Math.max(
            renderedImage.x,
            Math.min(touchX, renderedImage.x + renderedImage.width),
          );
          const cy = Math.max(
            renderedImage.y,
            Math.min(touchY, renderedImage.y + renderedImage.height),
          );
          dragStart.current = {x: cx, y: cy};
          setCropRegion({x: cx, y: cy, width: 0, height: 0});
        },
        onPanResponderMove: evt => {
          const curX = evt.nativeEvent.locationX;
          const curY = evt.nativeEvent.locationY;
          // Clamp to rendered image area
          const clampedX = Math.max(
            renderedImage.x,
            Math.min(curX, renderedImage.x + renderedImage.width),
          );
          const clampedY = Math.max(
            renderedImage.y,
            Math.min(curY, renderedImage.y + renderedImage.height),
          );
          const x = Math.min(dragStart.current.x, clampedX);
          const y = Math.min(dragStart.current.y, clampedY);
          const w = Math.abs(clampedX - dragStart.current.x);
          const h = Math.abs(clampedY - dragStart.current.y);
          setCropRegion({x, y, width: w, height: h});
        },
        onPanResponderRelease: () => {
          setCropRegion(prev => {
            if (
              prev &&
              (prev.width < MIN_CROP_SIZE || prev.height < MIN_CROP_SIZE)
            ) {
              return null;
            }
            return prev;
          });
        },
      }),
    [cropEnabled, previewSize, renderedImage],
  );

  const handlePreviewLayout = useCallback((e: any) => {
    const {width, height} = e.nativeEvent.layout;
    setPreviewSize({width, height});
  }, []);

  const handleImageSelected = useCallback((uri: string) => {
    setSelectedImage(uri);
    setCropEnabled(false);
    setCropRegion(null);
    Image.getSize(uri, (w, h) => {
      setImageNaturalSize({width: w, height: h});
    });
  }, []);

  const requestCameraPermission = async (): Promise<boolean> => {
    if (Platform.OS !== 'android') return true;
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.CAMERA,
    );
    return result === PermissionsAndroid.RESULTS.GRANTED;
  };

  const handleTakePhoto = async () => {
    const hasPermission = await requestCameraPermission();
    if (!hasPermission) {
      Alert.alert(t('common.warning'), t('scan.cameraPermissionDenied'));
      return;
    }

    launchCamera(
      {
        mediaType: 'photo',
        quality: 0.8,
        maxWidth: 1024,
        maxHeight: 1024,
        cameraType: 'front',
      },
      response => {
        if (response.assets && response.assets[0]?.uri) {
          handleImageSelected(response.assets[0].uri);
        }
      },
    );
  };

  const handleChooseFromGallery = () => {
    launchImageLibrary(
      {
        mediaType: 'photo',
        quality: 0.8,
        maxWidth: 1024,
        maxHeight: 1024,
      },
      response => {
        if (response.assets && response.assets[0]?.uri) {
          handleImageSelected(response.assets[0].uri);
        }
      },
    );
  };

  const handleAnalyze = async () => {
    if (!selectedImage) return;

    setIsAnalyzing(true);
    dispatch(startScan());

    try {
      let imageToScan = selectedImage;

      // Crop image if crop region is set
      if (cropEnabled && cropRegion && renderedImage.width > 0) {
        // Convert crop region from screen coords to natural image coords
        const pixelPerPt = imageNaturalSize.width / renderedImage.width;
        const cropData = {
          offset: {
            x: Math.round((cropRegion.x - renderedImage.x) * pixelPerPt),
            y: Math.round((cropRegion.y - renderedImage.y) * pixelPerPt),
          },
          size: {
            width: Math.round(cropRegion.width * pixelPerPt),
            height: Math.round(cropRegion.height * pixelPerPt),
          },
        };
        const cropResult = await ImageEditor.cropImage(selectedImage, cropData);
        imageToScan = cropResult.uri;
      }

      const {average, details} = await runInference(imageToScan, sensitivity);
      const scanId = generateScanId();

      const result: ScanResult = {
        id: scanId,
        timestamp: Date.now(),
        imageUri: imageToScan,
        thumbnailUri: selectedImage,
        average,
        details,
      };

      await scanStorage.saveResult(result);
      dispatch(scanSuccess(result));
      setIsAnalyzing(false);
      navigation.navigate(ScreenName.RESULT, {result});
    } catch (error) {
      console.error('Scan inference error:', error);
      setIsAnalyzing(false);
      dispatch(scanFailed(String(error)));
      Alert.alert(t('common.error'), String(error));
    }
  };

  const handleGoBack = () => {
    navigation.goBack();
  };

  return (
    <View style={[styles.container, {paddingTop: insets.top}]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleGoBack} style={styles.backButton}>
          <ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('scan.title')}</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Content */}
      <View style={styles.content}>
        {selectedImage ? (
          <View style={styles.previewContainer}>
            <View
              style={styles.previewImageWrap}
              onLayout={handlePreviewLayout}
              {...(cropEnabled ? cropPanResponder.panHandlers : {})}>
              <Image
                source={{uri: selectedImage}}
                style={styles.previewImage}
                resizeMode="contain"
              />
              {cropEnabled && cropRegion && cropRegion.width > 0 && (
                <View
                  style={[
                    styles.cropOverlay,
                    {
                      left: cropRegion.x,
                      top: cropRegion.y,
                      width: cropRegion.width,
                      height: cropRegion.height,
                      borderColor: colors.primary,
                    },
                  ]}
                />
              )}
            </View>
            <TouchableOpacity
              style={[
                styles.cropToggle,
                {
                  backgroundColor: cropEnabled
                    ? colors.primary
                    : colors.surface,
                },
              ]}
              onPress={() => {
                setCropEnabled(prev => !prev);
                if (cropEnabled) {
                  setCropRegion(null);
                }
              }}>
              {cropEnabled ? (
                <Maximize size={18} color={colors.white} strokeWidth={2} />
              ) : (
                <Crop size={18} color={colors.textPrimary} strokeWidth={2} />
              )}
            </TouchableOpacity>
            {cropEnabled && (
              <View style={styles.cropHint}>
                <Text style={[styles.cropHintText, {color: colors.white}]}>
                  {t('scan.cropHint')}
                </Text>
              </View>
            )}
            {isAnalyzing && (
              <View style={styles.analyzingOverlay}>
                <ActivityIndicator size="large" color={colors.white} />
                <Text style={styles.analyzingText}>{t('scan.analyzing')}</Text>
                <Text style={styles.analyzingSubtext}>
                  {t('scan.pleaseWait')}
                </Text>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.placeholderContainer}>
            <Camera size={48} color={colors.textHint} strokeWidth={1.2} />
            <Text style={styles.placeholderText}>{t('scan.adjustFace')}</Text>

            {/* Guide tips */}
            <View style={styles.tipsContainer}>
              <View style={styles.tipRow}>
                <Lightbulb size={16} color={colors.primary} strokeWidth={1.8} />
                <Text style={styles.tipText}>
                  {t('scan.preferNaturalLight')}
                </Text>
              </View>
              <View style={styles.tipRow}>
                <Focus size={16} color={colors.primary} strokeWidth={1.8} />
                <Text style={styles.tipText}>
                  {t('scan.ensureFaceInFrame')}
                </Text>
              </View>
              <View style={styles.tipRow}>
                <Ban size={16} color={colors.primary} strokeWidth={1.8} />
                <Text style={styles.tipText}>{t('scan.avoidObstacles')}</Text>
              </View>
            </View>
          </View>
        )}
      </View>

      {/* Actions */}
      <View
        style={[styles.actions, {paddingBottom: insets.bottom + Spacing.lg}]}>
        {selectedImage ? (
          <View style={styles.actionRow}>
            <AppButton
              title={t('common.cancel')}
              variant="secondary"
              onPress={() => {
                setSelectedImage(null);
                setCropEnabled(false);
                setCropRegion(null);
              }}
              style={styles.actionButton}
              disabled={isAnalyzing}
            />
            <AppButton
              title={t('scan.title')}
              onPress={handleAnalyze}
              style={styles.actionButton}
              loading={isAnalyzing}
              disabled={isAnalyzing}
            />
          </View>
        ) : (
          <View style={styles.actionRow}>
            <AppButton
              title={t('scan.takePhoto')}
              onPress={handleTakePhoto}
              style={styles.actionButton}
            />
            <AppButton
              title={t('scan.chooseFromGallery')}
              variant="secondary"
              onPress={handleChooseFromGallery}
              style={styles.actionButton}
            />
          </View>
        )}
      </View>
    </View>
  );
};

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: Spacing.lg,
      paddingVertical: Spacing.md,
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      ...Shadow.sm,
    },
    headerTitle: {
      ...Typography.subtitle,
      color: colors.textPrimary,
    },
    headerSpacer: {
      width: 40,
    },
    content: {
      flex: 1,
      paddingHorizontal: Spacing.lg,
    },
    previewContainer: {
      flex: 1,
      maxHeight: 380,
      borderRadius: BorderRadius.xl,
      overflow: 'hidden',
      backgroundColor: colors.black,
    },
    previewImageWrap: {
      flex: 1,
      position: 'relative',
    },
    previewImage: {
      width: '100%',
      height: '100%',
    },
    cropOverlay: {
      position: 'absolute',
      borderWidth: 2,
      borderStyle: 'dashed',
      backgroundColor: 'rgba(255,255,255,0.1)',
    },
    cropToggle: {
      position: 'absolute',
      top: Spacing.sm,
      right: Spacing.sm,
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      ...Shadow.sm,
    },
    cropHint: {
      position: 'absolute',
      bottom: Spacing.sm,
      left: 0,
      right: 0,
      alignItems: 'center',
    },
    cropHintText: {
      ...Typography.small,
      backgroundColor: 'rgba(0,0,0,0.5)',
      paddingHorizontal: Spacing.md,
      paddingVertical: Spacing.xs,
      borderRadius: BorderRadius.sm,
      overflow: 'hidden',
    },
    analyzingOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: 'rgba(0,0,0,0.6)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    analyzingText: {
      ...Typography.subtitle,
      color: colors.white,
      marginTop: Spacing.lg,
    },
    analyzingSubtext: {
      ...Typography.caption,
      color: 'rgba(255,255,255,0.7)',
      marginTop: Spacing.xs,
    },
    placeholderContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.xl,
      padding: Spacing.xl,
    },
    placeholderText: {
      ...Typography.subtitle,
      color: colors.textSecondary,
      textAlign: 'center',
      marginBottom: Spacing.xl,
    },
    tipsContainer: {
      width: '100%',
    },
    tipRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: Spacing.sm,
      gap: Spacing.sm,
    },
    tipText: {
      ...Typography.body,
      color: colors.textSecondary,
      flex: 1,
    },
    actions: {
      paddingHorizontal: Spacing.lg,
      paddingTop: Spacing.lg,
    },
    actionRow: {
      flexDirection: 'row',
      gap: Spacing.md,
    },
    actionButton: {
      flex: 1,
    },
  });

export default ScanScreen;
