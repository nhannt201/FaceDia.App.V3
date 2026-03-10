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
export type ChatModelSize = 'qwen3_06b' | 'qwen3_5_08b' | 'qwen3_5_2b';
export type SensitivityPreset = 'sensitive' | 'balanced' | 'accurate';
export type ResponseQuality = 'fast' | 'balanced' | 'quality';

export interface AppSettings {
  language: 'en' | 'vi';
  disclaimerAccepted: boolean;
  themeMode: ThemeMode;
  sensitivity: number; // 0.01 - 0.50, default 0.05
  chatModel: ChatModelSize;
  autoDownloadDone: boolean; // true after first auto-download completes/started
  aiEvalEnabled: boolean; // advanced: AI evaluates tapped acne zone in results
  verifyAiResponse: boolean; // optionally verify and retry wrong-language AI output
  responseQuality: ResponseQuality; // LLM response quality preset
}
