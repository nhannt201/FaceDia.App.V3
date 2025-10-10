import AsyncStorage from '@react-native-async-storage/async-storage';
import { DiagnosisRecord, DiagnosisStorage } from '../types';
import { imageStorage } from './imageStorage';
import logger from './logger';

// Constants
const STORAGE_KEY = 'diagnosisResults';

// Utility functions
export const diagnosisStorage = {
  /**
   * save new diagnosis result
   */
  save: async (refId: string, record: DiagnosisRecord) => {
    try {
      const existingData = await AsyncStorage.getItem(STORAGE_KEY);
      const storage: DiagnosisStorage = existingData
        ? JSON.parse(existingData)
        : {};
      record.id = Object.keys(storage).length + 1;
      storage[refId] = record;
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(storage));
      return true;
    } catch (error) {
      logger.error('Error saving diagnosis:', error);
      throw error;
    }
  },

  /**
   * delete diagnosis result by refId
   */
  delete: async (refId: string) => {
    try {
      const existingData = await AsyncStorage.getItem(STORAGE_KEY);
      if (!existingData) return false;

      const storage: DiagnosisStorage = JSON.parse(existingData);
      if (!storage[refId]) return false;

      // Delete associated image
      await imageStorage.deleteImage(storage[refId].imageUri);

      delete storage[refId];
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(storage));
      return true;
    } catch (error) {
      logger.error('Error deleting diagnosis:', error);
      throw error;
    }
  },

  /**
   * get diagnosis result by refId
   */
  get: async (refId: string): Promise<DiagnosisRecord | null> => {
    try {
      const existingData = await AsyncStorage.getItem(STORAGE_KEY);
      if (!existingData) return null;

      const storage: DiagnosisStorage = JSON.parse(existingData);
      const record = storage[refId];

      if (record) {
        // Validate and get correct image URI
        try {
          record.imageUri = await imageStorage.getValidImageUri(
            record.imageUri,
          );
        } catch (error) {
          logger.error('Image not found for record:', refId);
          return null;
        }
      }

      return record || null;
    } catch (error) {
      logger.error('Error getting diagnosis:', error);
      throw error;
    }
  },

  /**
   * get all diagnosis results
   */
  getAll: async (): Promise<DiagnosisStorage> => {
    try {
      const existingData = await AsyncStorage.getItem(STORAGE_KEY);
      const storage: DiagnosisStorage = existingData
        ? JSON.parse(existingData)
        : {};

      // Validate all image URIs
      for (const key of Object.keys(storage)) {
        try {
          storage[key].imageUri = await imageStorage.getValidImageUri(
            storage[key].imageUri,
          );
        } catch (error) {
          logger.error('Image not found for record:', key);
          delete storage[key]; // Remove records with missing images
        }
      }

      return storage;
    } catch (error) {
      logger.error('Error getting all diagnoses:', error);
      throw error;
    }
  },

  /**
   * clear all diagnosis results
   */
  clearAll: async () => {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
      return true;
    } catch (error) {
      logger.error('Error clearing diagnoses:', error);
      throw error;
    }
  },

  /**
   * delete multiple diagnosis results by list of refId
   */
  deleteMany: async (
    refIds: string[],
  ): Promise<{ success: boolean; deletedCount: number }> => {
    try {
      const existingData = await AsyncStorage.getItem(STORAGE_KEY);
      if (!existingData) return { success: true, deletedCount: 0 };

      const storage: DiagnosisStorage = JSON.parse(existingData);
      let deletedCount = 0;

      for (const refId of refIds) {
        if (storage[refId]) {
          // Delete associated image
          await imageStorage.deleteImage(storage[refId].imageUri);
          delete storage[refId];
          deletedCount++;
        }
      }

      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(storage));
      return { success: true, deletedCount };
    } catch (error) {
      logger.error('Error deleting multiple diagnoses:', error);
      throw error;
    }
  },
};
