'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Droplets,
  ShieldCheck,
  Skull,
  Target,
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
    gradStart: string;
    gradEnd: string;
    glowRgba: string;
    badgeClass: string;
    icon: React.ComponentType<{ className?: string }>;
    blurb: string;
  }
> = {
  COPYABLE: {
    label: 'Copyable',
    gradStart: '#6ef7c8',
    gradEnd: '#1fb882',
    glowRgba: 'rgba(52, 211, 153, 0.34)',
    badgeClass:
      'border-[#34d399]/60 text-[#5ef2bd] bg-[#34d399]/14 shadow-[0_0_16px_rgba(52,211,153,0.2)]',
    icon: CheckCircle2,
    blurb: 'Alpha survives realistic copy latency and pool liquidity depth.',
  },
  CAUTION: {
    label: 'Caution',
    gradStart: '#ffc499',
    gradEnd: '#ff7033',
    glowRgba: 'rgba(255, 148, 87, 0.34)',
    badgeClass:
      'border-[#ff9457]/60 text-[#ffb085] bg-[#ff9457]/14 shadow-[0_0_16px_rgba(255,148,87,0.22)]',
    icon: AlertTriangle,
    blurb: 'Edge decays fast under lag or thin pools — tighten clip size & Shield rules.',
  },
  TOXIC_TRAP: {
    label: 'Toxic Trap',
    gradStart: '#ff96a3',
    gradEnd: '#e63e54',
    glowRgba: 'rgba(242, 109, 125, 0.34)',
    badgeClass:
      'border-[#f26d7d]/60 text-[#ff96a3] bg-[#f26d7d]/14 shadow-[0_0_16px_rgba(242,109,125,0.22)]',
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
    <section className="fey-card p-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium text-[#868f97]">
            Copyability Score
          </p>
          <h3 className="fey-heading mt-0.5 text-[20px] text-white">
            Deterministic Risk Audit
          </h3>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium uppercase ${cfg.badgeClass}`}
        >
          <VerdictIcon className="h-3.5 w-3.5" />
          {cfg.label}
        </span>
      </div>

      {/* Luminous Radial Gauge + PnL Summary */}
      <div className="flex flex-wrap items-center gap-6">
        <div
          className="relative flex h-[126px] w-[126px] shrink-0 items-center justify-center rounded-full"
          style={{
            background: `radial-gradient(circle, ${cfg.glowRgba} 0%, transparent 68%)`,
          }}
        >
          <svg
            className="-rotate-90"
            width="126"
            height="126"
            viewBox="0 0 126 126"
            aria-label={`Copyability score ${clampedScore} out of 100`}
          >
            <defs>
              <linearGradient
                id={`scoreGrad-${breakdown.verdict}`}
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stopColor={cfg.gradStart} />
                <stop offset="100%" stopColor={cfg.gradEnd} />
              </linearGradient>
              <filter
                id={`scoreGlow-${breakdown.verdict}`}
                x="-20%"
                y="-20%"
                width="140%"
                height="140%"
              >
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            {/* Subtle outer dashed telemetry ring */}
            <circle
              cx="63"
              cy="63"
              r={58}
              fill="none"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="1"
              strokeDasharray="2 5"
            />
            {/* Track */}
            <circle
              cx="63"
              cy="63"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="8.5"
            />
            {/* Active luminous arc */}
            <circle
              cx="63"
              cy="63"
              r={radius}
              fill="none"
              stroke={`url(#scoreGrad-${breakdown.verdict})`}
              filter={`url(#scoreGlow-${breakdown.verdict})`}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-700 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="tnum text-[36px] font-bold tracking-[-0.07em] leading-none text-white">
              {Math.round(clampedScore)}
            </span>
            <span className="mt-1 text-[10px] font-medium uppercase tracking-[0.08em] text-[#868f97]">
              of 100
            </span>
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <p className="text-[13px] leading-[1.5] text-[#cccccc]">
            {cfg.blurb}
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="fey-well px-3.5 py-2.5">
              <div className="text-[11px] text-[#868f97]">Whale PnL</div>
              <div
                className={`tnum mt-0.5 text-[17px] font-bold tracking-[-0.04em] ${
                  summary.whaleRealizedPnlUsd >= 0
                    ? 'text-[#4ebe96]'
                    : 'text-[#e06c75]'
                }`}
              >
                {formatSignedUsd(summary.whaleRealizedPnlUsd, true)}
              </div>
            </div>
            <div className="fey-well px-3.5 py-2.5">
              <div className="text-[11px] text-[#868f97]">Krill Sim PnL</div>
              <div
                className={`tnum mt-0.5 text-[17px] font-bold tracking-[-0.04em] ${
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
        <div className="flex items-center gap-2 rounded-[10px] border border-[#4ebe96]/35 bg-[#4ebe96]/10 px-3.5 py-2.5 text-[12px] text-[#cccccc]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#4ebe96]" />
          <span>
            <strong className="text-white">Krill Shield Armed:</strong> thin-pool &amp; high-slippage trades excluded.
          </span>
        </div>
      )}

      {/* 4-Factor Luminous Telemetry Bars */}
      <div className="space-y-3.5 border-t border-white/[0.07] pt-4">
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

        <div className="space-y-3">
          {factors.map((f) => {
            const pct = Math.max(0, Math.min(100, (f.value / f.max) * 100));
            const barGrad =
              pct >= 68
                ? 'from-[#1fb882] to-[#6ef7c8] shadow-[0_0_10px_rgba(52,211,153,0.4)]'
                : pct >= 40
                  ? 'from-[#e86a2c] to-[#ffb085] shadow-[0_0_10px_rgba(255,148,87,0.4)]'
                  : 'from-[#d93b52] to-[#ff8a98] shadow-[0_0_10px_rgba(242,109,125,0.4)]';

            return (
              <div key={f.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium text-[#cccccc]">{f.label}</span>
                  <span className="tnum text-[11px] text-[#868f97]">
                    {f.hint} ·{' '}
                    <strong className="text-white">{Math.round(f.value)}</strong>
                    /{f.max}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#131313] ring-1 ring-inset ring-white/[0.06]">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r transition-all duration-700 ease-out ${barGrad}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom 3-Well Telemetry Strip */}
      <div className="grid grid-cols-3 gap-2.5 border-t border-white/[0.07] pt-4 text-[12px]">
        <div className="fey-well px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-[10px] text-[#868f97]">
            <Clock className="h-3 w-3 text-[#479ffa]" />
            Median Hold
          </div>
          <div className="tnum mt-1 text-[14px] font-semibold text-white">
            {formatHoldMinutes(breakdown.medianHoldMinutes)}
          </div>
        </div>
        <div className="fey-well px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-[10px] text-[#868f97]">
            <Droplets className="h-3 w-3 text-[#ffa16c]" />
            Thin Pools
          </div>
          <div
            className={`tnum mt-1 text-[14px] font-semibold ${
              breakdown.thinPoolTradePct >= 50 ? 'text-[#e06c75]' : 'text-white'
            }`}
          >
            {formatPct(breakdown.thinPoolTradePct)}
          </div>
        </div>
        <div className="fey-well px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-[10px] text-[#868f97]">
            <Target className="h-3 w-3 text-[#4ebe96]" />
            Win Rate
          </div>
          <div className="tnum mt-1 text-[14px] font-semibold text-white">
            {formatPct(summary.winRatePct)}
          </div>
        </div>
      </div>
    </section>
  );
}
