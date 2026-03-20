import React, { useState, useMemo, useCallback, useRef } from 'react';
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
} from 'react-native';
import LottieView from 'lottie-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import {
  ArrowLeft,
  Camera,
  Lightbulb,
  Focus,
  Ban,
  Crop,
  Maximize,
} from 'lucide-react-native';
import { useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, BorderRadius, Shadow } from '@/theme/spacing';
import { AppButton } from '@/components';
import { ScreenName } from '@/navigation/ScreenName';
import { AppDispatch, RootState } from '@/store/store';
import { startScan, scanSuccess, scanFailed } from '@/store/slices/scanSlice';
import { runInference, generateScanId } from '@/services/mlService';
import { scanStorage } from '@/services/storage';
import { ScanResult } from '@/types';
import ImageEditor from '@react-native-community/image-editor';
import RNFS from 'react-native-fs';
import { encryptImageFile } from '@/utils/appCrypto';

interface CropRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

const MIN_CROP_SIZE = 20;

const ScanScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<StackNavigationProp<any>>();
  const { t } = useTranslation();
  const dispatch = useDispatch<AppDispatch>();
  const sensitivity = useSelector(
    (state: RootState) => state.settings.sensitivity,
  );
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [cropEnabled, setCropEnabled] = useState(false);
  const [cropRegion, setCropRegion] = useState<CropRegion | null>(null);
  const [previewSize, setPreviewSize] = useState({ width: 0, height: 0 });
  const [imageNaturalSize, setImageNaturalSize] = useState({
    width: 0,
    height: 0,
  });
  // Zoom state
  const [zoomScale, setZoomScale] = useState(1);
  const [zoomOffset, setZoomOffset] = useState({ x: 0, y: 0 });
  const zoomScaleRef = useRef(1);
  const zoomOffsetRef = useRef({ x: 0, y: 0 });
  const pinchBaseScale = useRef(1);
  const lastPinchDist = useRef(0);
  const panStartOffset = useRef({ x: 0, y: 0 });
  const isPinching = useRef(false);

  // Actual rendered image rect inside the contain-mode container (base, unzoomed)
  const renderedImage = useMemo(() => {
    if (
      previewSize.width === 0 ||
      previewSize.height === 0 ||
      imageNaturalSize.width === 0 ||
      imageNaturalSize.height === 0
    ) {
      return { x: 0, y: 0, width: 0, height: 0 };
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
  const dragStart = useRef({ x: 0, y: 0 });
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const hasMeasuredPreview = previewSize.width > 0 && previewSize.height > 0;

  const gestureResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: evt => {
          const touches = evt.nativeEvent.touches;
          if (touches && touches.length >= 2) {
            // Pinch start
            isPinching.current = true;
            const dx = touches[1].pageX - touches[0].pageX;
            const dy = touches[1].pageY - touches[0].pageY;
            lastPinchDist.current = Math.sqrt(dx * dx + dy * dy);
            pinchBaseScale.current = zoomScaleRef.current;
          } else if (cropEnabled) {
            // Crop draw start
            isPinching.current = false;
            const touchX = evt.nativeEvent.locationX;
            const touchY = evt.nativeEvent.locationY;
            dragStart.current = { x: touchX, y: touchY };
            setCropRegion({ x: touchX, y: touchY, width: 0, height: 0 });
          } else if (zoomScaleRef.current > 1) {
            // Pan start
            isPinching.current = false;
            panStartOffset.current = { ...zoomOffsetRef.current };
          }
        },
        onPanResponderMove: (evt, gestureState) => {
          const touches = evt.nativeEvent.touches;
          if (touches && touches.length >= 2) {
            // Pinch zoom
            isPinching.current = true;
            const dx = touches[1].pageX - touches[0].pageX;
            const dy = touches[1].pageY - touches[0].pageY;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (lastPinchDist.current > 0) {
              const ratio = dist / lastPinchDist.current;
              const newScale = Math.max(
                1,
                Math.min(4, pinchBaseScale.current * ratio),
              );
              zoomScaleRef.current = newScale;
              // Clamp offset for new scale
              const maxOffX = previewSize.width * (newScale - 1);
              const maxOffY = previewSize.height * (newScale - 1);
              zoomOffsetRef.current = {
                x: Math.max(0, Math.min(zoomOffsetRef.current.x, maxOffX)),
                y: Math.max(0, Math.min(zoomOffsetRef.current.y, maxOffY)),
              };
              setZoomScale(newScale);
              setZoomOffset({ ...zoomOffsetRef.current });
            }
          } else if (!isPinching.current) {
            if (cropEnabled) {
              // Crop drawing
              const curX = evt.nativeEvent.locationX;
              const curY = evt.nativeEvent.locationY;
              const clampedX = Math.max(0, Math.min(curX, previewSize.width));
              const clampedY = Math.max(0, Math.min(curY, previewSize.height));
              const x = Math.min(dragStart.current.x, clampedX);
              const y = Math.min(dragStart.current.y, clampedY);
              const w = Math.abs(clampedX - dragStart.current.x);
              const h = Math.abs(clampedY - dragStart.current.y);
              setCropRegion({ x, y, width: w, height: h });
            } else if (zoomScaleRef.current > 1) {
              // Pan zoomed view
              const newOffX = panStartOffset.current.x - gestureState.dx;
              const newOffY = panStartOffset.current.y - gestureState.dy;
              const maxOffX = previewSize.width * (zoomScaleRef.current - 1);
              const maxOffY = previewSize.height * (zoomScaleRef.current - 1);
              zoomOffsetRef.current = {
                x: Math.max(0, Math.min(newOffX, maxOffX)),
                y: Math.max(0, Math.min(newOffY, maxOffY)),
              };
              setZoomOffset({ ...zoomOffsetRef.current });
            }
          }
        },
        onPanResponderRelease: () => {
          lastPinchDist.current = 0;
          isPinching.current = false;
          if (cropEnabled) {
            setCropRegion(prev => {
              if (
                prev &&
                (prev.width < MIN_CROP_SIZE || prev.height < MIN_CROP_SIZE)
              ) {
                return null;
              }
              return prev;
            });
          }
          // Snap back if zoomed out to near 1
          if (zoomScaleRef.current <= 1.05) {
            zoomScaleRef.current = 1;
            zoomOffsetRef.current = { x: 0, y: 0 };
            setZoomScale(1);
            setZoomOffset({ x: 0, y: 0 });
          }
        },
      }),
    [cropEnabled, previewSize],
  );

  const handlePreviewLayout = useCallback(
    (e: { nativeEvent: { layout: { width: number; height: number } } }) => {
      const { width, height } = e.nativeEvent.layout;
      setPreviewSize({ width, height });
    },
    [],
  );

  const handleImageSelected = useCallback((uri: string) => {
    setSelectedImage(uri);
    setCropEnabled(false);
    setCropRegion(null);
    // Reset zoom
    zoomScaleRef.current = 1;
    zoomOffsetRef.current = { x: 0, y: 0 };
    setZoomScale(1);
    setZoomOffset({ x: 0, y: 0 });
    Image.getSize(uri, (w, h) => {
      setImageNaturalSize({ width: w, height: h });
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

  // Copy an image to persistent app storage so it survives cache cleanup
  const persistImage = async (
    uri: string,
    scanId: string,
    suffix: string,
  ): Promise<string> => {
    const ext = uri.includes('.png') ? 'png' : 'jpg';
    const destDir = `${RNFS.DocumentDirectoryPath}/scans`;
    if (!(await RNFS.exists(destDir))) {
      await RNFS.mkdir(destDir);
    }
    const dest = `${destDir}/${scanId}_${suffix}.${ext}`;
    await RNFS.copyFile(uri.replace('file://', ''), dest);
    return encryptImageFile(`file://${dest}`);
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
        // Account for zoom: inner view is scaled by zoomScale and offset
        const zs = zoomScaleRef.current;
        const zo = zoomOffsetRef.current;
        const pixelPerPt = imageNaturalSize.width / (renderedImage.width * zs);
        const cropData = {
          offset: {
            x: Math.max(
              0,
              Math.round(
                (cropRegion.x + zo.x - renderedImage.x * zs) * pixelPerPt,
              ),
            ),
            y: Math.max(
              0,
              Math.round(
                (cropRegion.y + zo.y - renderedImage.y * zs) * pixelPerPt,
              ),
            ),
          },
          size: {
            width: Math.round(cropRegion.width * pixelPerPt),
            height: Math.round(cropRegion.height * pixelPerPt),
          },
        };
        const cropResult = await ImageEditor.cropImage(selectedImage, cropData);
        imageToScan = cropResult.uri;
      }

      const { average, details } = await runInference(imageToScan, sensitivity);
      const scanId = generateScanId();

      // Persist images to permanent storage
      const persistedImageUri = await persistImage(imageToScan, scanId, 'scan');
      const persistedThumbUri = await persistImage(
        selectedImage,
        scanId,
        'thumb',
      );

      const result: ScanResult = {
        id: scanId,
        timestamp: Date.now(),
        imageUri: persistedImageUri,
        thumbnailUri: persistedThumbUri,
        average,
        details,
      };

      await scanStorage.saveResult(result);
      dispatch(scanSuccess(result));
      setIsAnalyzing(false);
      navigation.navigate(ScreenName.RESULT, { result });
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
    <View style={[styles.container, { paddingTop: insets.top }]}>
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
              style={[styles.previewImageWrap, { overflow: 'hidden' }]}
              onLayout={handlePreviewLayout}
              {...gestureResponder.panHandlers}>
              {hasMeasuredPreview ? (
                <View
                  style={{
                    position: 'absolute',
                    width: previewSize.width * zoomScale,
                    height: previewSize.height * zoomScale,
                    left: -zoomOffset.x,
                    top: -zoomOffset.y,
                  }}>
                  <Image
                    source={{ uri: selectedImage }}
                    style={styles.previewImage}
                    resizeMode="contain"
                  />
                </View>
              ) : (
                <Image
                  source={{ uri: selectedImage }}
                  style={styles.previewImageFallback}
                  resizeMode="contain"
                />
              )}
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
            {/* Zoom level indicator */}
            {zoomScale > 1.05 && (
              <View style={styles.zoomBadge}>
                <Text style={styles.zoomBadgeText}>
                  {zoomScale.toFixed(1)}x
                </Text>
              </View>
            )}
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
                <Text style={[styles.cropHintText, { color: colors.white }]}>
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
            <View style={styles.placeholderHero}>
              <View style={styles.placeholderGlowPrimary} />
              <View style={styles.placeholderGlowAccent} />
              <View style={styles.placeholderOrbitLarge} />
              <View style={styles.placeholderOrbitSmall} />

              <View style={styles.placeholderHeroBadgeTop}>
                <Text style={styles.placeholderHeroBadgeText}>AI SKIN</Text>
              </View>

              <View style={styles.placeholderHeroCore}>
                <View style={styles.placeholderHeroCoreInner}>
                  <LottieView
                    source={require('@/assets/animations/logo.json')}
                    autoPlay
                    loop
                    style={styles.placeholderHeroLottie}
                  />
                </View>
              </View>

              <View
                style={[
                  styles.placeholderFloatingChip,
                  styles.placeholderFloatingChipLeft,
                ]}>
                <Camera size={16} color={colors.primary} strokeWidth={2} />
                <Text style={styles.placeholderFloatingChipText}>HD</Text>
              </View>

              <View
                style={[
                  styles.placeholderFloatingChip,
                  styles.placeholderFloatingChipRight,
                ]}>
                <Focus size={16} color={colors.primary} strokeWidth={2} />
                <Text style={styles.placeholderFloatingChipText}>FOCUS</Text>
              </View>
            </View>

            <Text style={styles.placeholderTitle}>{t('scan.adjustFace')}</Text>
            <Text style={styles.placeholderDescription}>
              {t('scan.ensureFaceInFrame')}
            </Text>

            {/* Guide tips */}
            <View style={styles.tipsContainer}>
              <View style={styles.tipRow}>
                <View style={styles.tipIconWrap}>
                  <Lightbulb
                    size={16}
                    color={colors.primary}
                    strokeWidth={1.8}
                  />
                </View>
                <Text style={styles.tipText}>
                  {t('scan.preferNaturalLight')}
                </Text>
              </View>
              <View style={styles.tipRow}>
                <View style={styles.tipIconWrap}>
                  <Focus size={16} color={colors.primary} strokeWidth={1.8} />
                </View>
                <Text style={styles.tipText}>
                  {t('scan.ensureFaceInFrame')}
                </Text>
              </View>
              <View style={styles.tipRow}>
                <View style={styles.tipIconWrap}>
                  <Ban size={16} color={colors.primary} strokeWidth={1.8} />
                </View>
                <Text style={styles.tipText}>{t('scan.avoidObstacles')}</Text>
              </View>
            </View>
          </View>
        )}
      </View>

      {/* Actions */}
      <View
        style={[styles.actions, { paddingBottom: insets.bottom + Spacing.lg }]}>
        {selectedImage ? (
          <View style={styles.actionRow}>
            <AppButton
              title={t('common.cancel')}
              variant="secondary"
              onPress={() => {
                setSelectedImage(null);
                setCropEnabled(false);
                setCropRegion(null);
                zoomScaleRef.current = 1;
                zoomOffsetRef.current = { x: 0, y: 0 };
                setZoomScale(1);
                setZoomOffset({ x: 0, y: 0 });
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
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    previewImageWrap: {
      flex: 1,
      position: 'relative',
    },
    previewImage: {
      width: '100%',
      height: '100%',
    },
    previewImageFallback: {
      ...StyleSheet.absoluteFillObject,
      width: '100%',
      height: '100%',
    },
    cropOverlay: {
      position: 'absolute',
      borderWidth: 2,
      borderStyle: 'dashed',
      backgroundColor: 'rgba(255,255,255,0.1)',
    },
    zoomBadge: {
      position: 'absolute',
      top: Spacing.sm,
      left: Spacing.sm,
      backgroundColor: 'rgba(0,0,0,0.6)',
      paddingHorizontal: Spacing.sm,
      paddingVertical: 2,
      borderRadius: BorderRadius.sm,
    },
    zoomBadgeText: {
      ...Typography.small,
      color: colors.white,
      fontWeight: '600',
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
      padding: Spacing.xl,
    },
    placeholderHero: {
      width: '100%',
      minHeight: 250,
      borderRadius: BorderRadius.xxl,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      marginBottom: Spacing.lg,
      position: 'relative',
    },
    placeholderGlowPrimary: {
      position: 'absolute',
      width: 220,
      height: 220,
      borderRadius: BorderRadius.full,
      backgroundColor: colors.accentLight,
      top: -40,
      right: -36,
      opacity: 0.95,
    },
    placeholderGlowAccent: {
      position: 'absolute',
      width: 180,
      height: 180,
      borderRadius: BorderRadius.full,
      backgroundColor: colors.primaryLight,
      bottom: -72,
      left: -28,
      opacity: 0.62,
    },
    placeholderOrbitLarge: {
      position: 'absolute',
      width: 220,
      height: 220,
      borderRadius: BorderRadius.full,
      borderWidth: 1,
      borderColor: colors.glassBorder,
      opacity: 0.8,
    },
    placeholderOrbitSmall: {
      position: 'absolute',
      width: 168,
      height: 168,
      borderRadius: BorderRadius.full,
      borderWidth: 1,
      borderColor: colors.glassBorder,
      opacity: 0.6,
    },
    placeholderHeroBadgeTop: {
      position: 'absolute',
      top: Spacing.md,
      alignSelf: 'center',
      paddingHorizontal: Spacing.md,
      paddingVertical: Spacing.xs,
      borderRadius: BorderRadius.full,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: colors.glassBorder,
    },
    placeholderHeroBadgeText: {
      ...Typography.captionMedium,
      color: colors.primaryDark,
      letterSpacing: 0.8,
    },
    placeholderHeroCore: {
      width: 152,
      height: 152,
      borderRadius: BorderRadius.full,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.glassBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    placeholderHeroCoreInner: {
      width: 126,
      height: 126,
      borderRadius: BorderRadius.full,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    placeholderHeroLottie: {
      width: 116,
      height: 116,
    },
    placeholderFloatingChip: {
      position: 'absolute',
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.xs,
      paddingHorizontal: Spacing.md,
      paddingVertical: Spacing.sm,
      borderRadius: BorderRadius.full,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    placeholderFloatingChipLeft: {
      left: Spacing.xl,
      bottom: 58,
    },
    placeholderFloatingChipRight: {
      right: Spacing.xl,
      top: 86,
    },
    placeholderFloatingChipText: {
      ...Typography.captionMedium,
      color: colors.textPrimary,
      letterSpacing: 0.4,
    },
    placeholderTitle: {
      ...Typography.h3,
      color: colors.textPrimary,
      textAlign: 'center',
    },
    placeholderDescription: {
      ...Typography.body,
      color: colors.textSecondary,
      textAlign: 'center',
      marginTop: Spacing.xs,
      marginBottom: Spacing.lg,
      maxWidth: 280,
    },
    tipsContainer: {
      width: '100%',
      gap: Spacing.sm,
    },
    tipRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: Spacing.sm,
      paddingHorizontal: Spacing.md,
      backgroundColor: colors.background,
      borderRadius: BorderRadius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      gap: Spacing.sm,
    },
    tipIconWrap: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primaryLight,
    },
    tipText: {
      ...Typography.body,
      color: colors.textPrimary,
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
