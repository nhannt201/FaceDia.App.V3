import AsyncStorage from '@react-native-async-storage/async-storage';
import { DiagnosisRecord, DiagnosisStorage } from '../types';

// Constants
const STORAGE_KEY = 'diagnosisResults';

// Utility functions
export const diagnosisStorage = {
    /**
     * Lưu kết quả chẩn đoán mới
     */
    save: async (refId: string, record: DiagnosisRecord) => {
        try {
            const existingData = await AsyncStorage.getItem(STORAGE_KEY);
            const storage: DiagnosisStorage = existingData ? JSON.parse(existingData) : {};
            record.id = Object.keys(storage).length + 1;
            storage[refId] = record;
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(storage));
            return true;
        } catch (error) {
            console.error('Error saving diagnosis:', error);
            throw error;
        }
    },

    /**
     * Xóa kết quả chẩn đoán theo refId
     */
    delete: async (refId: string) => {
        try {
            const existingData = await AsyncStorage.getItem(STORAGE_KEY);
            if (!existingData) return false;

            const storage: DiagnosisStorage = JSON.parse(existingData);
            if (!storage[refId]) return false;

            delete storage[refId];
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(storage));
            return true;
        } catch (error) {
            console.error('Error deleting diagnosis:', error);
            throw error;
        }
    },

    /**
     * Lấy kết quả chẩn đoán theo refId
     */
    get: async (refId: string): Promise<DiagnosisRecord | null> => {
        try {
            const existingData = await AsyncStorage.getItem(STORAGE_KEY);
            if (!existingData) return null;

            const storage: DiagnosisStorage = JSON.parse(existingData);
            return storage[refId] || null;
        } catch (error) {
            console.error('Error getting diagnosis:', error);
            throw error;
        }
    },

    /**
     * Lấy tất cả kết quả chẩn đoán
     */
    getAll: async (): Promise<DiagnosisStorage> => {
        try {
            const existingData = await AsyncStorage.getItem(STORAGE_KEY);
            return existingData ? JSON.parse(existingData) : {};
        } catch (error) {
            console.error('Error getting all diagnoses:', error);
            throw error;
        }
    },

    /**
     * Xóa tất cả kết quả chẩn đoán
     */
    clearAll: async () => {
        try {
            await AsyncStorage.removeItem(STORAGE_KEY);
            return true;
        } catch (error) {
            console.error('Error clearing diagnoses:', error);
            throw error;
        }
    },

    /**
     * Xóa nhiều kết quả chẩn đoán theo danh sách refId
     */
    deleteMany: async (refIds: string[]): Promise<{ success: boolean; deletedCount: number }> => {
        try {
            const existingData = await AsyncStorage.getItem(STORAGE_KEY);
            if (!existingData) return { success: true, deletedCount: 0 };

            const storage: DiagnosisStorage = JSON.parse(existingData);
            let deletedCount = 0;
            console.log('refIds', refIds);
            console.log('storage', storage);
            refIds.forEach(refId => {
                if (storage[refId]) {
                    delete storage[refId];
                    deletedCount++;
                }
            });

            console.log('deletedCount', deletedCount);

            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(storage));
            return { success: true, deletedCount };
        } catch (error) {
            console.error('Error deleting multiple diagnoses:', error);
            throw error;
        }
    }
}; 