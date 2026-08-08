'use client';

import React from 'react';
import type { MonadAnalysisResponse, ConflictSeverity, IssueSeverity } from '../lib/monadApi';
import { getVerdictTier } from '../lib/monadApi';

function IconX() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
      <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function IconCheck() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
      <path d="M13.5 4.5l-6.4 7L2.5 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconAlert() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
      <path d="M8 1.5l7 12.5H1L8 1.5z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M8 6.5v3.5M8 12h.01" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function IconDot() {
  return (
    <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
      <circle cx="4" cy="4" r="4" fill="currentColor" />
    </svg>
  );
}

// mirrors AnalysisPanel's TIER_META colors so verdict styling matches across the app
const TIER_META: Record<
  string,
  { label: string; badgeClass: string; icon: React.ReactNode; footerMessage: string }
> = {
  ready: {
    label: 'Ready',
    badgeClass: 'bg-[#0f1a12] border-[#1e3a24] text-[#3fb950]',
    icon: <IconCheck />,
    footerMessage: 'Semua pengecekan lolos — siap untuk deploy.',
  },
  caution: {
    label: 'Caution',
    badgeClass: 'bg-[#1a1503] border-[#3a3212] text-[#e3b341]',
    icon: <IconAlert />,
    footerMessage: 'Kontrak valid, tapi ada storage conflict — cek matrix di atas sebelum deploy.',
  },
  failed: {
    label: 'Not Ready',
    badgeClass: 'bg-[#2b1416] border-[#4a1c1f] text-[#f85149]',
    icon: <IconX />,
    footerMessage: 'Perbaiki issue di atas sebelum bisa deploy.',
  },
  neutral: {
    label: 'Unknown',
    badgeClass: 'bg-[#1c2128] border-[#2b3038] text-[#8b93a1]',
    icon: <IconDot />,
    footerMessage: 'Verdict tidak dikenali — cek hasil analisis secara manual sebelum deploy.',
  },
};

const SEVERITY_DOT: Record<IssueSeverity, string> = {
  ERROR: 'bg-[#f85149]',
  WARNING: 'bg-[#e3b341]',
  INFO: 'bg-[#6b7280]',
};

const SEVERITY_TEXT: Record<IssueSeverity, string> = {
  ERROR: 'text-[#f85149]',
  WARNING: 'text-[#e3b341]',
  INFO: 'text-[#8b93a1]',
};

const CONFLICT_META: Record<ConflictSeverity, { label: string; dotClass: string; textClass: string }> = {
  DEFINITE: { label: 'DEFINITE', dotClass: 'bg-[#f85149]', textClass: 'text-[#f85149]' },
  SYMBOLIC: { label: 'SYMBOLIC', dotClass: 'bg-[#e3b341]', textClass: 'text-[#e3b341]' },
  SAFE: { label: 'SAFE', dotClass: 'bg-[#3fb950]', textClass: 'text-[#3fb950]' },
};

function StatCard({ label, value, tone }: { label: string; value: number | string; tone?: string }) {
  return (
    <div className="flex-1 min-w-[110px] rounded-lg border border-[#1e222a] bg-[#0d1015] px-3 py-2.5">
      <div className="text-[10px] tracking-wider uppercase text-[#565d68]">{label}</div>
      <div className={`text-[20px] font-medium mt-0.5 ${tone ?? 'text-[#d7dce1]'}`}>{value}</div>
    </div>
  );
}

interface AnalysisReportModalProps {
  path: string;
  result: MonadAnalysisResponse;
  onClose: () => void;
  onDeploy?: () => void;
}

export default function AnalysisReportModal({ path, result, onClose, onDeploy }: AnalysisReportModalProps) {
  const tier = getVerdictTier(result);
  const meta = TIER_META[tier] ?? TIER_META.neutral;
  const { anchorChecks, errors, warnings, infos, issues } = result.portability;
  const { definiteConflicts, symbolicConflicts, safeConflicts, matrix } = result.parallelization;
  const canDeploy = tier === 'ready' || tier === 'caution';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-[720px] max-w-[92vw] max-h-[86vh] flex flex-col rounded-xl border border-[#1e222a] bg-[#12151b] shadow-2xl overflow-hidden">
        {/* header */}
        <div className="shrink-0 flex items-start justify-between gap-3 px-5 py-4 border-b border-[#1e222a]">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border ${meta.badgeClass}`}>
                {meta.icon}
                {result.verdict.replace(/_/g, ' ')}
              </span>
              <span className="text-[#d7dce1] text-[14px] font-medium truncate">{result.contractName}</span>
            </div>
            <div className="mt-1 text-[11px] text-[#565d68] truncate">
              {path} · {new Date(result.timestamp).toLocaleString()}
            </div>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 p-1.5 rounded-md text-[#8b93a1] hover:text-[#d7dce1] hover:bg-[#1c2128]"
          >
            <IconX />
          </button>
        </div>

        {/* body */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden px-5 py-4 space-y-6 text-[13px]">
          {/* recommendation */}
          <div className="rounded-lg border border-[#1e222a] bg-[#0d1015] px-3 py-2.5 text-[#d7dce1]">
            {result.recommendation}
          </div>

          {/* portability summary */}
          <section>
            <h3 className="text-[10px] tracking-wider uppercase text-[#565d68] mb-2">Portability — Anchor Checks</h3>
            <div className="flex gap-2 flex-wrap mb-3">
              <StatCard
                label="Passed"
                value={`${anchorChecks.passed}/${anchorChecks.total}`}
                tone={anchorChecks.failed > 0 ? 'text-[#f85149]' : 'text-[#3fb950]'}
              />
              <StatCard label="Errors" value={errors} tone={errors > 0 ? 'text-[#f85149]' : undefined} />
              <StatCard label="Warnings" value={warnings} tone={warnings > 0 ? 'text-[#e3b341]' : undefined} />
              <StatCard label="Infos" value={infos} />
            </div>

            {issues.length === 0 ? (
              <p className="text-[#565d68] text-[12px]">Tidak ada issue terdeteksi.</p>
            ) : (
              <div className="space-y-1.5">
                {issues.map((f, i) => {
                  const severity = f.severity as IssueSeverity;
                  return (
                    <div
                      key={`${f.category}-${i}`}
                      className="flex items-start gap-2 rounded-md border border-[#1e222a] bg-[#0d1015] px-2.5 py-2"
                    >
                      <span className={`mt-1 w-1.5 h-1.5 rounded-full shrink-0 ${SEVERITY_DOT[severity] ?? 'bg-[#6b7280]'}`} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[#d7dce1]">{f.category}</span>
                          <span className={`text-[10px] uppercase tracking-wide ${SEVERITY_TEXT[severity] ?? 'text-[#8b93a1]'}`}>
                            {f.severity}
                          </span>
                          {!f.isAnchor && <span className="text-[10px] text-[#565d68]">informational</span>}
                          {f.line != null && <span className="text-[#565d68] text-[11px]">line {f.line}</span>}
                        </div>
                        <div className="text-[#8b93a1] mt-0.5">{f.message}</div>
                        {f.recommendation && (
                          <div className="text-[#565d68] mt-0.5">→ {f.recommendation}</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* parallelization */}
          <section>
            <h3 className="text-[10px] tracking-wider uppercase text-[#565d68] mb-2">Parallelization</h3>
            <div className="flex gap-2 flex-wrap mb-3">
              <StatCard label="Definite conflicts" value={definiteConflicts} tone={definiteConflicts > 0 ? 'text-[#f85149]' : 'text-[#3fb950]'} />
              <StatCard label="Symbolic conflicts" value={symbolicConflicts} tone={symbolicConflicts > 0 ? 'text-[#e3b341]' : undefined} />
              <StatCard label="Safe" value={safeConflicts} tone="text-[#3fb950]" />
            </div>

            {matrix.length === 0 ? (
              <p className="text-[#565d68] text-[12px]">Tidak ada pasangan fungsi yang dianalisis.</p>
            ) : (
              <div className="rounded-lg border border-[#1e222a] overflow-hidden">
                <table className="w-full text-[12px]">
                  <thead>
                    <tr className="bg-[#0d1015] text-[#565d68] text-left">
                      <th className="px-3 py-2 font-normal">Function 1</th>
                      <th className="px-3 py-2 font-normal">Function 2</th>
                      <th className="px-3 py-2 font-normal">Severity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {matrix.map((row, i) => {
                      const conflictMeta = CONFLICT_META[row.severity as ConflictSeverity] ?? {
                        label: row.severity.toUpperCase(),
                        dotClass: 'bg-[#6b7280]',
                        textClass: 'text-[#8b93a1]',
                      };
                      return (
                        <tr key={i} className="border-t border-[#1e222a]">
                          <td className="px-3 py-2 text-[#d7dce1]">{row.function1}</td>
                          <td className="px-3 py-2 text-[#d7dce1]">{row.function2}</td>
                          <td className="px-3 py-2">
                            <span className={`flex items-center gap-1.5 font-medium ${conflictMeta.textClass}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${conflictMeta.dotClass}`} />
                              {conflictMeta.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* footer */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-3.5 border-t border-[#1e222a] bg-[#0d1015]">
          <div className="text-[11px] text-[#565d68]">{meta.footerMessage}</div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded-md text-[12px] text-[#8b93a1] border border-[#1e222a] hover:text-[#d7dce1] hover:border-[#2b3038] transition-colors"
            >
              Close
            </button>
            <button
              onClick={onDeploy}
              disabled={!canDeploy}
              title={canDeploy ? undefined : 'Perbaiki error terlebih dahulu'}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-[12px] font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                tier === 'caution'
                  ? 'bg-[#e3b341] text-[#1a1503] hover:bg-[#f0c05a]'
                  : 'bg-[#3fb950] text-[#04180a] hover:bg-[#57d466]'
              }`}
            >
              <IconCheck />
              Deploy
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}