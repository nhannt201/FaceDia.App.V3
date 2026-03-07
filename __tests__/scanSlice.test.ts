import scanReducer, {
    startScan,
    scanSuccess,
    scanFailed,
    setHistory,
    deleteHistoryItem,
    deleteMultipleHistoryItems,
    clearHistory,
    clearCurrentResult,
} from '@/store/slices/scanSlice';
import { ScanResult, ScanHistoryItem } from '../src/types';

const initialState = {
    isScanning: false,
    currentResult: null as ScanResult | null,
    history: [] as ScanHistoryItem[],
    error: null as string | null,
};

const mockResult: ScanResult = {
    id: 'test_1',
    timestamp: 1000,
    imageUri: 'file:///test.jpg',
    average: [{ type: 'papule', label: 'Papule', percent: 0.75 }],
    details: [
        {
            box: { x: 10, y: 10, width: 50, height: 50, confidence: 0.9 },
            classifications: [{ type: 'papule', label: 'Papule', percent: 0.75 }],
        },
    ],
};

const mockHistoryItem: ScanHistoryItem = {
    id: 'test_1',
    timestamp: 1000,
    topAcneType: 'papule',
    topAcnePercent: 0.75,
    totalDetections: 1,
};

describe('scanSlice', () => {
    it('returns initial state', () => {
        const state = scanReducer(undefined, { type: 'unknown' });
        expect(state.isScanning).toBe(false);
        expect(state.currentResult).toBeNull();
        expect(state.history).toEqual([]);
        expect(state.error).toBeNull();
    });

    it('startScan sets isScanning and clears error', () => {
        const prev = { ...initialState, error: 'previous error' };
        const state = scanReducer(prev, startScan());
        expect(state.isScanning).toBe(true);
        expect(state.error).toBeNull();
    });

    it('scanSuccess stores result and stops scanning', () => {
        const prev = { ...initialState, isScanning: true };
        const state = scanReducer(prev, scanSuccess(mockResult));
        expect(state.isScanning).toBe(false);
        expect(state.currentResult).toEqual(mockResult);
    });

    it('scanFailed stores error and stops scanning', () => {
        const prev = { ...initialState, isScanning: true };
        const state = scanReducer(prev, scanFailed('Some error'));
        expect(state.isScanning).toBe(false);
        expect(state.error).toBe('Some error');
        expect(state.currentResult).toBeNull();
    });

    it('setHistory replaces history array', () => {
        const state = scanReducer(initialState, setHistory([mockHistoryItem]));
        expect(state.history).toEqual([mockHistoryItem]);
    });

    it('deleteHistoryItem removes item by id', () => {
        const prev = { ...initialState, history: [mockHistoryItem] };
        const state = scanReducer(prev, deleteHistoryItem('test_1'));
        expect(state.history).toHaveLength(0);
    });

    it('deleteHistoryItem does nothing for unknown id', () => {
        const prev = { ...initialState, history: [mockHistoryItem] };
        const state = scanReducer(prev, deleteHistoryItem('nonexistent'));
        expect(state.history).toHaveLength(1);
    });

    it('deleteMultipleHistoryItems removes multiple by ids', () => {
        const item2 = { ...mockHistoryItem, id: 'test_2' };
        const prev = { ...initialState, history: [mockHistoryItem, item2] };
        const state = scanReducer(
            prev,
            deleteMultipleHistoryItems(['test_1', 'test_2']),
        );
        expect(state.history).toHaveLength(0);
    });

    it('clearHistory resets history to empty', () => {
        const prev = { ...initialState, history: [mockHistoryItem] };
        const state = scanReducer(prev, clearHistory());
        expect(state.history).toEqual([]);
    });

    it('clearCurrentResult nullifies current result', () => {
        const prev = { ...initialState, currentResult: mockResult };
        const state = scanReducer(prev, clearCurrentResult());
        expect(state.currentResult).toBeNull();
    });
});
