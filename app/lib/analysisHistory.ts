import type { MonadAnalysisResponse } from './monadApi';

export interface AnalysisRecord {
  path: string;
  analyzedAt: number;
  result: MonadAnalysisResponse;
}

const STORAGE_KEY = 'paraproof:analyses:v2';

function readAll(): AnalysisRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AnalysisRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveAnalysisRecord(record: AnalysisRecord) {
  if (typeof window === 'undefined') return;
  const all = readAll();
  all.unshift(record);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all.slice(0, 20)));
}

export function getAnalysisHistory(): AnalysisRecord[] {
  return readAll();
}
