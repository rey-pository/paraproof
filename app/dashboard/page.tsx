'use client';

import React from 'react';
import Link from 'next/link';
import { JetBrains_Mono } from 'next/font/google';
import { useAccount, useBalance } from 'wagmi';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { getDeployHistory, type DeployRecord } from '../lib/deployHistory';
import { getAnalysisHistory, type AnalysisRecord } from '../lib/analysisHistory';
import AnalysisPanel from '../components/AnalysisPanel';

const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '700'] });

const EXPLORER_BASE = 'https://testnet.monadexplorer.com';

function truncate(hex: string) {
  return `${hex.slice(0, 6)}…${hex.slice(-4)}`;
}

function formatWhen(ts: number) {
  return new Date(ts).toLocaleString();
}

function IconExternal() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
      <path d="M6.5 3.5H3.5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M9.5 2.5h4v4M13.5 2.5L7 9" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function DashboardPage() {
  const { address, isConnected, chain } = useAccount();
  const { data: balance } = useBalance({ address });
  const history: DeployRecord[] = address ? getDeployHistory(address) : [];
  const analyses: AnalysisRecord[] = getAnalysisHistory();

  return (
    <main className={`${jetbrainsMono.className} min-h-screen w-full flex flex-col bg-[#0a0c10] text-[#d7dce1] text-[13px]`}>
      <header className="h-11 shrink-0 flex items-center justify-between px-3 border-b border-[#1e222a] bg-[#12151b]">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5 mr-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#f85149]/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#e3b341]/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#3fb950]/70" />
          </div>
          <Link href="/" className="text-[#6b7280] hover:text-[#d7dce1]">paraproof</Link>
          <span className="text-[#3a3f47]">/</span>
          <span className="text-[#d7dce1]">dashboard</span>
        </div>
        <ConnectButton showBalance={false} />
      </header>

      <div className="flex-1 flex flex-col items-center px-4 py-10">
        <div className="w-full max-w-6xl space-y-6">
          {!isConnected || !address ? (
            <div className="flex flex-col items-center gap-4 py-24 text-center">
              <p className="text-[#8b93a1]">Connect a wallet to view your dashboard.</p>
              <ConnectButton />
              <Link href="/ide" className="text-[12px] text-[#6b7280] hover:text-[#d7dce1] underline underline-offset-2">
                back to IDE
              </Link>
            </div>
          ) : (
            <>
              <section className="rounded-md border border-[#1e222a] bg-[#0d1015] p-4">
                <div className="text-[10px] tracking-wider text-[#565d68] uppercase mb-3">Wallet</div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-[10px] tracking-wider text-[#565d68] uppercase mb-1">Address</div>
                    <div className="text-[13px]">{truncate(address)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] tracking-wider text-[#565d68] uppercase mb-1">Network</div>
                    <div className="flex items-center gap-2 text-[13px]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#836ef9]" />
                      {chain?.name ?? 'unknown'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] tracking-wider text-[#565d68] uppercase mb-1">Balance</div>
                    <div className="text-[13px]">
                      {balance ? `${Number(balance.formatted).toFixed(4)} ${balance.symbol}` : '—'}
                    </div>
                  </div>
                </div>
              </section>

              <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
                <section className="rounded-md border border-[#1e222a] bg-[#0d1015] p-4">
                  <div className="text-[10px] tracking-wider text-[#565d68] uppercase mb-3">Contract Analysis</div>
                  {analyses.length === 0 ? (
                    <p className="text-[#565d68] text-[12px]">no analysis run yet — click &quot;Get Score&quot; in the IDE</p>
                  ) : (
                    <div className="space-y-4">
                      <div>
                        <div className="text-[11px] text-[#8b93a1] mb-2">
                          {analyses[0].path} · {formatWhen(analyses[0].analyzedAt)}
                        </div>
                        <AnalysisPanel result={analyses[0].result} />
                      </div>
                      {analyses.length > 1 && (
                        <div className="space-y-1.5 pt-1 border-t border-[#1e222a]">
                          <div className="text-[10px] tracking-wider text-[#565d68] uppercase mb-1 mt-3">Previous runs</div>
                          {analyses.slice(1).map((a, i) => (
                            <div
                              key={i}
                              className="flex items-center justify-between gap-3 text-[11px] px-2.5 py-1.5 rounded-md border border-[#1e222a] bg-[#0a0c10]"
                            >
                              <span className="text-[#d7dce1] truncate">{a.path}</span>
                              <span className="text-[#565d68] shrink-0">{formatWhen(a.analyzedAt)}</span>
                              <span className="text-[#8b93a1] shrink-0">{a.result.verdict.replace('_', ' ')}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </section>

                <aside className="rounded-md border border-[#1e222a] bg-[#0d1015] p-4">
                  <div className="text-[10px] tracking-wider text-[#565d68] uppercase mb-3">Deploy History</div>
                  {history.length === 0 ? (
                    <p className="text-[#565d68] text-[12px]">no contracts deployed from this wallet yet</p>
                  ) : (
                    <div className="space-y-2">
                      {history.map((r) => (
                        <div
                          key={r.txHash}
                          className="flex flex-col gap-1.5 px-3 py-2 rounded-md border border-[#1e222a] bg-[#0a0c10]"
                        >
                          <div className="min-w-0">
                            <div className="text-[12px] text-[#d7dce1] truncate">{r.entryPoint}</div>
                            <div className="text-[11px] text-[#565d68]">{formatWhen(r.deployedAt)}</div>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[12px]">
                            <span className="text-[#8b93a1]">{truncate(r.contractAddress)}</span>
                            <a
                              href={`${EXPLORER_BASE}/address/${r.contractAddress}`}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center gap-1 text-[#836ef9] hover:text-[#9483fb] shrink-0"
                            >
                              explorer <IconExternal />
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </aside>
              </div>

              <div className="text-center">
                <Link href="/ide" className="text-[12px] text-[#6b7280] hover:text-[#d7dce1] underline underline-offset-2">
                  back to IDE
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
