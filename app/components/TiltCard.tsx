'use client';

import React, { useCallback, useRef, useState } from 'react';

interface TiltCardProps {
  children: React.ReactNode;
  /** classes for the visual card itself (border, bg, rounding, shadow…) */
  className?: string;
  /** classes for the outer perspective wrapper (e.g. entrance animation) */
  wrapperClassName?: string;
  wrapperStyle?: React.CSSProperties;
}

const MAX_TILT_DEG = 10;

export default function TiltCard({ children, className = '', wrapperClassName = '', wrapperStyle }: TiltCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, scale: 1 });

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rotateY: (px - 0.5) * MAX_TILT_DEG,
      rotateX: (0.5 - py) * MAX_TILT_DEG,
      scale: 1.02,
    });
  }, []);

  const handleMouseLeave = useCallback(() => {
    setTilt({ rotateX: 0, rotateY: 0, scale: 1 });
  }, []);

  return (
    <div style={{ perspective: '1400px', ...wrapperStyle }} className={wrapperClassName}>
      <div
        ref={ref}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          transform: `rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg) scale(${tilt.scale})`,
          transformStyle: 'preserve-3d',
          transition: 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
          willChange: 'transform',
        }}
        className={className}
      >
        {children}
      </div>
    </div>
  );
}
