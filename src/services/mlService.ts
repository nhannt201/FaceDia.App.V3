/**
 * Offline ML inference service for acne detection.
 *
 * Calls the AcneModelModule Kotlin native module which runs:
 * - YOLO ONNX detection (640x640 letterbox, NMS)
 * - ResNet50 TFLite classification (128x128 Caffe-style preprocessing)
 *
 * Debug: scan model plain files loaded directly from app assets (android/app/src/main/assets/models/).
 * Release: scan + chat models are delivered via PAD on-demand packs,
 *          then decrypted into filesDir during LoadingScreen bootstrap.
 */
import { NativeModules, Platform } from 'react-native';
import { ClassificationResult, DetectionDetail, BoundingBox } from '@/types';

const { AcneModelModule } = NativeModules;

const CLASSIFICATION_LABEL_DISPLAY: Record<string, string> = {
  comedone: 'Comedone',
  blackhead: 'Blackhead',
  whitehead: 'Whitehead',
  nodule: 'Nodule',
  pustule: 'Pustule',
  cyst: 'Cystic Acne',
  skinTag: 'Skin Tag',
  acne: 'Acne Vulgaris',
};

const DEFAULT_MIN_CLASSIFICATION_SCORE = 0.18;

/**
 * Map detection confidence threshold to an appropriate NMS IoU threshold.
 * Lower confidence → more candidates → slightly more aggressive NMS to reduce duplicates.
 */
function getIouThreshold(confThreshold: number): number {
  if (confThreshold <= 0.12) return 0.4;
  if (confThreshold <= 0.2) return 0.43;
  if (confThreshold <= 0.3) return 0.45;
  return 0.5;
}

let modelsLoaded = false;

export async function initModels(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    modelsLoaded = false;
    return false;
  }
  try {
    const loaded: boolean = await AcneModelModule.loadModels();
    modelsLoaded = loaded;
    return loaded;
  } catch {
    modelsLoaded = false;
    return false;
  }
}

export function areModelsLoaded(): boolean {
  return modelsLoaded;
}

/**
 * Non-Maximum Suppression (kept for unit-testable pure logic).
 */
export function nms(boxes: BoundingBox[], iouThreshold: number): BoundingBox[] {
  if (boxes.length === 0) return [];
  const sorted = [...boxes].sort((a, b) => b.confidence - a.confidence);
  const selected: BoundingBox[] = [];
  const suppressed = new Set<number>();

  for (let i = 0; i < sorted.length; i++) {
    if (suppressed.has(i)) continue;
    selected.push(sorted[i]);
    for (let j = i + 1; j < sorted.length; j++) {
      if (suppressed.has(j)) continue;
      if (computeIoU(sorted[i], sorted[j]) > iouThreshold) {
        suppressed.add(j);
      }
    }
  }
  return selected;
}

export function computeIoU(a: BoundingBox, b: BoundingBox): number {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);
  const intersection = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const areaA = a.width * a.height;
  const areaB = b.width * b.height;
  const union = areaA + areaB - intersection;
  return union > 0 ? intersection / union : 0;
}

/**
 * Run the full detection + classification pipeline via native module.
 */
export async function runInference(
  imageUri: string,
  sensitivity: number = DEFAULT_MIN_CLASSIFICATION_SCORE,
): Promise<{
  average: ClassificationResult[];
  details: DetectionDetail[];
}> {
  if (!modelsLoaded) {
    await initModels();
  }

  if (Platform.OS !== 'android' || !AcneModelModule) {
    throw new Error('ML inference is only supported on Android');
  }

  // Native module returns JSON string with {details, average}
  const iouThreshold = getIouThreshold(sensitivity);
  const resultJson: string = await AcneModelModule.runInference(
    imageUri,
    sensitivity,
    iouThreshold,
  );
  const raw = JSON.parse(resultJson) as {
    details: Array<{
      box: { x: number; y: number; w: number; h: number; conf: number };
      classifications: Array<{ type: string; percent: number }>;
    }>;
  };

  // Filter detections by sensitivity (minimum detection confidence threshold)
  const details: DetectionDetail[] = raw.details
    .filter(d => d.box.conf >= sensitivity)
    .map(d => ({
      box: {
        x: d.box.x,
        y: d.box.y,
        width: d.box.w,
        height: d.box.h,
        confidence: d.box.conf,
      },
      classifications: d.classifications
        .filter(c => c.percent >= sensitivity)
        .map(c => ({
          type: c.type,
          label: CLASSIFICATION_LABEL_DISPLAY[c.type] || c.type,
          percent: Math.round(c.percent * 100) / 100,
        })),
    }));

  // Aggregate average across all boxes
  const allScores: Record<string, number[]> = {};
  for (const d of details) {
    for (const c of d.classifications) {
      if (!allScores[c.type]) allScores[c.type] = [];
      allScores[c.type].push(c.percent);
    }
  }

  const average: ClassificationResult[] = Object.entries(allScores)
    .map(([type, percents]) => ({
      type,
      label: CLASSIFICATION_LABEL_DISPLAY[type] || type,
      percent:
        Math.round(
          (percents.reduce((a, b) => a + b, 0) / percents.length) * 100,
        ) / 100,
    }))
    .filter(c => c.percent >= sensitivity)
    .sort((a, b) => b.percent - a.percent);

  return { average, details };
}

export function generateScanId(): string {
  return `scan_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
}
