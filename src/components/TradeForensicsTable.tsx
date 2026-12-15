'use client';

import React, { useMemo, useState } from 'react';
import {
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  formatBps,
  formatShortTimestamp,
  formatSignedUsd,
  formatTokenPrice,
  formatUsd,
} from '@/lib/format';
import type { SimulatedTrade } from '@/lib/types';

interface TradeForensicsTableProps {
  trades: SimulatedTrade[];
  shieldActive: boolean;
}

type TradeFilter = 'all' | 'allowed' | 'blocked' | 'buy' | 'sell';

export function TradeForensicsTable({
  trades,
  shieldActive,
}: TradeForensicsTableProps) {
  const [filter, setFilter] = useState<TradeFilter>('all');
  const [visibleCount, setVisibleCount] = useState(20);

  const blockedCount = useMemo(
    () => trades.filter((t) => t.blockedByShield).length,
    [trades]
  );

  const filteredTrades = useMemo(() => {
    return trades.filter((t) => {
      if (filter === 'allowed') return !t.blockedByShield;
      if (filter === 'blocked') return Boolean(t.blockedByShield);
      if (filter === 'buy') return t.kind === 'buy';
      if (filter === 'sell') return t.kind === 'sell';
      return true;
    });
  }, [trades, filter]);

  const shownTrades = filteredTrades.slice(0, visibleCount);

  return (
    <section className="fey-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium text-[#868f97]">
            Trade-by-Trade Forensics
          </p>
          <h3 className="fey-heading mt-0.5 text-[18px] text-white">
            Whale Fill vs. Krill Simulated Execution
          </h3>
        </div>

        {/* Fey Pill Nav Filter Bar */}
        <div className="flex flex-wrap items-center gap-3">
          {(
            [
              { id: 'all', label: `All (${trades.length})` },
              ...(shieldActive
                ? [
                    {
                      id: 'allowed' as const,
                      label: `Allowed (${trades.length - blockedCount})`,
                    },
                    {
                      id: 'blocked' as const,
                      label: `Blocked (${blockedCount})`,
                    },
                  ]
                : []),
              { id: 'buy', label: 'Buys' },
              { id: 'sell', label: 'Sells' },
            ] as { id: TradeFilter; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setFilter(item.id);
                setVisibleCount(20);
              }}
              className={`pb-1 text-[12px] font-medium transition border-b-2 ${
                filter === item.id
                  ? 'border-[#ff9457] text-[#ffb085]'
                  : 'border-transparent text-[#868f97] hover:text-[#cccccc]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {shownTrades.length === 0 ? (
        <div className="fey-well p-8 text-center text-[13px] text-[#868f97]">
          No trades match the current filter.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[10px] border border-white/[0.07] bg-[#131313]">
          <table className="w-full min-w-[820px] border-collapse text-left text-[12px]">
            <thead>
              <tr className="border-b border-white/[0.07] bg-[#0b0b0b] text-[11px] font-medium text-[#868f97]">
                <th className="px-3.5 py-2.5">Time</th>
                <th className="px-3 py-2.5">Side</th>
                <th className="px-3 py-2.5">Token / DEX</th>
                <th className="px-3 py-2.5 text-right">Pool Liq</th>
                <th className="px-3 py-2.5 text-right">Whale Fill</th>
                <th className="px-3 py-2.5 text-right">Krill Sim</th>
                <th className="px-3 py-2.5 text-right">Total Drag</th>
                <th className="px-3 py-2.5 text-right">Trade PnL</th>
                <th className="px-3.5 py-2.5 text-right">Shield / Tx</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {shownTrades.map((trade, idx) => {
                const isBuy = trade.kind === 'buy';
                const thinPool = trade.poolLiquidityUsd < 100_000;
                const blocked = Boolean(trade.blockedByShield);

                return (
                  <tr
                    key={`${trade.txHash}-${idx}`}
                    className={`transition hover:bg-white/[0.025] ${
                      blocked ? 'opacity-45' : ''
                    }`}
                  >
                    <td className="tnum whitespace-nowrap px-3.5 py-2.5 text-[11px] text-[#868f97]">
                      {formatShortTimestamp(trade.timestamp)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase ${
                          isBuy
                            ? 'bg-[#4ebe96] text-white'
                            : 'bg-[#e06c75]/20 text-[#e06c75]'
                        }`}
                      >
                        {trade.kind}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-white">
                        ${trade.tokenSymbol}
                      </div>
                      <div className="text-[11px] text-[#868f97]">
                        {trade.poolDex || 'Solana DEX'} ·{' '}
                        <span className="tnum">
                          {formatUsd(trade.whaleVolumeUsd, true)}
                        </span>
                      </div>
                    </td>
                    <td className="tnum whitespace-nowrap px-3 py-2.5 text-right">
                      <span
                        className={
                          thinPool ? 'text-[#ffa16c]' : 'text-[#cccccc]'
                        }
                      >
                        {formatUsd(trade.poolLiquidityUsd, true)}
                      </span>
                    </td>
                    <td className="tnum whitespace-nowrap px-3 py-2.5 text-right text-[#cccccc]">
                      {formatTokenPrice(trade.whalePriceUsd)}
                    </td>
                    <td className="tnum whitespace-nowrap px-3 py-2.5 text-right text-white">
                      {formatTokenPrice(trade.krillFillPriceUsd)}
                    </td>
                    <td className="tnum whitespace-nowrap px-3 py-2.5 text-right">
                      <span
                        className={
                          trade.totalDragBps > 200
                            ? 'text-[#e06c75]'
                            : trade.totalDragBps > 60
                              ? 'text-[#ffa16c]'
                              : 'text-[#4ebe96]'
                        }
                      >
                        {formatBps(trade.totalDragBps)}
                      </span>
                      <div className="text-[10px] text-[#868f97]">
                        {Math.round(trade.latencyDriftBps)}L +{' '}
                        {Math.round(trade.slippageBps)}S
                      </div>
                    </td>
                    <td className="tnum whitespace-nowrap px-3 py-2.5 text-right">
                      {trade.whalePnlUsd === 0 && trade.krillPnlUsd === 0 ? (
                        <span className="text-[#525252]">Open leg</span>
                      ) : (
                        <div>
                          <div
                            className={
                              trade.krillPnlUsd >= 0
                                ? 'text-[#4ebe96]'
                                : 'text-[#e06c75]'
                            }
                          >
                            {formatSignedUsd(trade.krillPnlUsd, true)}
                          </div>
                          <div className="text-[10px] text-[#868f97]">
                            Whale {formatSignedUsd(trade.whalePnlUsd, true)}
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {shieldActive &&
                          (blocked ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#e06c75]/45 px-2 py-0.5 text-[10px] text-[#e06c75]">
                              <ShieldAlert className="h-3 w-3" />
                              Blocked
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#4ebe96]/45 px-2 py-0.5 text-[10px] text-[#4ebe96]">
                              <ShieldCheck className="h-3 w-3" />
                              Pass
                            </span>
                          ))}

                        {trade.txHash && (
                          <a
                            href={`https://solscan.io/tx/${trade.txHash}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center text-[#868f97] hover:text-white"
                            title="Inspect transaction on Solscan"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {filteredTrades.length > visibleCount && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setVisibleCount((n) => n + 25)}
            className="fey-pill-ghost px-4 py-1.5 text-[12px] font-medium"
          >
            Show more trades ({filteredTrades.length - visibleCount} remaining)
          </button>
        </div>
      )}
    </section>
  );
}
