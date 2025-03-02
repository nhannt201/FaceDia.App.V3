import FaceDetection, {
  FaceDetectionOptions,
} from '@react-native-ml-kit/face-detection';
import { Image } from 'react-native';
import RNPhotoManipulator from 'react-native-photo-manipulator';

export const CUSTOM_FACE_DETECION_OPTIONS: FaceDetectionOptions = {
  landmarkMode: 'none',
  minFaceSize: 0.6,
};

export const cropImageToFace = async (sourceImage: string) => {
  try {
    // Thêm cơ chế giải phóng bộ nhớ
    let result = sourceImage;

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
          Image.getSize(sourceImage, (width, height) => {
            // Scale down nếu ảnh quá lớn, giới hạn 4MB (4096px)
            const MAX_SIZE = 4096;
            const scale = Math.min(1, MAX_SIZE / Math.max(width, height));
            resolve({
              width: width * scale,
              height: height * scale,
            });
          });
        },
      );

      // Try các phương án crop theo thứ tự ưu tiên
      const attemptCrop = async (cropConfig: any) => {
        try {
          const croppedImage = await RNPhotoManipulator.crop(
            sourceImage,
            cropConfig,
            { width: cropConfig.width, height: cropConfig.height },
          );

          // Verify face is still detectable after crop
          const verifyFaces = await FaceDetection.detect(
            croppedImage,
            CUSTOM_FACE_DETECION_OPTIONS,
          );
          if (verifyFaces.length === 1) {
            return croppedImage;
          }
          return null;
        } catch (error) {
          console.log('Crop attempt failed:', error);
          return null;
        }
      };

      // Phương án 1: Dùng frame gốc
      const exactCrop = {
        x: Math.max(0, Math.round(frame.left)),
        y: Math.max(0, Math.round(frame.top)),
        width: frame.width,
        height: frame.height,
      };
      console.log('Attempting exact crop');
      const exactResult = await attemptCrop(exactCrop);
      if (exactResult) return exactResult;

      // Phương án 2: Thêm padding 20% cho khuôn mặt
      const paddingPercent = 0.2;
      const paddedCrop = {
        x: Math.max(0, Math.round(frame.left - frame.width * paddingPercent)),
        y: Math.max(0, Math.round(frame.top - frame.height * paddingPercent)),
        width: Math.min(
          frame.width * (1 + paddingPercent * 2),
          dimensions.width,
        ),
        height: Math.min(
          frame.height * (1 + paddingPercent * 2),
          dimensions.height,
        ),
      };
      console.log('Attempting padded crop');
      const paddedResult = await attemptCrop(paddedCrop);
      if (paddedResult) return paddedResult;

      // Phương án 3: Scale toàn bộ frame nếu tọa độ vượt quá
      const scale = Math.min(
        dimensions.width / (frame.width * 1.4),
        dimensions.height / (frame.height * 1.4),
      );
      const scaledCrop = {
        x: Math.max(0, Math.round(frame.left * scale)),
        y: Math.max(0, Math.round(frame.top * scale)),
        width: Math.round(frame.width * scale),
        height: Math.round(frame.height * scale),
      };
      console.log('Attempting scaled crop');
      const scaledResult = await attemptCrop(scaledCrop);
      if (scaledResult) return scaledResult;

      // Nếu tất cả phương án trên đều thất bại, trả về ảnh gốc
      console.log('All crop attempts failed, using original image');
      return sourceImage;
    }

    return result;
  } catch (error) {
    console.error('Error in cropImageToFace:', error);
    return sourceImage;
  }
};
