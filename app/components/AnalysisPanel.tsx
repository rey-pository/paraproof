'use client';

import React from 'react';
import type { MonadAnalysisResponse, ConflictSeverity, IssueSeverity } from '../lib/monadApi';
import { getVerdictTier } from '../lib/monadApi';

const TIER_META: Record<string, { icon: string; className: string }> = {
  ready: { icon: '✓', className: 'bg-[#0f1a12] border-[#1e3a24] text-[#3fb950]' },
  caution: { icon: '⚠', className: 'bg-[#1a1503] border-[#3a3212] text-[#e3b341]' },
  failed: { icon: '✕', className: 'bg-[#2b1416] border-[#4a1c1f] text-[#f85149]' },
  neutral: { icon: '•', className: 'bg-[#1c2128] border-[#2b3038] text-[#8b93a1]' },
};

const SEVERITY_DOT: Record<string, string> = {
  ERROR: 'bg-[#f85149]',
  WARNING: 'bg-[#e3b341]',
  INFO: 'bg-[#6b7280]',
};

const SEVERITY_TEXT: Record<string, string> = {
  ERROR: 'text-[#f85149]',
  WARNING: 'text-[#e3b341]',
  INFO: 'text-[#6b7280]',
};

const CONFLICT_META: Record<string, { label: string; className: string }> = {
  DEFINITE: { label: 'DEFINITE', className: 'text-[#f85149]' },
  SYMBOLIC: { label: 'SYMBOLIC', className: 'text-[#e3b341]' },
  SAFE: { label: 'SAFE', className: 'text-[#3fb950]' },
};

function Stat({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className="rounded-md border border-[#1e222a] bg-[#0d1015] px-2.5 py-2">
      <div className="text-[10px] tracking-wider text-[#565d68] uppercase mb-1 truncate">{label}</div>
      <div className={`text-[14px] font-medium ${className ?? 'text-[#d7dce1]'}`}>{value}</div>
    </div>
  );
}

function ConflictMatrixTable({ matrix }: { matrix: MonadAnalysisResponse['parallelization']['matrix'] }) {
  return (
    <div className="overflow-x-auto rounded-md border border-[#1e222a]">
      <table className="w-full text-[11.5px]">
        <thead>
          <tr className="bg-[#0d1015] text-[#565d68]">
            <th className="text-left font-normal px-2.5 py-1.5 border-b border-[#1e222a]">Function</th>
            <th className="text-left font-normal px-2.5 py-1.5 border-b border-[#1e222a]">Function</th>
            <th className="text-left font-normal px-2.5 py-1.5 border-b border-[#1e222a]">Severity</th>
          </tr>
        </thead>
        <tbody>
          {matrix.map((m, i) => {
            const meta = CONFLICT_META[m.severity as ConflictSeverity] ?? { label: m.severity.toUpperCase(), className: 'text-[#8b93a1]' };
            return (
              <tr key={i} className="border-b border-[#1e222a] last:border-b-0">
                <td className="px-2.5 py-1.5 text-[#d7dce1]">{m.function1}</td>
                <td className="px-2.5 py-1.5 text-[#d7dce1]">{m.function2}</td>
                <td className={`px-2.5 py-1.5 font-medium ${meta.className}`}>{meta.label}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function AnalysisPanel({ result }: { result: MonadAnalysisResponse }) {
  const tier = getVerdictTier(result);
  const meta = TIER_META[tier];
  const { anchorChecks, errors, warnings, infos, issues } = result.portability;
  const { definiteConflicts, symbolicConflicts, safeConflicts, matrix } = result.parallelization;

  return (
    <div className="rounded-md border border-[#1e222a] bg-[#0a0c10] p-3 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[12px] font-medium ${meta.className}`}>
          <span>{meta.icon}</span>
          {result.verdict.replace(/_/g, ' ')}
        </span>
        <span className="text-[12px] text-[#8b93a1] truncate">{result.contractName}</span>
      </div>

      <p className="text-[11.5px] text-[#8b93a1]">{result.recommendation}</p>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <Stat
          label="Anchor Checks"
          value={`${anchorChecks.passed} / ${anchorChecks.total}`}
          className={anchorChecks.failed > 0 ? 'text-[#f85149]' : 'text-[#3fb950]'}
        />
        <Stat label="Errors" value={errors} className={errors > 0 ? 'text-[#f85149]' : undefined} />
        <Stat label="Definite Conflicts" value={definiteConflicts} className={definiteConflicts > 0 ? 'text-[#f85149]' : undefined} />
        <Stat label="Symbolic Conflicts" value={symbolicConflicts} className={symbolicConflicts > 0 ? 'text-[#e3b341]' : undefined} />
        <Stat label="Safe Conflicts" value={safeConflicts} className={safeConflicts > 0 ? 'text-[#3fb950]' : undefined} />
      </div>

      {tier === 'failed' && (
        <div className="space-y-2 pt-1">
          <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#f85149]">
            <span>✕</span> Failed Checks
          </div>
          {anchorChecks.failed > 0 && (
            <p className="text-[11.5px] text-[#f85149]">{anchorChecks.failed} anchor check(s) failed.</p>
          )}
          <div className="space-y-1.5">
            {issues.filter((f) => f.severity === 'ERROR').map((f, i) => (
              <div key={`${f.category}-${i}`} className="text-[11.5px]">
                <span className="text-[#d7dce1]">{f.category}</span>
                {f.line != null && <span className="text-[#565d68]"> · line {f.line}</span>}
                <div className="text-[#8b93a1]">{f.message}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tier === 'caution' && matrix.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#e3b341]">
            <span>⚠</span> Storage Conflicts
          </div>
          <ConflictMatrixTable matrix={matrix} />
        </div>
      )}

      {tier !== 'caution' && tier !== 'failed' && matrix.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="text-[11px] tracking-wider text-[#565d68] uppercase">Conflict Matrix</div>
          <ConflictMatrixTable matrix={matrix} />
        </div>
      )}

      <div className="pt-2 border-t border-[#1e222a] space-y-2">
        <div className="text-[11px] text-[#565d68]">
          {errors} error(s), {warnings} warning(s), {infos} info — {issues.length} issue(s) total
        </div>
        {issues.length === 0 ? (
          <p className="text-[11px] text-[#565d68]">No portability issues detected in this pass.</p>
        ) : (
          <div className="space-y-2">
            {issues.map((f, i) => (
              <div key={`${f.category}-${i}`} className="flex gap-2 text-[11.5px]">
                <span className={`mt-1 w-1.5 h-1.5 rounded-full shrink-0 ${SEVERITY_DOT[f.severity as IssueSeverity] ?? 'bg-[#6b7280]'}`} />
                <div className="min-w-0">
                  <div className="text-[#d7dce1]">
                    <span className={`${SEVERITY_TEXT[f.severity as IssueSeverity] ?? 'text-[#6b7280]'} font-medium`}>{f.severity}</span>
                    {' · '}
                    {f.category}
                    {!f.isAnchor && <span className="text-[#565d68]"> · informational</span>}
                    {f.line != null && <span className="text-[#565d68]"> · line {f.line}</span>}
                  </div>
                  <div className="text-[#8b93a1]">{f.message}</div>
                  {f.recommendation && <div className="text-[#565d68]">→ {f.recommendation}</div>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="text-[10px] text-[#3a3f47] leading-relaxed">
        Results from the Monad portability &amp; parallelization analyzer — not a security audit.
      </p>
    </div>
  );
}
