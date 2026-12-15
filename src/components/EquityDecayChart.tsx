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
const CLIP_PRESETS = [25, 50, 100, 250, 500];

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

  return (
    <section className="fey-card p-5 space-y-5">
      {/* Header + Fey Pill Nav Tabs (Signal Blue bottom border on active) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium text-[#868f97]">
            Execution Simulation
          </p>
          <h3 className="fey-heading mt-0.5 text-[18px] text-white">
            Whale vs. Krill Reality Curve
          </h3>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setTab('equity')}
            className={`pb-1 text-[13px] font-medium transition border-b ${
              tab === 'equity'
                ? 'border-[#479ffa] text-white'
                : 'border-transparent text-[#868f97] hover:text-[#cccccc]'
            }`}
          >
            Equity Curve
          </button>
          <button
            type="button"
            onClick={() => setTab('decay')}
            className={`pb-1 text-[13px] font-medium transition border-b ${
              tab === 'decay'
                ? 'border-[#479ffa] text-white'
                : 'border-transparent text-[#868f97] hover:text-[#cccccc]'
            }`}
          >
            Latency Decay
          </button>
        </div>
      </div>

      {/* Sliders */}
      {!compactControls && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="fey-well p-3 space-y-2.5">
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
                      ? 'border border-[#ffa16c]/60 text-[#ffa16c]'
                      : 'border border-white/10 text-[#868f97] hover:text-white'
                  }`}
                >
                  {preset}s
                </button>
              ))}
            </div>
          </div>

          <div className="fey-well p-3 space-y-2.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="inline-flex items-center gap-1.5 text-[#cccccc]">
                <DollarSign className="h-3.5 w-3.5 text-[#cccccc]" />
                Your Clip Size
              </span>
              <span className="tnum font-semibold text-white">
                {formatUsd(draftClip)}
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={1000}
              step={10}
              value={draftClip}
              onChange={(e) => setDraftClip(Number(e.target.value))}
              onMouseUp={() => commitParams(draftLatency, draftClip)}
              onTouchEnd={() => commitParams(draftLatency, draftClip)}
              onKeyUp={() => commitParams(draftLatency, draftClip)}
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
                      ? 'border border-white/60 text-white'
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

      {/* Chart Area */}
      <div className="relative h-[265px] w-full">
        {loading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center rounded-[12px] bg-[#0b0b0b]/70 backdrop-blur-[2px]">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#525252] bg-[#131313] px-3.5 py-1.5 text-[12px] text-[#cccccc]">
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
                margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="feyWhaleFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#479ffa" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#479ffa" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="feyKrillFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ffa16c" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#ffa16c" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.06)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#868f97', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                  tickLine={false}
                  minTickGap={28}
                />
                <YAxis
                  tick={{ fill: '#868f97', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={62}
                  tickFormatter={(v) => formatSignedUsd(Number(v), true)}
                />
                <ReferenceLine
                  y={0}
                  stroke="rgba(255,255,255,0.18)"
                  strokeDasharray="4 4"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#131313',
                    border: '1px solid #525252',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#ffffff',
                  }}
                  formatter={(value, name) => [
                    formatSignedUsd(Number(value)),
                    name === 'whaleCumPnl'
                      ? 'Whale Cumulative PnL'
                      : `Krill Sim (+${latencySec}s)`,
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="whaleCumPnl"
                  stroke="#479ffa"
                  strokeWidth={2}
                  fill="url(#feyWhaleFill)"
                  dot={false}
                  activeDot={{ r: 4, fill: '#479ffa' }}
                />
                <Area
                  type="monotone"
                  dataKey="krillCumPnl"
                  stroke="#ffa16c"
                  strokeWidth={2}
                  fill="url(#feyKrillFill)"
                  dot={false}
                  activeDot={{ r: 4, fill: '#ffa16c' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="fey-well flex h-full items-center justify-center p-6 text-center text-[13px] text-[#868f97]">
              No matched round-trip trades available to plot an equity curve for this wallet.
            </div>
          )
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={decayCurve}
              margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="rgba(255,255,255,0.06)"
                vertical={false}
              />
              <XAxis
                dataKey="latencySec"
                tick={{ fill: '#868f97', fontSize: 11 }}
                axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                tickLine={false}
                tickFormatter={(v) => `${v}s`}
              />
              <YAxis
                tick={{ fill: '#868f97', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={62}
                tickFormatter={(v) => formatSignedUsd(Number(v), true)}
              />
              <ReferenceLine
                y={0}
                stroke="rgba(255,255,255,0.18)"
                strokeDasharray="4 4"
              />
              <Tooltip
                cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                contentStyle={{
                  backgroundColor: '#131313',
                  border: '1px solid #525252',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: '#ffffff',
                }}
                labelFormatter={(l) => `Copy Latency: +${l}s`}
                formatter={(value, _name, item) => {
                  const pt = item?.payload as DecayPoint | undefined;
                  return [
                    `${formatSignedUsd(Number(value))} (${formatPct(pt?.alphaRetentionPct ?? 0)} retained · ~${Math.round(pt?.avgSlippageBps ?? 0)} bps slip)`,
                    'Krill Simulated PnL',
                  ];
                }}
              />
              <Bar dataKey="krillPnlUsd" radius={[6, 6, 0, 0]} maxBarSize={42}>
                {decayCurve.map((entry) => {
                  const fill =
                    entry.latencySec === 0
                      ? '#479ffa'
                      : entry.krillPnlUsd < 0
                        ? '#e06c75'
                        : '#4ebe96';
                  return <Cell key={entry.latencySec} fill={fill} fillOpacity={0.88} />;
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Legend + Attribution */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3 text-[12px] text-[#868f97]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#479ffa]" />
            Whale ({formatSignedUsd(summary.whaleRealizedPnlUsd, true)})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#ffa16c]" />
            Krill Sim ({formatSignedUsd(summary.krillRealizedPnlUsd, true)})
          </span>
          <span className="tnum text-[#cccccc]">
            Drag Δ:{' '}
            <strong
              className={pnlGap < 0 ? 'text-[#e06c75]' : 'text-[#4ebe96]'}
            >
              {formatSignedUsd(pnlGap, true)}
            </strong>
          </span>
        </div>

        <span className="text-[11px]">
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
