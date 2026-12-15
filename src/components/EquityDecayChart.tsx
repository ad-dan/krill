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
const CLIP_PRESETS = [10, 25, 50, 100];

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
    <div className="min-w-[210px] rounded-[10px] border border-white/15 bg-[#121212] p-3">
      <div className="mb-2 border-b border-white/[0.08] pb-1.5 text-[12px] font-medium text-[#8a939e]">
        {label}
      </div>
      <div className="space-y-1.5 text-[13px]">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-2 text-[#cccccc]">
            <span className="h-2 w-2 rounded-full bg-[#479ffa]" />
            Whale profit
          </span>
          <span className="tnum font-semibold text-white">
            {formatSignedUsd(whaleVal)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-2 text-[#cccccc]">
            <span className="h-2 w-2 rounded-full bg-[#ffa16c]" />
            Your profit (+{latencySec}s)
          </span>
          <span
            className={`tnum font-semibold ${
              krillVal >= 0 ? 'text-[#4ebe96]' : 'text-[#e06c75]'
            }`}
          >
            {formatSignedUsd(krillVal)}
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between gap-4 border-t border-white/[0.08] pt-1.5 text-[12px]">
          <span className="text-[#868f97]">Lost to delay</span>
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
    <div className="min-w-[210px] rounded-[10px] border border-white/15 bg-[#121212] p-3">
      <div className="mb-2 flex items-center justify-between border-b border-white/[0.08] pb-1.5 text-[12px]">
        <span className="font-medium text-white">
          {pt.latencySec === 0
            ? 'Same time as whale (0s)'
            : `${pt.latencySec}s late`}
        </span>
        <span className="tnum text-[#868f97]">
          {(pt.avgSlippageBps / 100).toFixed(2)}% slippage
        </span>
      </div>
      <div className="space-y-1.5 text-[13px]">
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#868f97]">Your profit</span>
          <span
            className={`tnum font-semibold ${
              pt.krillPnlUsd >= 0 ? 'text-[#4ebe96]' : 'text-[#e06c75]'
            }`}
          >
            {formatSignedUsd(pt.krillPnlUsd)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#868f97]">Return on sold</span>
          <span
            className={`tnum font-semibold ${
              pt.krillRoiPct >= 0 ? 'text-[#4ebe96]' : 'text-[#e06c75]'
            }`}
          >
            {formatPct(pt.krillRoiPct, true)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#868f97]">Profit kept</span>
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
  const clipPct = Math.max(0, Math.min(100, ((draftClip - 10) / (100 - 10)) * 100));

  return (
    <section className="space-y-5 border-b border-white/[0.08] pb-8">
      {/* Direct Heading + Segmented Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="fey-heading text-[20px] text-white">
          Whale profit vs. your profit
        </h2>

        <div className="kb-tab-group" role="tablist" aria-label="Chart view">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'equity'}
            data-active={tab === 'equity'}
            onClick={() => setTab('equity')}
            className="kb-tab text-[13px]"
          >
            Profit over time
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'decay'}
            data-active={tab === 'decay'}
            onClick={() => setTab('decay')}
            className="kb-tab text-[13px]"
          >
            Cost of waiting
          </button>
        </div>
      </div>

      {/* Open Telemetry Strip (No Nested Card Boxes) */}
      <div className="grid grid-cols-1 gap-4 border-y border-white/[0.08] py-4 sm:grid-cols-3 sm:divide-x sm:divide-white/[0.08]">
        <div>
          <div className="flex items-center justify-between gap-2 text-[13px] text-[#868f97]">
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#479ffa]" />
              Whale total
            </span>
            {summary.closedCostBasisUsd > 0 && (
              <span
                className={`tnum font-medium ${
                  summary.whaleRoiPct >= 0 ? 'text-[#4ebe96]' : 'text-[#e06c75]'
                }`}
              >
                {formatPct(summary.whaleRoiPct, true)}
              </span>
            )}
          </div>
          <div className="tnum mt-1 text-[22px] font-bold tracking-[-0.04em] text-white">
            {formatSignedUsd(summary.whaleRealizedPnlUsd, true)}
          </div>
        </div>

        <div className="sm:pl-5">
          <div className="flex items-center justify-between gap-2 text-[13px] text-[#868f97]">
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#ffa16c]" />
              Your total ({latencySec}s late)
            </span>
            {summary.closedCostBasisUsd > 0 && (
              <span
                className={`tnum font-medium ${
                  summary.krillRoiPct >= 0 ? 'text-[#4ebe96]' : 'text-[#e06c75]'
                }`}
              >
                {formatPct(summary.krillRoiPct, true)}
              </span>
            )}
          </div>
          <div
            className={`tnum mt-1 text-[22px] font-bold tracking-[-0.04em] ${
              summary.krillRealizedPnlUsd >= 0
                ? 'text-[#4ebe96]'
                : 'text-[#e06c75]'
            }`}
          >
            {formatSignedUsd(summary.krillRealizedPnlUsd, true)}
          </div>
        </div>

        <div className="sm:pl-5">
          <div className="flex items-center justify-between text-[13px] text-[#868f97]">
            <span>Lost to delay</span>
            <span className="tnum text-[#ffa16c]">
              {formatPct(summary.alphaDecayPct)} lost
            </span>
          </div>
          <div
            className={`tnum mt-1 text-[22px] font-bold tracking-[-0.04em] ${
              pnlGap < 0 ? 'text-[#e06c75]' : 'text-[#4ebe96]'
            }`}
          >
            {formatSignedUsd(pnlGap, true)}
          </div>
        </div>
      </div>

      {/* Tactile Range Controls */}
      {!compactControls && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[13px]">
              <span className="inline-flex items-center gap-1.5 text-[#cccccc]">
                <Clock className="h-3.5 w-3.5 text-[#ffa16c]" />
                How late you buy
              </span>
              <span className="tnum font-semibold text-[#ffa16c]">
                {draftLatency}s late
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
                background: `linear-gradient(to right, #ffa16c 0%, #ffa16c ${latPct}%, rgba(255,255,255,0.12) ${latPct}%, rgba(255,255,255,0.12) 100%)`,
              }}
              className="fey-slider w-full"
              aria-label="Entry delay in seconds"
            />
            <div className="kb-tab-group" role="radiogroup" aria-label="Entry delay presets">
              {LATENCY_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  role="radio"
                  aria-checked={draftLatency === preset}
                  data-active={draftLatency === preset}
                  onClick={() => {
                    setDraftLatency(preset);
                    commitParams(preset, draftClip);
                  }}
                  className="kb-tab tnum text-[12px]"
                >
                  +{preset}s
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[13px]">
              <span className="inline-flex items-center gap-1.5 text-[#cccccc]">
                <DollarSign className="h-3.5 w-3.5 text-[#479ffa]" />
                Amount per trade
              </span>
              <span className="tnum font-semibold text-white">
                {formatUsd(draftClip, true)} / trade
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={draftClip}
              onChange={(e) => setDraftClip(Number(e.target.value))}
              onMouseUp={() => commitParams(draftLatency, draftClip)}
              onTouchEnd={() => commitParams(draftLatency, draftClip)}
              onKeyUp={() => commitParams(draftLatency, draftClip)}
              style={{
                background: `linear-gradient(to right, #479ffa 0%, #479ffa ${clipPct}%, rgba(255,255,255,0.12) ${clipPct}%, rgba(255,255,255,0.12) 100%)`,
              }}
              className="fey-slider w-full"
              aria-label="Amount per trade in USD"
            />
            <div className="kb-tab-group" role="radiogroup" aria-label="Amount per trade presets">
              {CLIP_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  role="radio"
                  aria-checked={draftClip === preset}
                  data-active={draftClip === preset}
                  onClick={() => {
                    setDraftClip(preset);
                    commitParams(draftLatency, preset);
                  }}
                  className="kb-tab tnum text-[12px]"
                >
                  {formatUsd(preset, true)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Chart Surface */}
      <div className="kb-surface relative h-[300px] w-full p-3 pt-4">
        {loading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center rounded-[14px] bg-[#0b0b0b]/75 backdrop-blur-[2px]">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#121212] px-4 py-1.5 text-[13px] text-white">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#ffa16c]" />
              Updating numbers…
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
                    <stop offset="0%" stopColor="#479ffa" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#479ffa" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="feyKrillGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ffa16c" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#ffa16c" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="2 4"
                  stroke="rgba(255,255,255,0.06)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#8a939e', fontSize: 12 }}
                  axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                  tickLine={false}
                  minTickGap={30}
                  dy={6}
                />
                <YAxis
                  tick={{ fill: '#8a939e', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                  tickFormatter={(v) => formatSignedUsd(Number(v), true)}
                />
                <ReferenceLine
                  y={0}
                  stroke="rgba(255,255,255,0.2)"
                  strokeDasharray="3 3"
                />
                <Tooltip
                  cursor={{
                    stroke: 'rgba(255,255,255,0.2)',
                    strokeWidth: 1,
                    strokeDasharray: '3 3',
                  }}
                  content={<EquityTooltip latencySec={latencySec} />}
                />
                <Area
                  type="monotone"
                  dataKey="whaleCumPnl"
                  stroke="#479ffa"
                  strokeWidth={2.25}
                  fill="url(#feyWhaleGrad)"
                  dot={false}
                  activeDot={{
                    r: 4.5,
                    fill: '#479ffa',
                    stroke: '#0b0b0b',
                    strokeWidth: 2,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="krillCumPnl"
                  stroke="#ffa16c"
                  strokeWidth={2.25}
                  fill="url(#feyKrillGrad)"
                  dot={false}
                  activeDot={{
                    r: 4.5,
                    fill: '#ffa16c',
                    stroke: '#0b0b0b',
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center p-6 text-center text-[14px] text-[#868f97]">
              Not enough closed trades yet to draw a profit chart for this wallet.
            </div>
          )
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={decayCurve}
              margin={{ top: 12, right: 14, left: 2, bottom: 4 }}
              barCategoryGap="24%"
            >
              <CartesianGrid
                strokeDasharray="2 4"
                stroke="rgba(255,255,255,0.06)"
                vertical={false}
              />
              <XAxis
                dataKey="latencySec"
                tick={{ fill: '#8a939e', fontSize: 12 }}
                axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                tickLine={false}
                tickFormatter={(v) => (v === 0 ? 'Whale (0s)' : `+${v}s`)}
                dy={6}
              />
              <YAxis
                tick={{ fill: '#8a939e', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                width={68}
                tickFormatter={(v) => formatSignedUsd(Number(v), true)}
              />
              <ReferenceLine
                y={0}
                stroke="rgba(255,255,255,0.2)"
                strokeDasharray="3 3"
              />
              <Tooltip
                cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                content={<DecayTooltip />}
              />
              <Bar dataKey="krillPnlUsd" radius={[6, 6, 2, 2]} maxBarSize={48}>
                {decayCurve.map((entry) => {
                  const isSelected = entry.latencySec === latencySec;
                  const fillColor =
                    entry.latencySec === 0
                      ? '#4da3ff'
                      : entry.krillPnlUsd < 0
                        ? '#f26d7d'
                        : '#34d399';
                  return (
                    <Cell
                      key={entry.latencySec}
                      fill={fillColor}
                      fillOpacity={isSelected ? 1 : 0.78}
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

      {/* Latency Retention Interactive Row */}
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
                className={`rounded-[10px] border px-3 py-2 text-left transition-colors duration-150 ${
                  active
                    ? 'border-[#ff8547] bg-[#171717]'
                    : 'border-white/[0.08] bg-[#121212] hover:border-white/25'
                }`}
              >
                <div className="tnum text-[12px] text-[#868f97]">
                  {pt.latencySec === 0 ? 'Whale (0s)' : `+${pt.latencySec}s`}
                </div>
                <div
                  className={`tnum mt-0.5 text-[14px] font-semibold ${
                    pt.alphaRetentionPct >= 70
                      ? 'text-[#34d399]'
                      : pt.alphaRetentionPct >= 40
                        ? 'text-[#ff8547]'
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

      {/* Attribution Line */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#868f97]">
        <span>
          Replayed from real trades and 1-minute prices.
        </span>
        <span>
          Market &amp; onchain data powered by{' '}
          <a
            href="https://www.coingecko.com/en/api"
            target="_blank"
            rel="noopener noreferrer"
            className="text-white underline decoration-[#ffa16c] underline-offset-4 transition-colors duration-150 hover:text-[#ffa16c]"
          >
            CoinGecko API
          </a>
        </span>
      </div>
    </section>
  );
}
