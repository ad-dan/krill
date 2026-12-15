'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  Skull,
} from 'lucide-react';
import {
  formatHoldMinutes,
  formatPct,
  formatSignedUsd,
  formatUsd,
} from '@/lib/format';
import type {
  AuditSummary,
  CopyabilityBreakdown,
  CopyabilityVerdict,
} from '@/lib/types';

interface CopyabilityCardProps {
  breakdown: CopyabilityBreakdown;
  summary: AuditSummary;
  shieldActive: boolean;
}

const VERDICT_CONFIG: Record<
  CopyabilityVerdict,
  {
    label: string;
    stroke: string;
    textClass: string;
    icon: React.ComponentType<{ className?: string }>;
    blurb: string;
  }
> = {
  COPYABLE: {
    label: 'Copyable',
    stroke: '#4ebe96',
    textClass: 'text-[#4ebe96]',
    icon: CheckCircle2,
    blurb: 'Alpha survives realistic copy latency and pool liquidity depth.',
  },
  CAUTION: {
    label: 'Caution',
    stroke: '#ffa16c',
    textClass: 'text-[#ffa16c]',
    icon: AlertTriangle,
    blurb: 'Edge decays fast under lag or thin pools. Tighten clip size and Shield rules.',
  },
  TOXIC_TRAP: {
    label: 'Toxic trap',
    stroke: '#e06c75',
    textClass: 'text-[#e06c75]',
    icon: Skull,
    blurb: 'Sniper speed or shallow liquidity turns followers into exit liquidity.',
  },
};

export function CopyabilityCard({
  breakdown,
  summary,
  shieldActive,
}: CopyabilityCardProps) {
  const cfg = VERDICT_CONFIG[breakdown.verdict];
  const VerdictIcon = cfg.icon;

  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = Math.max(0, Math.min(100, breakdown.score));
  const strokeDashoffset =
    circumference - (clampedScore / 100) * circumference;

  const factors = [
    {
      label: 'Latency resilience',
      value: breakdown.latencyScore,
      max: 35,
      hint: `Retention at ${summary.latencySec}s`,
    },
    {
      label: 'Pool liquidity depth',
      value: breakdown.liquidityScore,
      max: 30,
      hint: `Avg ${formatUsd(summary.avgPoolLiquidityUsd, true)}`,
    },
    {
      label: 'Hold duration',
      value: breakdown.holdDurationScore,
      max: 20,
      hint: `Median ${formatHoldMinutes(breakdown.medianHoldMinutes)}`,
    },
    {
      label: 'Win consistency',
      value: breakdown.consistencyScore,
      max: 15,
      hint: `${formatPct(summary.winRatePct)} win rate`,
    },
  ];

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="fey-heading text-[20px] text-white">
          Copyability score
        </h2>
        <span
          className={`inline-flex items-center gap-1.5 text-[14px] font-semibold ${cfg.textClass}`}
        >
          <VerdictIcon className="h-4 w-4" />
          {cfg.label}
        </span>
      </div>

      {/* Crisp Radial Score Gauge + Verdict */}
      <div className="flex flex-wrap items-center gap-7">
        <div className="relative flex h-[120px] w-[120px] shrink-0 items-center justify-center">
          <svg
            className="-rotate-90"
            width="120"
            height="120"
            viewBox="0 0 120 120"
            aria-label={`Copyability score ${clampedScore} out of 100`}
          >
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="8"
            />
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke={cfg.stroke}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-[stroke-dashoffset] duration-500 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="tnum text-[34px] font-bold tracking-[-0.06em] leading-none text-white">
              {Math.round(clampedScore)}
            </span>
            <span className="mt-1 text-[12px] text-[#8a939e]">of 100</span>
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-4">
          <p className="max-w-[52ch] text-[14px] leading-[1.55] text-[#cfd5db]">
            {cfg.blurb}
          </p>
          <div className="grid grid-cols-2 gap-6 border-t border-white/[0.08] pt-3">
            <div>
              <div className="text-[13px] text-[#8a939e]">Whale PnL</div>
              <div
                className={`tnum mt-0.5 text-[18px] font-bold tracking-[-0.03em] ${
                  summary.whaleRealizedPnlUsd >= 0
                    ? 'text-[#34d399]'
                    : 'text-[#f26d7d]'
                }`}
              >
                {formatSignedUsd(summary.whaleRealizedPnlUsd, true)}
              </div>
            </div>
            <div>
              <div className="text-[13px] text-[#8a939e]">Krill sim PnL</div>
              <div
                className={`tnum mt-0.5 text-[18px] font-bold tracking-[-0.03em] ${
                  summary.krillRealizedPnlUsd >= 0
                    ? 'text-[#34d399]'
                    : 'text-[#f26d7d]'
                }`}
              >
                {formatSignedUsd(summary.krillRealizedPnlUsd, true)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {shieldActive && (
        <div className="flex items-center gap-2.5 border-l-2 border-[#34d399] bg-[#121212] px-4 py-2.5 text-[13px] text-[#cfd5db]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#34d399]" />
          <span>
            <strong className="text-white">Krill Shield armed:</strong> thin-pool and high-slippage trades are excluded.
          </span>
        </div>
      )}

      {/* 4-Factor Breakdown */}
      <div className="space-y-4 border-t border-white/[0.08] pt-5">
        <div className="flex items-center justify-between text-[13px]">
          <span className="font-medium text-[#8a939e]">Factor breakdown</span>
          <span className="tnum text-[#8a939e]">
            Alpha decay:{' '}
            <span
              className={
                summary.alphaDecayPct > 40
                  ? 'font-semibold text-[#f26d7d]'
                  : summary.alphaDecayPct > 15
                    ? 'font-semibold text-[#ff8547]'
                    : 'font-semibold text-[#34d399]'
              }
            >
              {formatPct(summary.alphaDecayPct)}
            </span>
          </span>
        </div>

        <div className="space-y-3.5">
          {factors.map((f) => {
            const pct = Math.max(0, Math.min(100, (f.value / f.max) * 100));
            const barColor =
              pct >= 68
                ? 'bg-[#34d399]'
                : pct >= 40
                  ? 'bg-[#ff8547]'
                  : 'bg-[#f26d7d]';

            return (
              <div key={f.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="font-medium text-[#cfd5db]">{f.label}</span>
                  <span className="tnum text-[#8a939e]">
                    {f.hint},{' '}
                    <strong className="text-white">{Math.round(f.value)}</strong>
                    /{f.max}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className={`h-full rounded-full transition-[width] duration-500 ease-out ${barColor}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
