'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAccount, useConfig, useDeployContract, useDisconnect } from 'wagmi';
import { waitForTransactionReceipt } from 'wagmi/actions';
import { useConnectModal } from '@rainbow-me/rainbowkit';
import { addDeployRecord } from '../lib/deployHistory';
import type { MonadAnalysisResponse } from '../lib/monadApi';
import { compileContract, attestContract, AttestApiError } from '../lib/attestApi';

type DeployStatus = 'idle' | 'compiling' | 'awaiting-wallet' | 'confirming' | 'attesting' | 'deployed';

interface DeployedInfo {
  address: string;
  txHash: string;
  contractUrl?: string;
  explorerUrl?: string;
}

interface DeployPanelProps {
  entryPoint: string;
  sourceCode: string;
  analysis: MonadAnalysisResponse;
  onLog: (text: string, tone?: 'default' | 'success' | 'error' | 'muted') => void;
  onClose: () => void;
}

const RPC_URL = 'https://testnet-rpc.monad.xyz';
const EXPLORER_BASE = 'https://testnet.monadexplorer.com';

function truncate(hex: string) {
  return `${hex.slice(0, 6)}…${hex.slice(-4)}`;
}

function IconCopy() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
      <rect x="5.5" y="5.5" width="8" height="8" rx="1" stroke="currentColor" strokeWidth="1.3" />
      <path d="M2.5 10.5v-7a1 1 0 0 1 1-1h7" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}
function IconExternal() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
      <path d="M6.5 3.5H3.5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M9.5 2.5h4v4M13.5 2.5L7 9" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function IconWallet() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
      <rect x="1.5" y="4" width="13" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
      <path d="M1.5 6.5h13" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="11.5" cy="9.5" r="1" fill="currentColor" />
    </svg>
  );
}
function IconSpinner() {
  return (
    <svg className="animate-spin" width="13" height="13" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      /* clipboard blocked — silently ignore */
    }
  }, [value]);

  return (
    <div>
      <div className="text-[10px] tracking-wider text-[#565d68] uppercase mb-1">{label}</div>
      <button
        onClick={copy}
        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-[#0d1015] border border-[#1e222a] hover:border-[#2b3038] text-left"
      >
        <span className="truncate text-[12px] text-[#d7dce1]">{truncate(value)}</span>
        <span className="shrink-0 text-[#565d68]">{copied ? '✓' : <IconCopy />}</span>
      </button>
    </div>
  );
}

const STATUS_LABEL: Record<DeployStatus, string> = {
  idle: 'Deploy to Monad',
  compiling: 'Compiling…',
  'awaiting-wallet': 'Confirm in wallet…',
  confirming: 'Confirming on-chain…',
  attesting: 'Attesting…',
  deployed: 'Deployed ✓ — redeploy',
};

const BUSY_STATUSES: DeployStatus[] = ['compiling', 'awaiting-wallet', 'confirming', 'attesting'];

export default function DeployPanel({ entryPoint, sourceCode, analysis, onLog, onClose }: DeployPanelProps) {
  const [status, setStatus] = useState<DeployStatus>('idle');
  const [info, setInfo] = useState<DeployedInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  const router = useRouter();
  const { address, isConnected } = useAccount();
  const { disconnect } = useDisconnect();
  const { openConnectModal } = useConnectModal();
  const pendingConnectRef = useRef(false);

  const config = useConfig();
  const { deployContractAsync } = useDeployContract();

  const handleConnectWallet = useCallback(() => {
    if (isConnected) {
      disconnect();
      onLog('wallet disconnected', 'muted');
      return;
    }
    pendingConnectRef.current = true;
    openConnectModal?.();
  }, [isConnected, disconnect, openConnectModal, onLog]);

  useEffect(() => {
    if (isConnected && address && pendingConnectRef.current) {
      pendingConnectRef.current = false;
      onLog(`wallet connected — ${truncate(address)}`, 'muted');
      router.push('/dashboard');
    }
  }, [isConnected, address, onLog, router]);

  const busy = BUSY_STATUSES.includes(status);

  const handleDeploy = useCallback(async () => {
    if (busy || !isConnected || !address) return;
    setError(null);
    const fileName = entryPoint.split('/').pop() || entryPoint;

    try {
      setStatus('compiling');
      onLog(`> compile ${entryPoint}`, 'default');
      const compileData = await compileContract(sourceCode, fileName);
      const { contractName, abi, bytecode, constructorInputs, deployedSize } = compileData.target;
      onLog(`compiled — ${contractName} (${deployedSize} bytes, solc ${compileData.solcVersion})`, 'muted');

      if (compileData.sizeCheck && !compileData.sizeCheck.withinMonadLimit) {
        throw new Error(`bytecode (${deployedSize}b) exceeds Monad's size limit`);
      }
      if (Array.isArray(constructorInputs) && constructorInputs.length > 0) {
        throw new Error('this contract has constructor arguments — not supported by this deploy flow yet');
      }

      setStatus('awaiting-wallet');
      onLog('confirm the deployment transaction in your wallet…', 'muted');
      const hash = await deployContractAsync({
        abi,
        bytecode,
        args: [],
        chainId: compileData.deploy?.chainId,
      });
      onLog(`tx broadcast — ${truncate(hash)}`, 'muted');

      setStatus('confirming');
      onLog('waiting for confirmation on Monad Testnet…', 'muted');
      const receipt = await waitForTransactionReceipt(config, { hash });
      const contractAddress = receipt.contractAddress;
      if (!contractAddress) {
        throw new Error('transaction confirmed but no contract address was returned');
      }
      onLog(`confirmed — contract at ${truncate(contractAddress)}`, 'muted');

      setStatus('attesting');
      onLog('recording attestation…', 'muted');
      const attestData = await attestContract(contractAddress, analysis);

      setInfo({
        address: attestData.address,
        txHash: attestData.txHash,
        contractUrl: attestData.contractUrl,
        explorerUrl: attestData.explorerUrl,
      });
      setStatus('deployed');
      onLog(`attested — ${truncate(attestData.address)} (gas used: ${attestData.gasUsed})`, 'success');

      addDeployRecord({
        contractAddress: attestData.address,
        txHash: attestData.txHash,
        entryPoint,
        deployer: address,
        deployedAt: Date.now(),
      });
    } catch (err) {
      setStatus('idle');
      const message =
        err instanceof AttestApiError || err instanceof Error ? err.message : 'deploy failed';
      setError(message);
      onLog(message, 'error');
    }
  }, [busy, isConnected, address, entryPoint, sourceCode, analysis, deployContractAsync, config, onLog]);

  return (
    <aside className="w-80 shrink-0 border-l border-[#1e222a] bg-[#0d1015] flex flex-col">
      <div className="h-11 shrink-0 flex items-center justify-between px-3 border-b border-[#1e222a]">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#3fb950]" />
          <span className="text-[12px] font-medium">Deploy</span>
        </div>
        <button onClick={onClose} className="text-[#565d68] hover:text-[#d7dce1] leading-none px-1">
          ✕
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#0f1a12] border border-[#1e3a24] text-[#3fb950] text-[12px]">
          <span>✓</span>
          <span>Mathematically proven safe — ready to deploy</span>
        </div>

        {error && (
          <div className="flex items-start gap-2 px-2.5 py-1.5 rounded-md bg-[#1c0f10] border border-[#4a1c1f] text-[#f85149] text-[12px]">
            <span>✕</span>
            <span className="min-w-0 break-words">{error}</span>
          </div>
        )}

        <div>
          <div className="text-[10px] tracking-wider text-[#565d68] uppercase mb-1">Network</div>
          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#0d1015] border border-[#1e222a]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#836ef9]" />
            <span className="text-[12px]">Monad Testnet</span>
          </div>
        </div>

        <CopyRow label="RPC URL" value={RPC_URL} />
        <CopyRow label="Entry Point" value={entryPoint} />

        <div>
          <div className="text-[10px] tracking-wider text-[#565d68] uppercase mb-1">Wallet</div>
          <button
            onClick={handleConnectWallet}
            className={`w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-[12px] border transition-colors ${
              isConnected
                ? 'border-[#1e3a24] bg-[#0f1a12] text-[#3fb950]'
                : 'border-[#1e222a] bg-[#0d1015] text-[#8b93a1] hover:text-[#d7dce1] hover:border-[#2b3038]'
            }`}
          >
            <IconWallet />
            {isConnected && address ? truncate(address) : 'Connect Wallet'}
          </button>
        </div>

        <button
          onClick={handleDeploy}
          disabled={busy || !isConnected}
          title={!isConnected ? 'Connect a wallet to deploy' : undefined}
          className={`w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-[12px] font-medium transition-colors ${
            status === 'deployed'
              ? 'bg-[#0f1a12] text-[#3fb950] border border-[#1e3a24]'
              : 'bg-[#836ef9] text-[#0a0c10] hover:bg-[#9483fb] disabled:opacity-50'
          }`}
        >
          {busy && <IconSpinner />}
          {!isConnected ? 'Connect wallet to deploy' : STATUS_LABEL[status]}
        </button>

        {info && (
          <div className="space-y-3 pt-1 border-t border-[#1e222a]">
            <CopyRow label="Contract Address" value={info.address} />
            <CopyRow label="Tx Hash" value={info.txHash} />

            <a
              href={info.contractUrl ?? `${EXPLORER_BASE}/address/${info.address}`}
              target="_blank"
              rel="noreferrer"
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-[12px] bg-[#12151b] border border-[#1e222a] text-[#d7dce1] hover:border-[#2b3038]"
            >git
              View on Monad Explorer
              <IconExternal />
            </a>
          </div>
        )}
      </div>
    </aside>
  );
}