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
  id?: number;
}

export type DiagnosisStorage = {
  [refId: string]: DiagnosisRecord;
}