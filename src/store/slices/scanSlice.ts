import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { ScanResult, ScanHistoryItem } from '@/types';

interface ScanState {
    isScanning: boolean;
    currentResult: ScanResult | null;
    history: ScanHistoryItem[];
    error: string | null;
}

const initialState: ScanState = {
    isScanning: false,
    currentResult: null,
    history: [],
    error: null,
};

const scanSlice = createSlice({
    name: 'scan',
    initialState,
    reducers: {
        startScan(state) {
            state.isScanning = true;
            state.error = null;
        },
        scanSuccess(state, action: PayloadAction<ScanResult>) {
            state.isScanning = false;
            state.currentResult = action.payload;
            // Add to history
            const historyItem: ScanHistoryItem = {
                id: action.payload.id,
                timestamp: action.payload.timestamp,
                thumbnailUri: action.payload.thumbnailUri,
                topAcneType:
                    action.payload.average.length > 0
                        ? action.payload.average[0].type
                        : '',
                topAcnePercent:
                    action.payload.average.length > 0
                        ? action.payload.average[0].percent
                        : 0,
                totalDetections: action.payload.details.length,
            };
            state.history.unshift(historyItem);
        },
        scanFailed(state, action: PayloadAction<string>) {
            state.isScanning = false;
            state.error = action.payload;
        },
        setHistory(state, action: PayloadAction<ScanHistoryItem[]>) {
            state.history = action.payload;
        },
        deleteHistoryItem(state, action: PayloadAction<string>) {
            state.history = state.history.filter(item => item.id !== action.payload);
        },
        deleteMultipleHistoryItems(state, action: PayloadAction<string[]>) {
            const idsToDelete = new Set(action.payload);
            state.history = state.history.filter(item => !idsToDelete.has(item.id));
        },
        clearHistory(state) {
            state.history = [];
            state.currentResult = null;
        },
        clearCurrentResult(state) {
            state.currentResult = null;
        },
    },
});

export const {
    startScan,
    scanSuccess,
    scanFailed,
    setHistory,
    deleteHistoryItem,
    deleteMultipleHistoryItems,
    clearHistory,
    clearCurrentResult,
} = scanSlice.actions;

export default scanSlice.reducer;
