import AsyncStorage from '@react-native-async-storage/async-storage';
import { ScanResult, ScanHistoryItem } from '@/types';

const SCAN_HISTORY_KEY = '@acnoryx_scan_history';
const SCAN_RESULTS_KEY = '@acnoryx_scan_results';
const SETTINGS_KEY = '@acnoryx_settings';
const MAX_STORED_SCANS = 100;

export const scanStorage = {
    async saveResult(result: ScanResult): Promise<void> {
        // Save full result
        const resultsRaw = await AsyncStorage.getItem(SCAN_RESULTS_KEY);
        const results: Record<string, ScanResult> = resultsRaw
            ? JSON.parse(resultsRaw)
            : {};
        results[result.id] = result;

        // Prune old results if over limit
        const keys = Object.keys(results);
        if (keys.length > MAX_STORED_SCANS) {
            const sorted = keys.sort(
                (a, b) => results[a].timestamp - results[b].timestamp,
            );
            const toRemove = sorted.slice(0, keys.length - MAX_STORED_SCANS);
            toRemove.forEach(k => delete results[k]);
        }

        await AsyncStorage.setItem(SCAN_RESULTS_KEY, JSON.stringify(results));

        // Save history item
        const historyRaw = await AsyncStorage.getItem(SCAN_HISTORY_KEY);
        const history: ScanHistoryItem[] = historyRaw ? JSON.parse(historyRaw) : [];
        const historyItem: ScanHistoryItem = {
            id: result.id,
            timestamp: result.timestamp,
            thumbnailUri: result.thumbnailUri,
            topAcneType: result.average.length > 0 ? result.average[0].type : '',
            topAcnePercent: result.average.length > 0 ? result.average[0].percent : 0,
            totalDetections: result.details.length,
        };
        history.unshift(historyItem);
        if (history.length > MAX_STORED_SCANS) {
            history.splice(MAX_STORED_SCANS);
        }
        await AsyncStorage.setItem(SCAN_HISTORY_KEY, JSON.stringify(history));
    },

    async getHistory(): Promise<ScanHistoryItem[]> {
        const raw = await AsyncStorage.getItem(SCAN_HISTORY_KEY);
        return raw ? JSON.parse(raw) : [];
    },

    async getResult(id: string): Promise<ScanResult | null> {
        const raw = await AsyncStorage.getItem(SCAN_RESULTS_KEY);
        if (!raw) return null;
        const results = JSON.parse(raw);
        return results[id] || null;
    },

    async deleteResult(id: string): Promise<void> {
        // Remove from results
        const resultsRaw = await AsyncStorage.getItem(SCAN_RESULTS_KEY);
        if (resultsRaw) {
            const results = JSON.parse(resultsRaw);
            delete results[id];
            await AsyncStorage.setItem(SCAN_RESULTS_KEY, JSON.stringify(results));
        }
        // Remove from history
        const historyRaw = await AsyncStorage.getItem(SCAN_HISTORY_KEY);
        if (historyRaw) {
            const history: ScanHistoryItem[] = JSON.parse(historyRaw);
            const filtered = history.filter(item => item.id !== id);
            await AsyncStorage.setItem(SCAN_HISTORY_KEY, JSON.stringify(filtered));
        }
    },

    async clearAll(): Promise<void> {
        await Promise.all([
            AsyncStorage.removeItem(SCAN_HISTORY_KEY),
            AsyncStorage.removeItem(SCAN_RESULTS_KEY),
        ]);
    },
};

export const settingsStorage = {
    async get<T>(key: string, defaultValue: T): Promise<T> {
        const raw = await AsyncStorage.getItem(`${SETTINGS_KEY}_${key}`);
        return raw ? JSON.parse(raw) : defaultValue;
    },

    async set<T>(key: string, value: T): Promise<void> {
        await AsyncStorage.setItem(`${SETTINGS_KEY}_${key}`, JSON.stringify(value));
    },

    async clearAll(): Promise<void> {
        const allKeys = await AsyncStorage.getAllKeys();
        const settingsKeys = allKeys.filter(k => k.startsWith(SETTINGS_KEY));
        if (settingsKeys.length > 0) {
            await Promise.all(settingsKeys.map(k => AsyncStorage.removeItem(k)));
        }
    },
};
