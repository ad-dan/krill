'use client';

import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Clock, DollarSign, Loader2 } from 'lucide-react';
import { formatPct, formatSignedUsd, formatUsd } from '@/lib/format';
import type { AuditSummary, DecayPoint, EquityPoint } from '@/lib/types';

interface EquityDecayChartProps {
  equitySeries: EquityPoint[];
  decayCurve: DecayPoint[];
  summary: AuditSummary;
  latencySec: number;
  clipSizeUsd: number;
  loading: boolean;
  onParamsChange: (nextLatencySec: number, nextClipSizeUsd: number) => void;
  compactControls?: boolean;
}

const LATENCY_PRESETS = [2, 5, 10, 30, 60];
const CLIP_PRESETS = [250, 1000, 2500, 5000];

interface TooltipPayloadEntry {
  dataKey?: string;
  value?: number;
  payload?: EquityPoint & DecayPoint;
}

function EquityTooltip({
  active,
  payload,
  label,
  latencySec,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
  latencySec: number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const whaleVal =
    payload.find((p) => p.dataKey === 'whaleCumPnl')?.value ?? 0;
  const krillVal =
    payload.find((p) => p.dataKey === 'krillCumPnl')?.value ?? 0;
  const delta = krillVal - whaleVal;

  return (
    <div className="min-w-[210px] rounded-[12px] border border-white/15 bg-[#111111]/95 p-3 shadow-[0_12px_36px_rgba(0,0,0,0.85)] backdrop-blur-md">
      <div className="mb-2 border-b border-white/[0.08] pb-1.5 text-[11px] font-medium text-[#868f97]">
        {label}
      </div>
      <div className="space-y-1.5 text-[12px]">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-2 text-[#cccccc]">
            <span className="h-2 w-2 rounded-full bg-[#479ffa] shadow-[0_0_8px_#479ffa]" />
            Whale PnL
          </span>
          <span className="tnum font-semibold text-white">
            {formatSignedUsd(whaleVal)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-2 text-[#cccccc]">
            <span className="h-2 w-2 rounded-full bg-[#ffa16c] shadow-[0_0_8px_#ffa16c]" />
            Krill (+{latencySec}s)
          </span>
          <span
            className={`tnum font-semibold ${
              krillVal >= 0 ? 'text-[#4ebe96]' : 'text-[#e06c75]'
            }`}
          >
            {formatSignedUsd(krillVal)}
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between gap-4 border-t border-white/[0.08] pt-1.5 text-[11px]">
          <span className="text-[#868f97]">Execution Drag</span>
          <span
            className={`tnum font-medium ${
              delta < 0 ? 'text-[#e06c75]' : 'text-[#4ebe96]'
            }`}
          >
            {formatSignedUsd(delta)}
          </span>
        </div>
      </div>
    </div>
  );
}

function DecayTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  return (
    <div className="min-w-[215px] rounded-[12px] border border-white/15 bg-[#111111]/95 p-3 shadow-[0_12px_36px_rgba(0,0,0,0.85)] backdrop-blur-md">
      <div className="mb-2 flex items-center justify-between border-b border-white/[0.08] pb-1.5 text-[11px]">
        <span className="font-medium text-white">
          {pt.latencySec === 0
            ? 'Whale Baseline (0s)'
            : `Copy Latency: +${pt.latencySec}s`}
        </span>
        <span className="tnum text-[#868f97]">
          ~{Math.round(pt.avgSlippageBps)} bps slip
        </span>
      </div>
      <div className="space-y-1.5 text-[12px]">
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#868f97]">Simulated PnL</span>
          <span
            className={`tnum font-semibold ${
              pt.krillPnlUsd >= 0 ? 'text-[#4ebe96]' : 'text-[#e06c75]'
            }`}
          >
            {formatSignedUsd(pt.krillPnlUsd)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#868f97]">Alpha Retained</span>
          <span className="tnum font-semibold text-white">
            {formatPct(pt.alphaRetentionPct)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function EquityDecayChart({
  equitySeries,
  decayCurve,
  summary,
  latencySec,
  clipSizeUsd,
  loading,
  onParamsChange,
  compactControls = false,
}: EquityDecayChartProps) {
  const [tab, setTab] = useState<'equity' | 'decay'>('equity');
  const [draftLatency, setDraftLatency] = useState(latencySec);
  const [draftClip, setDraftClip] = useState(clipSizeUsd);

  useEffect(() => {
    setDraftLatency(latencySec);
  }, [latencySec]);

  useEffect(() => {
    setDraftClip(clipSizeUsd);
  }, [clipSizeUsd]);

  const commitParams = (nextLat: number, nextClip: number) => {
    if (nextLat !== latencySec || nextClip !== clipSizeUsd) {
      onParamsChange(nextLat, nextClip);
    }
  };

  const pnlGap = summary.krillRealizedPnlUsd - summary.whaleRealizedPnlUsd;
  const latPct = ((draftLatency - 1) / (60 - 1)) * 100;
  const clipPct = ((draftClip - 100) / (10000 - 100)) * 100;

  return (
    <section className="fey-card p-6 space-y-5">
      {/* Header + Fey Signal Nav Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium text-[#868f97]">
            Execution Simulation
          </p>
          <h3 className="fey-heading mt-0.5 text-[20px] text-white">
            Whale vs. Krill Reality Curve
          </h3>
        </div>

        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => setTab('equity')}
            className={`pb-1.5 text-[13px] font-medium transition border-b-2 ${
              tab === 'equity'
                ? 'border-[#ff9457] text-[#ffb085]'
                : 'border-transparent text-[#868f97] hover:text-[#cccccc]'
            }`}
          >
            Equity Curve
          </button>
          <button
            type="button"
            onClick={() => setTab('decay')}
            className={`pb-1.5 text-[13px] font-medium transition border-b-2 ${
              tab === 'decay'
                ? 'border-[#ff9457] text-[#ffb085]'
                : 'border-transparent text-[#868f97] hover:text-[#cccccc]'
            }`}
          >
            Latency Decay
          </button>
        </div>
      </div>

      {/* Hero Telemetry Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="fey-well border-[#4da3ff]/20 bg-gradient-to-b from-[#4da3ff]/[0.07] to-[#131313] px-4 py-3">
          <div className="flex items-center gap-2 text-[11px] text-[#98a2ab]">
            <span className="h-2 w-2 rounded-full bg-[#4da3ff] shadow-[0_0_10px_#4da3ff]" />
            Whale Cumulative
          </div>
          <div className="tnum mt-1 text-[22px] font-bold tracking-[-0.05em] text-white">
            {formatSignedUsd(summary.whaleRealizedPnlUsd, true)}
          </div>
        </div>

        <div className="fey-well border-[#ff9457]/25 bg-gradient-to-b from-[#ff9457]/[0.08] to-[#131313] px-4 py-3">
          <div className="flex items-center gap-2 text-[11px] text-[#98a2ab]">
            <span className="h-2 w-2 rounded-full bg-[#ff9457] shadow-[0_0_10px_#ff9457]" />
            Krill Sim (+{latencySec}s)
          </div>
          <div
            className={`tnum mt-1 text-[22px] font-bold tracking-[-0.05em] ${
              summary.krillRealizedPnlUsd >= 0
                ? 'text-[#34d399]'
                : 'text-[#f26d7d]'
            }`}
          >
            {formatSignedUsd(summary.krillRealizedPnlUsd, true)}
          </div>
        </div>

        <div className="fey-well px-4 py-3">
          <div className="flex items-center justify-between text-[11px] text-[#98a2ab]">
            <span>Execution Drag Δ</span>
            <span className="tnum text-[#ffb085]">
              {formatPct(summary.alphaDecayPct)} decay
            </span>
          </div>
          <div
            className={`tnum mt-1 text-[22px] font-bold tracking-[-0.05em] ${
              pnlGap < 0 ? 'text-[#f26d7d]' : 'text-[#34d399]'
            }`}
          >
            {formatSignedUsd(pnlGap, true)}
          </div>
        </div>
      </div>

      {/* Tactile Range Controls */}
      {!compactControls && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="fey-well p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="inline-flex items-center gap-1.5 text-[#cccccc]">
                <Clock className="h-3.5 w-3.5 text-[#ffa16c]" />
                Copy Latency
              </span>
              <span className="tnum font-semibold text-[#ffa16c]">
                +{draftLatency}s
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={60}
              step={1}
              value={draftLatency}
              onChange={(e) => setDraftLatency(Number(e.target.value))}
              onMouseUp={() => commitParams(draftLatency, draftClip)}
              onTouchEnd={() => commitParams(draftLatency, draftClip)}
              onKeyUp={() => commitParams(draftLatency, draftClip)}
              style={{
                background: `linear-gradient(to right, #ffa16c 0%, #ffa16c ${latPct}%, rgba(134,143,151,0.22) ${latPct}%, rgba(134,143,151,0.22) 100%)`,
              }}
              className="fey-slider w-full"
              aria-label="Copy latency in seconds"
            />
            <div className="flex flex-wrap gap-1.5">
              {LATENCY_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setDraftLatency(preset);
                    commitParams(preset, draftClip);
                  }}
                  className={`tnum rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                    draftLatency === preset
                      ? 'border border-[#ffa16c]/70 bg-[#ffa16c]/10 text-[#ffa16c]'
                      : 'border border-white/10 text-[#868f97] hover:text-white'
                  }`}
                >
                  {preset}s
                </button>
              ))}
            </div>
          </div>

          <div className="fey-well p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="inline-flex items-center gap-1.5 text-[#cccccc]">
                <DollarSign className="h-3.5 w-3.5 text-[#479ffa]" />
                Your Clip Size
              </span>
              <span className="tnum font-semibold text-white">
                {formatUsd(draftClip)}
              </span>
            </div>
            <input
              type="range"
              min={100}
              max={10000}
              step={100}
              value={draftClip}
              onChange={(e) => setDraftClip(Number(e.target.value))}
              onMouseUp={() => commitParams(draftLatency, draftClip)}
              onTouchEnd={() => commitParams(draftLatency, draftClip)}
              onKeyUp={() => commitParams(draftLatency, draftClip)}
              style={{
                background: `linear-gradient(to right, #479ffa 0%, #479ffa ${clipPct}%, rgba(134,143,151,0.22) ${clipPct}%, rgba(134,143,151,0.22) 100%)`,
              }}
              className="fey-slider w-full"
              aria-label="Your clip size in USD"
            />
            <div className="flex flex-wrap gap-1.5">
              {CLIP_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setDraftClip(preset);
                    commitParams(draftLatency, preset);
                  }}
                  className={`tnum rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                    draftClip === preset
                      ? 'border border-[#479ffa]/70 bg-[#479ffa]/10 text-white'
                      : 'border border-white/10 text-[#868f97] hover:text-white'
                  }`}
                >
                  {formatUsd(preset, true)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Chart Canvas */}
      <div className="relative h-[300px] w-full rounded-[12px] border border-white/[0.06] bg-[#131313] p-3 pt-4">
        {loading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center rounded-[12px] bg-[#0b0b0b]/70 backdrop-blur-[2px]">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#525252] bg-[#191919] px-4 py-1.5 text-[12px] text-white shadow-lg">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#ffa16c]" />
              Re-simulating fills…
            </div>
          </div>
        )}

        {tab === 'equity' ? (
          equitySeries.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={equitySeries}
                margin={{ top: 12, right: 14, left: 2, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="feyWhaleGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4da3ff" stopOpacity={0.48} />
                    <stop offset="55%" stopColor="#4da3ff" stopOpacity={0.14} />
                    <stop offset="100%" stopColor="#4da3ff" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="feyKrillGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ff9457" stopOpacity={0.5} />
                    <stop offset="55%" stopColor="#ff9457" stopOpacity={0.14} />
                    <stop offset="100%" stopColor="#ff9457" stopOpacity={0} />
                  </linearGradient>
                  <filter id="glowBlue" x="-10%" y="-10%" width="120%" height="120%">
                    <feGaussianBlur stdDeviation="3.2" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <filter id="glowEmber" x="-10%" y="-10%" width="120%" height="120%">
                    <feGaussianBlur stdDeviation="3.4" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                <CartesianGrid
                  strokeDasharray="2 4"
                  stroke="rgba(255,255,255,0.06)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#868f97', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                  tickLine={false}
                  minTickGap={30}
                  dy={6}
                />
                <YAxis
                  tick={{ fill: '#868f97', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={66}
                  tickFormatter={(v) => formatSignedUsd(Number(v), true)}
                />
                <ReferenceLine
                  y={0}
                  stroke="rgba(255,255,255,0.22)"
                  strokeDasharray="3 3"
                />
                <Tooltip
                  cursor={{
                    stroke: 'rgba(255,255,255,0.22)',
                    strokeWidth: 1,
                    strokeDasharray: '3 3',
                  }}
                  content={<EquityTooltip latencySec={latencySec} />}
                />
                <Area
                  type="monotone"
                  dataKey="whaleCumPnl"
                  stroke="#4da3ff"
                  strokeWidth={2.75}
                  fill="url(#feyWhaleGrad)"
                  filter="url(#glowBlue)"
                  dot={false}
                  activeDot={{
                    r: 5.5,
                    fill: '#4da3ff',
                    stroke: '#0b0b0b',
                    strokeWidth: 2,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="krillCumPnl"
                  stroke="#ff9457"
                  strokeWidth={2.75}
                  fill="url(#feyKrillGrad)"
                  filter="url(#glowEmber)"
                  dot={false}
                  activeDot={{
                    r: 5.5,
                    fill: '#ff9457',
                    stroke: '#0b0b0b',
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center p-6 text-center text-[13px] text-[#868f97]">
              No matched round-trip trades available to plot an equity curve for this wallet.
            </div>
          )
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={decayCurve}
              margin={{ top: 12, right: 14, left: 2, bottom: 4 }}
              barCategoryGap="24%"
            >
              <defs>
                <linearGradient id="barBlue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#70b8ff" stopOpacity={1} />
                  <stop offset="100%" stopColor="#2c7be5" stopOpacity={0.55} />
                </linearGradient>
                <linearGradient id="barGrowth" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#5ef2bd" stopOpacity={1} />
                  <stop offset="100%" stopColor="#1fa87a" stopOpacity={0.55} />
                </linearGradient>
                <linearGradient id="barNeg" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ff8a98" stopOpacity={1} />
                  <stop offset="100%" stopColor="#d9485b" stopOpacity={0.55} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="2 4"
                stroke="rgba(255,255,255,0.06)"
                vertical={false}
              />
              <XAxis
                dataKey="latencySec"
                tick={{ fill: '#868f97', fontSize: 11 }}
                axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                tickLine={false}
                tickFormatter={(v) => (v === 0 ? '0s (Whale)' : `+${v}s`)}
                dy={6}
              />
              <YAxis
                tick={{ fill: '#868f97', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={66}
                tickFormatter={(v) => formatSignedUsd(Number(v), true)}
              />
              <ReferenceLine
                y={0}
                stroke="rgba(255,255,255,0.22)"
                strokeDasharray="3 3"
              />
              <Tooltip
                cursor={{ fill: 'rgba(255,255,255,0.035)' }}
                content={<DecayTooltip />}
              />
              <Bar dataKey="krillPnlUsd" radius={[8, 8, 2, 2]} maxBarSize={48}>
                {decayCurve.map((entry) => {
                  const isSelected = entry.latencySec === latencySec;
                  const fillUrl =
                    entry.latencySec === 0
                      ? 'url(#barBlue)'
                      : entry.krillPnlUsd < 0
                        ? 'url(#barNeg)'
                        : 'url(#barGrowth)';
                  return (
                    <Cell
                      key={entry.latencySec}
                      fill={fillUrl}
                      stroke={isSelected ? '#ffffff' : 'transparent'}
                      strokeWidth={isSelected ? 1.5 : 0}
                    />
                  );
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Latency Retention Micro-Strip (when in Decay tab) */}
      {tab === 'decay' && decayCurve.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {decayCurve.map((pt) => {
            const active = pt.latencySec === latencySec;
            return (
              <button
                key={pt.latencySec}
                type="button"
                onClick={() => {
                  if (pt.latencySec > 0) {
                    setDraftLatency(pt.latencySec);
                    commitParams(pt.latencySec, draftClip);
                  }
                }}
                className={`rounded-[10px] border px-2.5 py-2 text-left transition ${
                  active
                    ? 'border-[#ff9457]/75 bg-[#ff9457]/12 shadow-[0_0_16px_rgba(255,148,87,0.2)]'
                    : 'border-white/[0.06] bg-[#131313]/70 hover:border-[#ff9457]/35'
                }`}
              >
                <div className="tnum text-[10px] text-[#868f97]">
                  {pt.latencySec === 0 ? '0s Base' : `+${pt.latencySec}s`}
                </div>
                <div
                  className={`tnum mt-0.5 text-[13px] font-semibold ${
                    pt.alphaRetentionPct >= 70
                      ? 'text-[#34d399]'
                      : pt.alphaRetentionPct >= 40
                        ? 'text-[#ff9457]'
                        : 'text-[#f26d7d]'
                  }`}
                >
                  {formatPct(pt.alphaRetentionPct)}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Footer Attribution */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3 text-[11px] text-[#868f97]">
        <span>
          Deterministic simulation using real onchain swap fills &amp; 1m pool candles
        </span>
        <span>
          OHLCV &amp; swap fills via{' '}
          <a
            href="https://www.coingecko.com/en/api"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#cccccc] underline decoration-[#525252] underline-offset-2 hover:text-[#ffa16c]"
          >
            CoinGecko API
          </a>
        </span>
      </div>
    </section>
  );
}
