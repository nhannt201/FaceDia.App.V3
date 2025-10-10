import FaceDetection, {
  FaceDetectionOptions,
} from '@react-native-ml-kit/face-detection';
import { Image } from 'react-native';
import RNPhotoManipulator from 'react-native-photo-manipulator';
import logger from './logger';
// Helper: resize image for ML Kit to avoid OOM. Returns original uri if no resize needed.
export const resizeImageForMlKit = async (
  sourceImage: string,
  // Use a lower default for ML processing to reduce native memory usage.
  // Change this value if you want higher/lower fidelity for detection.
  maxDimension = 600,
) => {
  try {
    const dimensions: any = await new Promise(resolve => {
      Image.getSize(sourceImage, (width, height) => resolve({ width, height }));
    });
    const { width, height } = dimensions;
    const maxSide = Math.max(width, height);
    if (maxSide <= maxDimension) return { uri: sourceImage, scale: 1 };

    const scale = maxDimension / maxSide;
    const targetW = Math.round(width * scale);
    const targetH = Math.round(height * scale);

    // Use crop with full image bounds but request resized output to avoid loading huge buffers in ML Kit
    const resized = await RNPhotoManipulator.crop(
      sourceImage,
      { x: 0, y: 0, width, height },
      { width: targetW, height: targetH },
    );

    return { uri: resized, scale };
  } catch (error) {
    // If resize fails, return original and scale=1
    logger.warn('resizeImageForMlKit failed, using original image', {
      sourceImage,
      maxDimension,
      error,
    });
    return { uri: sourceImage, scale: 1 };
  }
};

export const CUSTOM_FACE_DETECION_OPTIONS: FaceDetectionOptions = {
  landmarkMode: 'none',
  minFaceSize: 0.6,
};

export const cropImageToFace = async (
  sourceImage: string,
): Promise<{
  uri: string;
  cropRect?: { x: number; y: number; width: number; height: number };
} | null> => {
  try {
    const faces = await FaceDetection.detect(
      sourceImage,
      CUSTOM_FACE_DETECION_OPTIONS,
    );

    if (faces.length === 1) {
      const face = faces[0];
      const frame = face.frame;

      // Giảm kích thước ảnh nếu quá lớn
      const dimensions = await new Promise<{ width: number; height: number }>(
        resolve => {
          Image.getSize(
            sourceImage,
            (width, height) => {
              // Scale down nếu ảnh quá lớn, giới hạn 4k px
              const MAX_SIZE = 4096;
              const scale = Math.min(1, MAX_SIZE / Math.max(width, height));
              resolve({
                width: Math.round(width * scale),
                height: Math.round(height * scale),
              });
            },
            () => resolve({ width: 0, height: 0 }),
          );
        },
      );

      // Try các phương án crop theo thứ tự ưu tiên
      const attemptCrop = async (cropConfig: any) => {
        try {
          const croppedImage = await RNPhotoManipulator.crop(
            sourceImage,
            cropConfig,
            {
              width: Math.round(cropConfig.width),
              height: Math.round(cropConfig.height),
            },
          );

          // Verify face is still detectable after crop
          const verifyFaces = await FaceDetection.detect(
            croppedImage,
            CUSTOM_FACE_DETECION_OPTIONS,
          );
          if (verifyFaces.length === 1) {
            return { croppedImage, cropConfig };
          }
          return null;
        } catch (error) {
          logger.debug('Crop attempt failed:', error);
          return null;
        }
      };

      // Phương án 1: Dùng frame gốc
      const exactCrop = {
        x: Math.max(0, Math.round(frame.left)),
        y: Math.max(0, Math.round(frame.top)),
        width: Math.max(1, Math.round(frame.width)),
        height: Math.max(1, Math.round(frame.height)),
      };
      logger.debug('Attempting exact crop');
      const exactResult = await attemptCrop(exactCrop);
      if (exactResult)
        return {
          uri: exactResult.croppedImage,
          cropRect: exactResult.cropConfig,
        };

      // Phương án 2: Thêm padding 20% cho khuôn mặt
      const paddingPercent = 0.2;
      const paddedCrop = {
        x: Math.max(0, Math.round(frame.left - frame.width * paddingPercent)),
        y: Math.max(0, Math.round(frame.top - frame.height * paddingPercent)),
        width: Math.min(
          Math.round(frame.width * (1 + paddingPercent * 2)),
          dimensions.width ||
            Math.round(frame.width * (1 + paddingPercent * 2)),
        ),
        height: Math.min(
          Math.round(frame.height * (1 + paddingPercent * 2)),
          dimensions.height ||
            Math.round(frame.height * (1 + paddingPercent * 2)),
        ),
      };
      logger.debug('Attempting padded crop');
      const paddedResult = await attemptCrop(paddedCrop);
      if (paddedResult)
        return {
          uri: paddedResult.croppedImage,
          cropRect: paddedResult.cropConfig,
        };

      // Phương án 3: Scale toàn bộ frame nếu tọa độ vượt quá
      const scale = Math.min(
        (dimensions.width || frame.width * 1.4) / (frame.width * 1.4),
        (dimensions.height || frame.height * 1.4) / (frame.height * 1.4),
      );
      const scaledCrop = {
        x: Math.max(0, Math.round(frame.left * scale)),
        y: Math.max(0, Math.round(frame.top * scale)),
        width: Math.max(1, Math.round(frame.width * scale)),
        height: Math.max(1, Math.round(frame.height * scale)),
      };
      logger.debug('Attempting scaled crop');
      const scaledResult = await attemptCrop(scaledCrop);
      if (scaledResult)
        return {
          uri: scaledResult.croppedImage,
          cropRect: scaledResult.cropConfig,
        };

      // Nếu tất cả phương án trên đều thất bại, trả về null để cho caller quyết định
      logger.debug('All crop attempts failed, returning null');
      return null;
    }

    return null;
  } catch (error) {
    logger.error('Error in cropImageToFace:', error);
    return null;
  }
};
