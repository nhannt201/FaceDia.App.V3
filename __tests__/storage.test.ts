import AsyncStorage from '@react-native-async-storage/async-storage';
import { scanStorage, settingsStorage } from '@/services/storage';
import { ScanResult } from '@/types';

// Access internal store from mock
const getStore = () => (AsyncStorage as any)._store as Record<string, string>;

beforeEach(() => {
    const store = getStore();
    Object.keys(store).forEach(k => delete store[k]);
    jest.clearAllMocks();
});

const makeScanResult = (id: string, timestamp = Date.now()): ScanResult => ({
    id,
    timestamp,
    imageUri: `file:///img_${id}.jpg`,
    average: [{ type: 'papule', label: 'Papule', percent: 0.7 }],
    details: [
        {
            box: { x: 0, y: 0, width: 50, height: 50, confidence: 0.9 },
            classifications: [{ type: 'papule', label: 'Papule', percent: 0.7 }],
        },
    ],
});

describe('scanStorage', () => {
    it('saves and retrieves a scan result', async () => {
        const result = makeScanResult('s1', 1000);
        await scanStorage.saveResult(result);

        const retrieved = await scanStorage.getResult('s1');
        expect(retrieved).toEqual(result);
    });

    it('retrieves history after save', async () => {
        const result = makeScanResult('s1', 1000);
        await scanStorage.saveResult(result);

        const history = await scanStorage.getHistory();
        expect(history).toHaveLength(1);
        expect(history[0].id).toBe('s1');
        expect(history[0].topAcneType).toBe('papule');
        expect(history[0].totalDetections).toBe(1);
    });

    it('returns null for non-existent result', async () => {
        const result = await scanStorage.getResult('nonexistent');
        expect(result).toBeNull();
    });

    it('returns empty history when no scans', async () => {
        const history = await scanStorage.getHistory();
        expect(history).toEqual([]);
    });

    it('deletes a scan result by id', async () => {
        const r1 = makeScanResult('s1', 1000);
        const r2 = makeScanResult('s2', 2000);
        await scanStorage.saveResult(r1);
        await scanStorage.saveResult(r2);

        await scanStorage.deleteResult('s1');

        const result = await scanStorage.getResult('s1');
        expect(result).toBeNull();

        const history = await scanStorage.getHistory();
        expect(history).toHaveLength(1);
        expect(history[0].id).toBe('s2');
    });

    it('clearAll empties history and results', async () => {
        await scanStorage.saveResult(makeScanResult('s1'));
        await scanStorage.clearAll();

        const history = await scanStorage.getHistory();
        expect(history).toEqual([]);
        const result = await scanStorage.getResult('s1');
        expect(result).toBeNull();
    });
});

describe('settingsStorage', () => {
    it('returns default value when key not set', async () => {
        const val = await settingsStorage.get('theme', 'dark');
        expect(val).toBe('dark');
    });

    it('saves and retrieves a value', async () => {
        await settingsStorage.set('lang', 'vi');
        const val = await settingsStorage.get('lang', 'en');
        expect(val).toBe('vi');
    });

    it('saves and retrieves objects', async () => {
        const obj = { nested: { a: 1 }, arr: [1, 2, 3] };
        await settingsStorage.set('complex', obj);
        const val = await settingsStorage.get('complex', null);
        expect(val).toEqual(obj);
    });

    it('clearAll removes all settings keys', async () => {
        await settingsStorage.set('a', 1);
        await settingsStorage.set('b', 2);
        await settingsStorage.clearAll();

        const a = await settingsStorage.get('a', null);
        const b = await settingsStorage.get('b', null);
        expect(a).toBeNull();
        expect(b).toBeNull();
    });
});
