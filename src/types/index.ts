// Acne detection result types
export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
}

export interface ClassificationResult {
  type: string;
  label: string;
  percent: number;
}

export interface DetectionDetail {
  box: BoundingBox;
  classifications: ClassificationResult[];
}

export interface ScanResult {
  id: string;
  timestamp: number;
  imageUri: string;
  thumbnailUri?: string;
  average: ClassificationResult[];
  details: DetectionDetail[];
}

export interface ScanHistoryItem {
  id: string;
  timestamp: number;
  thumbnailUri?: string;
  topAcneType: string;
  topAcnePercent: number;
  totalDetections: number;
}

// Acne info
export interface AcneTypeInfo {
  key: string;
  label: string;
  causes: string[];
  solutions: string[];
}

// ML Model types
export interface ModelConfig {
  detectionModelPath: string;
  classificationModelPath: string;
  detectionInputSize: number;
  classificationInputSize: number;
  confidenceThreshold: number;
  iouThreshold: number;
}

// App settings
export type ThemeMode = 'light' | 'dark' | 'system';
/** acnoryx_08b = Q4_K_M (default, ~530 MB)
 *  acnoryx_08b_air = IQ4_XS (small, ~430 MB)
 *  acnoryx_08b_q8  = Q8_0  (quality, ~870 MB)
 */
export type ChatModelSize = 'acnoryx_08b' | 'acnoryx_08b_air' | 'acnoryx_08b_q8';
export type SensitivityPreset =
  | 'ultraSensitive'
  | 'sensitive'
  | 'balanced'
  | 'accurate';
export type ResponseQuality = 'fast' | 'balanced' | 'quality';

export interface AppSettings {
  language: 'en' | 'vi';
  disclaimerAccepted: boolean;
  themeMode: ThemeMode;
  sensitivity: number; // detection confidence threshold: 0.10 | 0.18 | 0.25 | 0.40, default 0.18
  chatModel: ChatModelSize;
  aiEvalEnabled: boolean; // advanced: AI evaluates tapped acne zone in results
  responseQuality: ResponseQuality; // LLM response quality preset
  reasoningEnabled: boolean; // enable step-by-step reasoning in LLM output
}
