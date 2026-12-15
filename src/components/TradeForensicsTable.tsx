'use client';

import React, { useMemo, useState } from 'react';
import { ExternalLink, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  formatShortTimestamp,
  formatSignedUsd,
  formatTokenPrice,
  formatUsd,
} from '@/lib/format';
import type { SimulatedTrade } from '@/lib/types';

interface TradeForensicsTableProps {
  trades: SimulatedTrade[];
  shieldActive: boolean;
  clipSizeUsd?: number;
}

type TradeFilter = 'all' | 'allowed' | 'blocked' | 'buy' | 'sell';

export function TradeForensicsTable({
  trades,
  shieldActive,
  clipSizeUsd,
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
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div>
          <h1 className="fey-heading text-[26px] text-white">
            Trade history
          </h1>
          {clipSizeUsd !== undefined && (
            <p className="tnum mt-0.5 text-[13px] text-[#868f97]">
              Replayed at {formatUsd(clipSizeUsd, true)} per trade using this wallet&apos;s recent swaps.
            </p>
          )}
        </div>

        <div className="kb-tab-group" role="tablist" aria-label="Filter trades">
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
              role="tab"
              aria-selected={filter === item.id}
              data-active={filter === item.id}
              onClick={() => {
                setFilter(item.id);
                setVisibleCount(20);
              }}
              className="kb-tab text-[13px]"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {shownTrades.length === 0 ? (
        <div className="kb-surface p-8 text-center text-[14px] text-[#8a939e]">
          No trades match the current filter.
        </div>
      ) : (
        <div className="kb-surface overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-white/[0.08] text-[12px] font-medium text-[#868f97]">
                <th className="px-4 py-3">Time</th>
                <th className="px-3 py-3">Side</th>
                <th className="px-3 py-3">Token</th>
                <th className="px-3 py-3 text-right">Pool size</th>
                <th className="px-3 py-3 text-right">Whale price</th>
                <th className="px-3 py-3 text-right">Your price</th>
                <th className="px-3 py-3 text-right">Extra cost</th>
                <th className="px-3 py-3 text-right">Your profit</th>
                <th className="px-4 py-3 text-right">Shield / Tx</th>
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
                    className={`transition-colors duration-150 hover:bg-white/[0.03] ${
                      blocked ? 'opacity-45' : ''
                    }`}
                  >
                    <td className="tnum whitespace-nowrap px-4 py-3 text-[12px] text-[#8a939e]">
                      {formatShortTimestamp(trade.timestamp)}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                          isBuy
                            ? 'bg-[#34d399]/15 text-[#34d399]'
                            : 'bg-[#f26d7d]/15 text-[#f26d7d]'
                        }`}
                      >
                        {trade.kind}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-white">
                        ${trade.tokenSymbol}
                      </div>
                      <div className="text-[12px] text-[#8a939e]">
                        {trade.poolDex || 'Solana DEX'},{' '}
                        <span className="tnum">
                          {formatUsd(trade.whaleVolumeUsd, true)}
                        </span>
                      </div>
                    </td>
                    <td className="tnum whitespace-nowrap px-3 py-3 text-right">
                      <span
                        className={
                          thinPool ? 'text-[#ff8547]' : 'text-[#cfd5db]'
                        }
                      >
                        {formatUsd(trade.poolLiquidityUsd, true)}
                      </span>
                    </td>
                    <td className="tnum whitespace-nowrap px-3 py-3 text-right text-[#cfd5db]">
                      {formatTokenPrice(trade.whalePriceUsd)}
                    </td>
                    <td className="tnum whitespace-nowrap px-3 py-3 text-right text-white">
                      {formatTokenPrice(trade.krillFillPriceUsd)}
                    </td>
                    <td className="tnum whitespace-nowrap px-3 py-3 text-right">
                      <span
                        className={
                          trade.totalDragBps > 200
                            ? 'text-[#e06c75]'
                            : trade.totalDragBps > 60
                              ? 'text-[#ffa16c]'
                              : 'text-[#4ebe96]'
                        }
                      >
                        {trade.totalDragBps > 0 ? '+' : ''}
                        {(trade.totalDragBps / 100).toFixed(2)}%
                      </span>
                      <div className="text-[11px] text-[#868f97]">
                        {(trade.latencyDriftBps / 100).toFixed(2)}% late ·{' '}
                        {(trade.slippageBps / 100).toFixed(2)}% fee
                      </div>
                    </td>
                    <td className="tnum whitespace-nowrap px-3 py-3 text-right">
                      {trade.whalePnlUsd === 0 && trade.krillPnlUsd === 0 ? (
                        <span className="text-[#868f97]">Still open</span>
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
                          <div className="text-[11px] text-[#868f97]">
                            Whale {formatSignedUsd(trade.whalePnlUsd, true)}
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {shieldActive &&
                          (blocked ? (
                            <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#f26d7d]">
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Blocked
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#34d399]">
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Pass
                            </span>
                          ))}

                        {trade.txHash && (
                          <a
                            href={`https://solscan.io/tx/${trade.txHash}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center text-[#8a939e] transition-colors duration-150 hover:text-white"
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
            className="kb-btn-ghost px-5 py-2 text-[13px] font-medium"
          >
            Show more trades ({filteredTrades.length - visibleCount} remaining)
          </button>
        </div>
      )}
    </section>
  );
}
