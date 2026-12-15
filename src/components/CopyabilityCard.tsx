'use client';

import React from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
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
  WhaleReputation,
} from '@/lib/types';

interface CopyabilityCardProps {
  breakdown: CopyabilityBreakdown;
  summary: AuditSummary;
  shieldActive: boolean;
  reputation?: WhaleReputation | null;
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
    label: 'Good to copy',
    stroke: '#4ebe96',
    textClass: 'text-[#4ebe96]',
    icon: CheckCircle2,
    blurb: 'Most of the whale\'s profit holds up even if you buy a few seconds late, and the pools are big enough to trade.',
  },
  CAUTION: {
    label: 'Be careful',
    stroke: '#ffa16c',
    textClass: 'text-[#ffa16c]',
    icon: AlertTriangle,
    blurb: 'Profit drops quickly when you buy late or trade in small pools. Keep your trade amount small and turn on Krill Shield.',
  },
  TOXIC_TRAP: {
    label: 'Avoid copying',
    stroke: '#e06c75',
    textClass: 'text-[#e06c75]',
    icon: Skull,
    blurb: 'This wallet trades too fast or uses tiny pools, so copy-traders usually end up buying the top.',
  },
};

export function CopyabilityCard({
  breakdown,
  summary,
  shieldActive,
  reputation,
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
      label: 'Survives a delay',
      value: breakdown.latencyScore,
      max: 35,
      hint: `After ${summary.latencySec}s`,
    },
    {
      label: 'Pool size',
      value: breakdown.liquidityScore,
      max: 30,
      hint: `Avg ${formatUsd(summary.avgPoolLiquidityUsd, true)}`,
    },
    {
      label: 'Hold time',
      value: breakdown.holdDurationScore,
      max: 20,
      hint: `Typical ${formatHoldMinutes(breakdown.medianHoldMinutes)}`,
    },
    {
      label: 'Win rate',
      value: breakdown.consistencyScore,
      max: 15,
      hint: `${formatPct(summary.winRatePct)} wins`,
    },
  ];

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="fey-heading text-[20px] text-white">
          Copy score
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
              <div className="text-[13px] text-[#868f97]">Whale profit</div>
              <div
                className={`tnum mt-0.5 text-[18px] font-bold tracking-[-0.03em] ${
                  summary.whaleRealizedPnlUsd >= 0
                    ? 'text-[#4ebe96]'
                    : 'text-[#e06c75]'
                }`}
              >
                {formatSignedUsd(summary.whaleRealizedPnlUsd, true)}
              </div>
            </div>
            <div>
              <div className="text-[13px] text-[#868f97]">Your profit</div>
              <div
                className={`tnum mt-0.5 text-[18px] font-bold tracking-[-0.03em] ${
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
        <div className="flex items-center gap-2.5 border-l-2 border-[#4ebe96] bg-[#121212] px-4 py-2.5 text-[13px] text-[#cccccc]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#4ebe96]" />
          <span>
            <strong className="text-white">Krill Shield is on:</strong> small pools and high-slippage trades are skipped.
          </span>
        </div>
      )}

      {/* Persistent Reputation Strip (Supabase 24h Rolling Index) */}
      {reputation && (
        <div className="rounded-[12px] border border-white/[0.08] bg-[#121212] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-[13px] font-semibold text-white">
              <Award className="h-4 w-4 text-[#479ffa]" />
              Saved wallet history
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                  reputation.confidenceTier === 'ESTABLISHED'
                    ? 'border-[#34d399]/40 bg-[#34d399]/10 text-[#34d399]'
                    : reputation.confidenceTier === 'PROVISIONAL'
                      ? 'border-[#4da3ff]/40 bg-[#4da3ff]/10 text-[#4da3ff]'
                      : 'border-white/15 bg-white/[0.04] text-[#8a939e]'
                }`}
              >
                {reputation.confidenceTier}
              </span>
            </div>
            <div className="tnum text-[14px] font-bold text-white">
              {reputation.reputationScore.toFixed(1)}{' '}
              <span className="text-[12px] font-normal text-[#8a939e]">/ 100</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-[#8a939e]">
            <span className="tnum">
              {reputation.auditCount} check{reputation.auditCount === 1 ? '' : 's'}
              {reputation.dailyCronCount > 0
                ? ` (${reputation.dailyCronCount} daily)`
                : ''}
            </span>
            {reputation.latestTradeSpanHours > 0 && (
              <span className="inline-flex items-center gap-1 tnum">
                <Clock className="h-3 w-3 text-[#868f97]" />
                Last 100 trades span:{' '}
                {reputation.latestTradeSpanHours < 1
                  ? `${Math.round(reputation.latestTradeSpanHours * 60)}m`
                  : `${reputation.latestTradeSpanHours.toFixed(1)}h`}
              </span>
            )}
            {reputation.toxicFlagCount > 0 && (
              <span className="tnum font-medium text-[#f26d7d]">
                {reputation.toxicFlagCount} toxic flag
                {reputation.toxicFlagCount === 1 ? '' : 's'} (-
                {Math.min(15, reputation.toxicFlagCount * 3)} pts)
              </span>
            )}
          </div>

          {reputation.history && reputation.history.length > 1 && (
            <div className="space-y-1 pt-1">
              <div className="flex items-center justify-between text-[11px] text-[#8a939e]">
                <span>Audit score history (oldest → latest)</span>
                <span className="tnum">Last {reputation.history.length} snapshots</span>
              </div>
              <div className="flex h-7 items-end gap-1">
                {[...reputation.history].reverse().map((snap) => {
                  const hPct = Math.max(12, Math.min(100, snap.copyabilityScore));
                  const color =
                    snap.verdict === 'COPYABLE'
                      ? 'bg-[#34d399]'
                      : snap.verdict === 'CAUTION'
                        ? 'bg-[#ff8547]'
                        : 'bg-[#f26d7d]';
                  return (
                    <div
                      key={snap.id}
                      title={`${new Date(snap.auditedAt).toLocaleDateString()} · Score ${snap.copyabilityScore}/100 (${snap.source})`}
                      className={`flex-1 rounded-t-[3px] ${color}/80 transition-opacity hover:opacity-100`}
                      style={{ height: `${hPct}%` }}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4-Factor Breakdown */}
      <div className="space-y-4 border-t border-white/[0.08] pt-5">
        <div className="flex items-center justify-between text-[13px]">
          <span className="font-medium text-[#868f97]">How the score breaks down</span>
          <span className="tnum text-[#868f97]">
            Profit lost to delay:{' '}
            <span
              className={
                summary.alphaDecayPct > 40
                  ? 'font-semibold text-[#e06c75]'
                  : summary.alphaDecayPct > 15
                    ? 'font-semibold text-[#ffa16c]'
                    : 'font-semibold text-[#4ebe96]'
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
