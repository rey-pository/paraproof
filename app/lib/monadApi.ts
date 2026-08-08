export type BackendVerdict = 'READY' | 'CAUTION' | 'NEEDS_REVIEW' | 'NOT_READY' | string;
export type IssueSeverity = 'ERROR' | 'WARNING' | 'INFO' | string;
export type ConflictSeverity = 'SAFE' | 'SYMBOLIC' | 'DEFINITE' | string;
export type VerdictTier = 'positive' | 'caution' | 'negative' | 'neutral';

export interface PortabilityIssue {
  severity: IssueSeverity;
  category: string;
  isAnchor: boolean;
  message: string;
  recommendation: string;
  line?: number;
}

export interface ConflictPair {
  function1: string;
  function2: string;
  severity: ConflictSeverity;
}

export interface MonadAnalysisResponse {
  success: boolean;
  contractName: string;
  timestamp: string;
  verdict: BackendVerdict;
  recommendation: string;
  portability: {
    anchorChecks: { total: number; passed: number; failed: number };
    errors: number;
    warnings: number;
    infos: number;
    issues: PortabilityIssue[];
  };
  parallelization: {
    definiteConflicts: number;
    symbolicConflicts: number;
    safeConflicts: number;
    matrix: ConflictPair[];
  };
}

// Classifies any verdict string the backend sends (present or future) into one of
// four tiers so the UI can render sensibly without an exhaustive switch statement.
export function classifyVerdict(verdict: string): VerdictTier {
  const v = verdict.toUpperCase();
  if (/(NOT[_-]?READY|FAIL|ERROR|BLOCK|REJECT|UNSAFE)/.test(v)) return 'negative';
  if (/(CAUTION|WARN|REVIEW|PARTIAL)/.test(v)) return 'caution';
  if (/(READY|PASS|OK|SAFE|SUCCESS|CLEAR)/.test(v)) return 'positive';
  return 'neutral';
}

export type DeployVerdictTier = 'ready' | 'caution' | 'failed' | 'neutral';

// Resolves the deploy-readiness tier for a response. A hard failure (explicit
// FAILED verdict, failed anchor checks, or reported errors) always wins over the
// verdict string, so CAUTION responses are never mistaken for a failure.
export function getVerdictTier(response: MonadAnalysisResponse): DeployVerdictTier {
  const v = response.verdict.toUpperCase();
  const hasFailure =
    v === 'FAILED' ||
    (response.portability?.anchorChecks?.failed ?? 0) > 0 ||
    (response.portability?.errors ?? 0) > 0;
  if (hasFailure) return 'failed';
  if (v === 'CAUTION') return 'caution';
  if (v === 'READY') return 'ready';

  const tier = classifyVerdict(response.verdict);
  if (tier === 'negative') return 'failed';
  if (tier === 'caution') return 'caution';
  if (tier === 'positive') return 'ready';
  return 'neutral';
}

const MONAD_ANALYZE_URL = 'https://analyze-be-v2-production.up.railway.app/monad/analyze';

export class MonadApiError extends Error {}

export async function analyzeContractOnMonad(sourceCode: string, fileName: string): Promise<MonadAnalysisResponse> {
  let res: Response;
  try {
    res = await fetch(MONAD_ANALYZE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceCode, fileName }),
    });
  } catch {
    throw new MonadApiError('Could not reach the analysis backend — check your connection.');
  }

  let body: unknown;
  try {
    body = await res.json();
  } catch {
    throw new MonadApiError(`Analysis backend returned an invalid response (HTTP ${res.status}).`);
  }

  if (!res.ok) {
    const message = (body as { message?: string; error?: string } | null)?.message
      ?? (body as { message?: string; error?: string } | null)?.error
      ?? `Analysis backend returned HTTP ${res.status}.`;
    throw new MonadApiError(message);
  }

  const result = body as MonadAnalysisResponse;
  if (!result.success) {
    throw new MonadApiError(result.recommendation || 'Analysis failed.');
  }
  return result;
}
