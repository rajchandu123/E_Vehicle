import React from 'react';

interface SocRingProps {
  socPercent: number;
  likelyKm: number;
  minKm: number;
  maxKm: number;
  usableEnergyKwh?: number;
  size?: number;
}

export function SocRing({
  socPercent,
  likelyKm,
  minKm,
  maxKm,
  usableEnergyKwh,
  size = 204,
}: SocRingProps) {
  const strokeWidth = 10;
  const radius = (size - strokeWidth * 2) / 2;
  const tickOuter = radius + 6;
  const tickInner = radius + 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, socPercent));
  const dashOffset = circumference * (1 - clamped / 100);

  const ringColor =
    clamped <= 15
      ? 'var(--cs-error)'
      : clamped <= 30
      ? 'var(--cs-warning)'
      : 'var(--cs-primary)';

  const ticks = Array.from({ length: 24 }, (_, idx) => {
    const angle = (idx / 24) * 2 * Math.PI - Math.PI / 2;
    const x1 = size / 2 + Math.cos(angle) * tickInner;
    const y1 = size / 2 + Math.sin(angle) * tickInner;
    const x2 = size / 2 + Math.cos(angle) * tickOuter;
    const y2 = size / 2 + Math.sin(angle) * tickOuter;
    const active = idx / 24 <= clamped / 100;
    return { idx, x1, y1, x2, y2, active };
  });

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Battery ${clamped}% state of charge, estimated ${likelyKm} km likely range (${minKm} to ${maxKm} km)`}
    >
      <svg width={size} height={size}>
        {/* Subtle automotive dial tick marks */}
        {ticks.map((t) => (
          <line
            key={t.idx}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={t.active ? ringColor : 'var(--cs-outline-strong)'}
            strokeWidth={t.idx % 6 === 0 ? 2 : 1}
            strokeOpacity={t.active ? 0.85 : 0.45}
          />
        ))}

        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--cs-surface-3)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={ringColor}
            strokeWidth={strokeWidth}
            strokeLinecap="butt"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-300"
          />
        </g>
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
        <span className="text-[11px] font-medium text-[var(--cs-muted)]">
          HV Battery SoC
        </span>
        <span className="font-display text-4xl font-bold tracking-tight tabular-nums text-[var(--cs-text)] mt-0.5">
          {clamped}%
        </span>
        <span className="font-mono-nums text-xs font-semibold text-[var(--cs-primary)] mt-1">
          {likelyKm} km likely
        </span>
        <span className="font-mono-nums text-[11px] text-[var(--cs-muted)]">
          {usableEnergyKwh !== undefined
            ? `${usableEnergyKwh} kWh · ${minKm}–${maxKm} km`
            : `${minKm}–${maxKm} km`}
        </span>
      </div>
    </div>
  );
}
