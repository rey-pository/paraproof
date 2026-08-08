export interface DeployRecord {
  contractAddress: string;
  txHash: string;
  entryPoint: string;
  deployer: string;
  deployedAt: number;
}

const STORAGE_KEY = 'paraproof:deploys';

function readAll(): DeployRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as DeployRecord[]) : [];
  } catch {
    return [];
  }
}

export function addDeployRecord(record: DeployRecord) {
  if (typeof window === 'undefined') return;
  const all = readAll();
  all.unshift(record);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all.slice(0, 50)));
}

export function getDeployHistory(deployer: string): DeployRecord[] {
  return readAll().filter((r) => r.deployer.toLowerCase() === deployer.toLowerCase());
}
