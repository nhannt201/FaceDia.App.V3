import { Platform } from 'react-native';
import RNFS from 'react-native-fs';

const IMAGE_DIR = 'diagnosis_images';

export const imageStorage = {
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
};
