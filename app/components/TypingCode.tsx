'use client';

import React, { useEffect, useState } from 'react';

export interface CodeSegment {
  text: string;
  className?: string;
}

export interface CodeLine {
  no: number | string;
  segments: CodeSegment[];
}

interface TypingCodeProps {
  lines: CodeLine[];
  speedMs?: number;
  pauseMs?: number;
  className?: string;
}

function computeLineLengths(lines: CodeLine[]): number[] {
  return lines.map((l) => l.segments.reduce((s, seg) => s + seg.text.length, 0));
}

function computeStartOffsets(lineLengths: number[]): number[] {
  const offsets: number[] = [];
  let acc = 0;
  for (const len of lineLengths) {
    offsets.push(acc);
    acc += len;
  }
  return offsets;
}

function computeFrontierIndex(lineLengths: number[], count: number): number {
  let acc = 0;
  for (let i = 0; i < lineLengths.length; i++) {
    acc += lineLengths[i];
    if (count <= acc) return i;
  }
  return Math.max(0, lineLengths.length - 1);
}

function sliceSegments(segments: CodeSegment[], revealCount: number): CodeSegment[] {
  return segments.reduce<{ out: CodeSegment[]; remaining: number }>(
    (acc, seg) => {
      const take = Math.max(0, Math.min(seg.text.length, acc.remaining));
      return {
        out: [...acc.out, { text: seg.text.slice(0, take), className: seg.className }],
        remaining: acc.remaining - take,
      };
    },
    { out: [], remaining: revealCount }
  ).out;
}

export default function TypingCode({ lines, speedMs = 180, pauseMs = 6000, className = '' }: TypingCodeProps) {
  const [count, setCount] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  const lineLengths = computeLineLengths(lines);
  const totalChars = lineLengths.reduce((a, b) => a + b, 0);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handler = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    if (reducedMotion || totalChars === 0) return;
    let cancelled = false;
    let i = 0;
    let timer: ReturnType<typeof setTimeout>;

    const tick = () => {
      if (cancelled) return;
      i += 1;
      setCount(i);
      if (i >= totalChars) {
        timer = setTimeout(() => {
          if (cancelled) return;
          i = 0;
          setCount(0);
          timer = setTimeout(tick, speedMs);
        }, pauseMs);
        return;
      }
      timer = setTimeout(tick, speedMs);
    };

    timer = setTimeout(tick, speedMs);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [reducedMotion, totalChars, speedMs, pauseMs]);

  const effectiveCount = reducedMotion ? totalChars : count;
  const startOffsets = computeStartOffsets(lineLengths);
  const frontierIdx = computeFrontierIndex(lineLengths, effectiveCount);

  return (
    <div className={className}>
      {lines.map((line, idx) => {
        const lineRevealed = Math.max(0, Math.min(lineLengths[idx], effectiveCount - startOffsets[idx]));
        const visibleSegments = sliceSegments(line.segments, lineRevealed);
        return (
          <div key={idx}>
            <span className="text-[#6b7280]">{line.no}</span>{'  '}
            {visibleSegments.map((seg, i) => (
              <span key={i} className={seg.className}>{seg.text}</span>
            ))}
            {idx === frontierIdx && (
              <span className="animate-blink-cursor inline-block w-[7px] h-[13px] bg-[#836ef9] ml-0.5 align-middle" />
            )}
          </div>
        );
      })}
    </div>
  );
}
