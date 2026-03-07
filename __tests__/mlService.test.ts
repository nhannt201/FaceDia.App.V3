import { nms, computeIoU, generateScanId } from '@/services/mlService';
import { BoundingBox } from '@/types';

describe('computeIoU', () => {
    it('returns 1 for identical boxes', () => {
        const box: BoundingBox = { x: 0, y: 0, width: 10, height: 10, confidence: 1 };
        expect(computeIoU(box, box)).toBe(1);
    });

    it('returns 0 for non-overlapping boxes', () => {
        const a: BoundingBox = { x: 0, y: 0, width: 10, height: 10, confidence: 1 };
        const b: BoundingBox = { x: 20, y: 20, width: 10, height: 10, confidence: 1 };
        expect(computeIoU(a, b)).toBe(0);
    });

    it('computes partial overlap correctly', () => {
        const a: BoundingBox = { x: 0, y: 0, width: 10, height: 10, confidence: 1 };
        const b: BoundingBox = { x: 5, y: 5, width: 10, height: 10, confidence: 1 };
        // intersection: 5*5 = 25, union: 100 + 100 - 25 = 175
        expect(computeIoU(a, b)).toBeCloseTo(25 / 175, 5);
    });

    it('handles zero-area boxes', () => {
        const a: BoundingBox = { x: 0, y: 0, width: 0, height: 0, confidence: 1 };
        const b: BoundingBox = { x: 0, y: 0, width: 10, height: 10, confidence: 1 };
        expect(computeIoU(a, b)).toBe(0);
    });

    it('handles one box fully inside another', () => {
        const a: BoundingBox = { x: 0, y: 0, width: 20, height: 20, confidence: 1 };
        const b: BoundingBox = { x: 5, y: 5, width: 5, height: 5, confidence: 1 };
        // intersection = 25, union = 400 + 25 - 25 = 400
        expect(computeIoU(a, b)).toBeCloseTo(25 / 400, 5);
    });
});

describe('nms', () => {
    it('returns empty for empty input', () => {
        expect(nms([], 0.5)).toEqual([]);
    });

    it('returns single box unchanged', () => {
        const box: BoundingBox = {
            x: 0,
            y: 0,
            width: 10,
            height: 10,
            confidence: 0.9,
        };
        expect(nms([box], 0.5)).toEqual([box]);
    });

    it('keeps non-overlapping boxes', () => {
        const boxes: BoundingBox[] = [
            { x: 0, y: 0, width: 10, height: 10, confidence: 0.9 },
            { x: 50, y: 50, width: 10, height: 10, confidence: 0.8 },
        ];
        expect(nms(boxes, 0.5)).toHaveLength(2);
    });

    it('suppresses overlapping boxes with lower confidence', () => {
        const boxes: BoundingBox[] = [
            { x: 0, y: 0, width: 10, height: 10, confidence: 0.9 },
            { x: 1, y: 1, width: 10, height: 10, confidence: 0.7 },
        ];
        const result = nms(boxes, 0.3);
        expect(result).toHaveLength(1);
        expect(result[0].confidence).toBe(0.9);
    });

    it('selects highest confidence first', () => {
        const boxes: BoundingBox[] = [
            { x: 0, y: 0, width: 10, height: 10, confidence: 0.5 },
            { x: 50, y: 50, width: 10, height: 10, confidence: 0.9 },
            { x: 100, y: 100, width: 10, height: 10, confidence: 0.7 },
        ];
        const result = nms(boxes, 0.5);
        expect(result[0].confidence).toBe(0.9);
    });
});

describe('generateScanId', () => {
    it('produces unique IDs', () => {
        const ids = new Set(Array.from({ length: 50 }, () => generateScanId()));
        expect(ids.size).toBe(50);
    });

    it('starts with scan_ prefix', () => {
        expect(generateScanId()).toMatch(/^scan_/);
    });

    it('contains timestamp component', () => {
        const before = Date.now();
        const id = generateScanId();
        const after = Date.now();
        const parts = id.split('_');
        const ts = parseInt(parts[1], 10);
        expect(ts).toBeGreaterThanOrEqual(before);
        expect(ts).toBeLessThanOrEqual(after);
    });
});
