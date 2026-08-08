import type { Abi } from 'viem';
import type { MonadAnalysisResponse } from './monadApi';

const ATTEST_API_BASE = 'https://attest-api-production-65c9.up.railway.app';

export class AttestApiError extends Error {}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${ATTEST_API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new AttestApiError(`Could not reach the attest API (${path}) — check your connection.`);
  }

  let json: unknown;
  try {
    json = await res.json();
  } catch {
    throw new AttestApiError(`Attest API returned an invalid response (HTTP ${res.status}) for ${path}.`);
  }

  // backend errors come in two shapes seen so far:
  //   nested: { error: { code, message } }   e.g. { code: "INVALID_FIELD", message: "jobId is required" }
  //   flat:   { success: false, message }  or  { success: false, error }
  if (!res.ok) {
    const nested = json as { error?: { code?: string; message?: string } } | null;
    const flat = json as { message?: string; error?: string } | null;
    const message =
      nested?.error?.message ??
      (typeof flat?.error === 'string' ? flat.error : undefined) ??
      flat?.message ??
      `Attest API returned HTTP ${res.status} for ${path}.`;
    throw new AttestApiError(message);
  }

  const flatOk = json as { success?: boolean; message?: string; error?: string } | null;
  if (flatOk?.success === false) {
    throw new AttestApiError(flatOk.message ?? flatOk.error ?? `Attest API rejected the request for ${path}.`);
  }

  return json as T;
}

export interface CompileTarget {
  contractName: string;
  file: string;
  abi: Abi;
  bytecode: `0x${string}`;
  constructorInputs: unknown[];
  deployedSize: number;
}

export interface CompileResponse {
  success: boolean;
  solcVersion: string;
  optimizerRuns: number;
  target: CompileTarget;
  deploy: { chainId: number; chain: string; note: string };
  sizeCheck: {
    deployedSize: number;
    monadLimit: number;
    ethereumLimit: number;
    withinMonadLimit: boolean;
    wouldExceedEthereumLimit: boolean;
  };
  otherContracts: CompileTarget[];
  warnings: string[];
}

export function compileContract(sourceCode: string, fileName: string): Promise<CompileResponse> {
  return postJson<CompileResponse>('/api/compile', { sourceCode, fileName });
}

// Fields the caller can optionally override once the proof layer exists — everything else
// (jobId, checks*, conflicts, functionsAnalyzed) is derived server-side from `analysis`.
export interface AttestOnchainOverride {
  proof?: string;
  specHash?: string;
}

export interface AttestResponse {
  success: boolean;
  address: string;
  codeHash: string;
  registry: string;
  txHash: string;
  blockNumber: number;
  gasUsed: number;
  explorerUrl: string;
  contractUrl: string;
  recorded: {
    jobId: string;
    specHash: string;
    rulesetVersion: number;
    checksPassed: number;
    checksTotal: number;
    definiteConflicts: number;
    conditionalConflicts: number;
    functionsAnalyzed: number;
    proof: string;
  };
}

// IMPORTANT (per Ami):
// - Pass the *unmodified* /monad/analyze response as `analysis` — don't hand-build an
//   `onchain` block, the backend derives jobId/functionsAnalyzed/etc. from it.
// - `analysis` must be the exact object captured when the user clicked "Get Score", not a
//   fresh re-fetch — re-analyzing changes the timestamp, which changes the derived jobId,
//   and the on-chain record would stop pointing at what the user actually reviewed.
// - Only call this after `waitForTransactionReceipt` resolves. Attesting before the deploy
//   tx is confirmed means the contract isn't on-chain yet and the backend returns
//   NO_CODE_AT_ADDRESS.
export function attestContract(
  address: string,
  analysis: MonadAnalysisResponse,
  onchainOverride?: AttestOnchainOverride,
): Promise<AttestResponse> {
  const body: { address: string; analysis: MonadAnalysisResponse; onchain?: AttestOnchainOverride } = {
    address,
    analysis,
  };
  if (onchainOverride) {
    body.onchain = onchainOverride;
  }
  return postJson<AttestResponse>('/api/attest', body);
}