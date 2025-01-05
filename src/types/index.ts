export type DiagnosisRecord = {
  id: string;
  date: string;
  time: string;
  acneAreas: number;
  severity: 'high' | 'medium' | 'low' | 'none';
};
