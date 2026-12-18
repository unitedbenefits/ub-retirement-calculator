export interface ReportSavePayload {
  intake: unknown;
  state: unknown;
  results: unknown;
  aiNarratives: unknown;
}

export interface ReportSaveProps {
  ready: boolean;
  maxWaitMs?: number;
  payload: () => ReportSavePayload;
}
