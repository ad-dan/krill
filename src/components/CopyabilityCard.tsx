'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Droplets,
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
    ringColor: string;
    badgeClass: string;
    icon: React.ComponentType<{ className?: string }>;
    blurb: string;
  }
> = {
  COPYABLE: {
    label: 'Copyable',
    ringColor: '#4ebe96',
    badgeClass: 'border-[#4ebe96]/50 text-[#4ebe96] bg-[#4ebe96]/10',
    icon: CheckCircle2,
    blurb: 'Alpha survives realistic copy latency and pool liquidity depth.',
  },
  CAUTION: {
    label: 'Caution',
    ringColor: '#ffa16c',
    badgeClass: 'border-[#ffa16c]/50 text-[#ffa16c] bg-[#ffa16c]/10',
    icon: AlertTriangle,
    blurb: 'Edge decays fast under lag or thin pools — tighten clip size & Shield rules.',
  },
  TOXIC_TRAP: {
    label: 'Toxic Trap',
    ringColor: '#e06c75',
    badgeClass: 'border-[#e06c75]/50 text-[#e06c75] bg-[#e06c75]/10',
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

  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = Math.max(0, Math.min(100, breakdown.score));
  const strokeDashoffset =
    circumference - (clampedScore / 100) * circumference;

  const factors = [
    {
      label: 'Latency Resilience',
      value: breakdown.latencyScore,
      max: 35,
      hint: `Retention @ ${summary.latencySec}s`,
    },
    {
      label: 'Pool Liquidity Depth',
      value: breakdown.liquidityScore,
      max: 30,
      hint: `Avg ${formatUsd(summary.avgPoolLiquidityUsd, true)}`,
    },
    {
      label: 'Hold Duration',
      value: breakdown.holdDurationScore,
      max: 20,
      hint: `Median ${formatHoldMinutes(breakdown.medianHoldMinutes)}`,
    },
    {
      label: 'Win Consistency',
      value: breakdown.consistencyScore,
      max: 15,
      hint: `${formatPct(summary.winRatePct)} win rate`,
    },
  ];

  return (
    <section className="fey-card p-5 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium text-[#868f97]">
            Copyability Score
          </p>
          <h3 className="fey-heading mt-0.5 text-[18px] text-white">
            Deterministic Risk Audit
          </h3>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase ${cfg.badgeClass}`}
        >
          <VerdictIcon className="h-3.5 w-3.5" />
          {cfg.label}
        </span>
      </div>

      {/* Ring + PnL Summary */}
      <div className="flex flex-wrap items-center gap-5">
        <div className="relative flex h-[104px] w-[104px] shrink-0 items-center justify-center">
          <svg
            className="-rotate-90"
            width="104"
            height="104"
            viewBox="0 0 104 104"
            aria-label={`Copyability score ${clampedScore} out of 100`}
          >
            <circle
              cx="52"
              cy="52"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="7"
            />
            <circle
              cx="52"
              cy="52"
              r={radius}
              fill="none"
              stroke={cfg.ringColor}
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-500 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="tnum text-[30px] font-bold tracking-[-0.06em] text-white">
              {Math.round(clampedScore)}
            </span>
            <span className="text-[10px] text-[#868f97]">/ 100</span>
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-2.5">
          <p className="text-[13px] leading-[1.45] text-[#cccccc]">
            {cfg.blurb}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div className="fey-well px-3 py-2">
              <div className="text-[11px] text-[#868f97]">Whale PnL</div>
              <div
                className={`tnum mt-0.5 text-[15px] font-semibold ${
                  summary.whaleRealizedPnlUsd >= 0
                    ? 'text-[#4ebe96]'
                    : 'text-[#e06c75]'
                }`}
              >
                {formatSignedUsd(summary.whaleRealizedPnlUsd, true)}
              </div>
            </div>
            <div className="fey-well px-3 py-2">
              <div className="text-[11px] text-[#868f97]">Krill Sim PnL</div>
              <div
                className={`tnum mt-0.5 text-[15px] font-semibold ${
                  summary.krillRealizedPnlUsd >= 0
                    ? 'text-[#4ebe96]'
                    : 'text-[#e06c75]'
                }`}
              >
                {formatSignedUsd(summary.krillRealizedPnlUsd, true)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {shieldActive && (
        <div className="flex items-center gap-2 rounded-[10px] border border-[#4ebe96]/35 bg-[#4ebe96]/10 px-3 py-2 text-[12px] text-[#cccccc]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#4ebe96]" />
          <span>
            <strong className="text-white">Krill Shield Armed:</strong> thin-pool &amp; high-slippage trades excluded.
          </span>
        </div>
      )}

      {/* 4-Factor Breakdown */}
      <div className="space-y-3 border-t border-white/[0.07] pt-4">
        <div className="flex items-center justify-between text-[12px]">
          <span className="font-medium text-[#868f97]">Factor Breakdown</span>
          <span className="tnum text-[#868f97]">
            Alpha decay:{' '}
            <span
              className={
                summary.alphaDecayPct > 40
                  ? 'text-[#e06c75]'
                  : summary.alphaDecayPct > 15
                    ? 'text-[#ffa16c]'
                    : 'text-[#4ebe96]'
              }
            >
              {formatPct(summary.alphaDecayPct)}
            </span>
          </span>
        </div>

        <div className="space-y-2.5">
          {factors.map((f) => {
            const pct = Math.max(0, Math.min(100, (f.value / f.max) * 100));
            const barColor =
              pct >= 68
                ? 'bg-[#4ebe96]'
                : pct >= 40
                  ? 'bg-[#ffa16c]'
                  : 'bg-[#e06c75]';

            return (
              <div key={f.label} className="space-y-1">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-[#cccccc]">{f.label}</span>
                  <span className="tnum text-[11px] text-[#868f97]">
                    <strong className="text-white">{Math.round(f.value)}</strong>
                    /{f.max} · {f.hint}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Telemetry */}
      <div className="grid grid-cols-2 gap-2 border-t border-white/[0.07] pt-3.5 text-[12px]">
        <div className="flex items-center gap-1.5 text-[#868f97]">
          <Clock className="h-3.5 w-3.5 text-[#cccccc]" />
          <span>Median hold:</span>
          <span className="tnum font-medium text-white">
            {formatHoldMinutes(breakdown.medianHoldMinutes)}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[#868f97]">
          <Droplets className="h-3.5 w-3.5 text-[#ffa16c]" />
          <span>Thin pools:</span>
          <span
            className={`tnum font-medium ${
              breakdown.thinPoolTradePct >= 50
                ? 'text-[#e06c75]'
                : 'text-white'
            }`}
          >
            {formatPct(breakdown.thinPoolTradePct)}
          </span>
        </div>
      </div>
    </section>
  );
}
