import { Platform } from 'react-native';
import RNFS from 'react-native-fs';
import logger from './logger';

const IMAGE_DIR = 'diagnosis_images';
const MAX_IMAGES = 100; // Giới hạn số lượng ảnh lưu trữ

export const imageStorage = {
  /**
   * Clean up old images if exceeding limit
   */
  /**
   * Clean up oldest images to make room for `numNewFiles` incoming files.
   * This will delete only the minimal number of oldest files required so
   * that after adding numNewFiles the total count <= MAX_IMAGES.
   */
  cleanupOldImages: async (numNewFiles = 1) => {
    try {
      const dirPath = `${RNFS.DocumentDirectoryPath}/${IMAGE_DIR}`;
      const dirExists = await RNFS.exists(dirPath);
      if (!dirExists) return; // nothing to clean

      const files = await RNFS.readDir(dirPath);

      // If after adding numNewFiles we would exceed MAX_IMAGES, delete the
      // minimal number of oldest files required.
      const totalAfterAdd = files.length + numNewFiles;
      if (totalAfterAdd <= MAX_IMAGES) return;

      // How many to remove
      const numToRemove = totalAfterAdd - MAX_IMAGES;

      // Sort by creation time ascending (oldest first)
      files.sort((a, b) => {
        const timeA = a.ctime?.getTime() || 0;
        const timeB = b.ctime?.getTime() || 0;
        return timeA - timeB;
      });

      const filesToDelete = files.slice(0, numToRemove);
      for (const file of filesToDelete) {
        try {
          await RNFS.unlink(file.path);
        } catch (err) {
          logger.warn('Failed to delete old image:', file.path, err);
        }
      }
    } catch (error) {
      logger.warn('Error cleaning up old images:', error);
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

      // Ensure there's room for 1 new image by removing only the minimal
      // number of oldest files required.
      await imageStorage.cleanupOldImages(1);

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
      logger.error('Error saving image:', error);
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
      logger.error('Error deleting image:', error);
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
      logger.error('Error getting valid image uri:', error);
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
      logger.warn('Error cleaning up image storage:', error);
    }
  },
};
