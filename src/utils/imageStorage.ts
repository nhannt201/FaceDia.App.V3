import { Platform } from 'react-native';
import RNFS from 'react-native-fs';

const IMAGE_DIR = 'diagnosis_images';
const MAX_IMAGES = 100; // Giới hạn số lượng ảnh lưu trữ

export const imageStorage = {
  /**
   * Clean up old images if exceeding limit
   */
  cleanupOldImages: async () => {
    try {
      const dirPath = `${RNFS.DocumentDirectoryPath}/${IMAGE_DIR}`;
      const files = await RNFS.readDir(dirPath);

      if (files.length > MAX_IMAGES) {
        // Sắp xếp theo thời gian tạo, cũ nhất lên đầu
        files.sort((a, b) => {
          const timeA = a.ctime?.getTime() || 0;
          const timeB = b.ctime?.getTime() || 0;
          return timeA - timeB;
        });

        // Xóa các file cũ cho đến khi đạt giới hạn
        const filesToDelete = files.slice(0, files.length - MAX_IMAGES);
        for (const file of filesToDelete) {
          await RNFS.unlink(file.path);
        }
      }
    } catch (error) {
      console.warn('Error cleaning up old images:', error);
    }
  },

  /**
   * Copy file from temporary location to permanent storage
   */
  saveImage: async (uri: string): Promise<string> => {
    try {
      // Create directory if not exists
      const dirPath = `${RNFS.DocumentDirectoryPath}/${IMAGE_DIR}`;
      const dirExists = await RNFS.exists(dirPath);
      if (!dirExists) {
        await RNFS.mkdir(dirPath);
      }

      // Cleanup old images if needed
      await imageStorage.cleanupOldImages();

      // Generate unique filename
      const filename = `${Date.now()}.jpg`;
      const destPath = `${dirPath}/${filename}`;

      // Handle different URI formats
      const sourcePath =
        Platform.OS === 'ios' ? uri.replace('file://', '') : uri;

      // Copy file to permanent storage
      await RNFS.copyFile(sourcePath, destPath);

      // Return the permanent URI
      return `file://${destPath}`;
    } catch (error) {
      console.error('Error saving image:', error);
      throw error;
    }
  },

  /**
   * Delete image from storage
   */
  deleteImage: async (uri: string): Promise<void> => {
    try {
      const path = uri.replace('file://', '');
      if (await RNFS.exists(path)) {
        await RNFS.unlink(path);
      }
    } catch (error) {
      console.error('Error deleting image:', error);
      throw error;
    }
  },

  /**
   * Check if image exists and return valid uri
   */
  getValidImageUri: async (uri: string): Promise<string> => {
    // If it's already in the new format, return as is
    if (uri.includes(IMAGE_DIR)) {
      return uri;
    }

    try {
      // Check if old path exists
      const oldPath = uri.replace('file://', '');
      const exists = await RNFS.exists(oldPath);
      if (exists) {
        return uri;
      }

      // If neither new nor old path exists, throw error
      throw new Error('Image not found');
    } catch (error) {
      console.error('Error getting valid image uri:', error);
      throw error;
    }
  },

  /**
   * Cleanup image storage
   */
  cleanup: async () => {
    try {
      const dirPath = `${RNFS.DocumentDirectoryPath}/${IMAGE_DIR}`;
      await RNFS.unlink(dirPath);
    } catch (error) {
      console.warn('Error cleaning up image storage:', error);
    }
  },
};
