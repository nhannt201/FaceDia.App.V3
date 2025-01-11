import AsyncStorage from '@react-native-async-storage/async-storage';

// Types
export type DiagnosisResult = {
    refId: string;
    average: Array<{
        type: string;
        label: string;
        percent: number;
    }>;
    details: Array<{
        x1: number;
        y1: number;
        x2: number;
        y2: number;
        data: Array<{
            type: string;
            label: string;
            percent: number;
        }>;
    }>;
};

export type DiagnosisRecord = {
    timestamp: string;
    imageUri: string;
    result: DiagnosisResult;
}

export type DiagnosisStorage = {
    [refId: string]: DiagnosisRecord;
}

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
    }
}; 