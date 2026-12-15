'use client';

import React, { useEffect, useState } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import {
  ArrowUpRight,
  Award,
  Loader2,
  RefreshCw,
  Search,
  Wallet,
} from 'lucide-react';
import {
  formatPct,
  formatSignedUsd,
  formatUsd,
  shortenAddress,
} from '@/lib/format';
import type {
  ReputationLeaderboardResponse,
  WhaleCandidate,
} from '@/lib/types';

interface WhalePickerProps {
  whales: WhaleCandidate[];
  discoverLoading: boolean;
  discoverError: string | null;
  leaderboard: ReputationLeaderboardResponse | null;
  leaderboardLoading: boolean;
  activeWallet: string;
  auditLoading: boolean;
  onSelectWallet: (address: string) => void;
  onRefreshDiscover: () => void;
}

export function WhalePicker({
  whales,
  discoverLoading,
  discoverError,
  leaderboard,
  leaderboardLoading,
  activeWallet,
  auditLoading,
  onSelectWallet,
  onRefreshDiscover,
}: WhalePickerProps) {
  const { publicKey, connected } = useWallet();
  const [inputAddress, setInputAddress] = useState(activeWallet);

  useEffect(() => {
    if (activeWallet) {
      setInputAddress(activeWallet);
    }
  }, [activeWallet]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inputAddress.trim();
    if (!cleaned) return;
    onSelectWallet(cleaned);
  };

  const connectedAddress = publicKey?.toBase58() ?? null;

  return (
    <div className="space-y-8">
      {/* Direct Heading — Zero Pre-Heading Eyebrow */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="fey-heading text-[28px] text-white">
            Discover whales
          </h1>
          <p className="mt-1 text-[14px] text-[#868f97]">
            Paste any Solana wallet or pick a top trader below to see if copying them actually works.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {connected && connectedAddress && (
            <button
              type="button"
              onClick={() => onSelectWallet(connectedAddress)}
              disabled={auditLoading}
              className="kb-btn-ghost inline-flex h-9 items-center gap-1.5 border-[#4ebe96]/45 px-4 text-[13px] font-medium text-[#4ebe96] disabled:opacity-50"
            >
              <Wallet className="h-3.5 w-3.5" />
              Check my wallet
            </button>
          )}
          <button
            type="button"
            onClick={onRefreshDiscover}
            disabled={discoverLoading}
            className="kb-btn-ghost inline-flex h-9 items-center gap-1.5 px-4 text-[13px] font-medium disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${discoverLoading ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* Direct Address Audit Bar (No Outer Card Cage) */}
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a939e]" />
          <input
            type="text"
            value={inputAddress}
            onChange={(e) => setInputAddress(e.target.value)}
            placeholder="Paste a Solana wallet address…"
            spellCheck={false}
            autoComplete="off"
            className="kb-input h-11 w-full pl-10 pr-4 text-[14px] placeholder:text-[#868f97]"
          />
        </div>
        <button
          type="submit"
          disabled={auditLoading || !inputAddress.trim()}
          className="kb-btn-primary inline-flex h-11 shrink-0 items-center justify-center gap-2 px-6 text-[14px] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {auditLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Checking…
            </>
          ) : (
            'Check wallet'
          )}
        </button>
      </form>

      {/* Live Trending Whales */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
          <h2 className="text-[16px] font-semibold text-white">
            Trending Solana top traders
          </h2>
          <span className="text-[#8a939e]">
            Market &amp; onchain data powered by{' '}
            <a
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noopener noreferrer"
              className="text-white underline decoration-[#ff8547] underline-offset-4 transition-colors duration-150 hover:text-[#ff8547]"
            >
              CoinGecko API
            </a>
          </span>
        </div>

        {discoverError && (
          <div className="rounded-[10px] border border-[#f26d7d]/40 bg-[#f26d7d]/10 px-4 py-3 text-[13px] text-[#ffc4cb]">
            {discoverError} You can still paste any Solana wallet address above.
          </div>
        )}

        {discoverLoading && whales.length === 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-[96px] rounded-[12px] border border-white/[0.08] bg-[#121212] animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {whales.map((whale) => {
              const isSelected = whale.address === activeWallet;
              const pnlPositive = whale.realizedPnlUsd >= 0;

              return (
                <button
                  key={`${whale.address}-${whale.tokenAddress}`}
                  type="button"
                  onClick={() => onSelectWallet(whale.address)}
                  disabled={auditLoading}
                  className={`group flex flex-col justify-between rounded-[16px] border p-4 text-left transition-[border-color,background-color] duration-150 ${
                    isSelected
                      ? 'border-[#479ffa] bg-[#191919] shadow-[0_0_44px_rgba(0,0,0,0.8)]'
                      : 'border-white/[0.06] bg-[#191919] shadow-[0_0_44px_rgba(0,0,0,0.8)] hover:border-[#868f97]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[14px] font-semibold text-white">
                        ${whale.tokenSymbol}
                      </span>
                      {whale.reputation && (
                        <span
                          className={`tnum rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                            whale.reputation.latestVerdict === 'COPYABLE'
                              ? 'border-[#34d399]/35 bg-[#34d399]/10 text-[#34d399]'
                              : whale.reputation.latestVerdict === 'TOXIC_TRAP'
                                ? 'border-[#f26d7d]/35 bg-[#f26d7d]/10 text-[#f26d7d]'
                                : 'border-[#ff8547]/35 bg-[#ff8547]/10 text-[#ff8547]'
                          }`}
                        >
                          Rep {Math.round(whale.reputation.reputationScore)}
                        </span>
                      )}
                    </div>
                    <span
                      className={`tnum text-[14px] font-semibold ${
                        pnlPositive ? 'text-[#4ebe96]' : 'text-[#e06c75]'
                      }`}
                    >
                      {formatSignedUsd(whale.realizedPnlUsd, true)}
                    </span>
                  </div>

                  <div className="mt-3 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-[#cccccc] group-hover:text-white">
                        {shortenAddress(whale.address, 6)}
                      </div>
                      <div className="tnum mt-0.5 text-[13px] text-[#868f97]">
                        {whale.buyCount} buys · {whale.sellCount} sells ·{' '}
                        {formatUsd(whale.totalVolumeUsd, true)} traded
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[#868f97] transition-colors duration-150 group-hover:text-[#ffa16c]" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Persistent Whale Reputation Leaderboard (24h Supabase Index) */}
      <div className="space-y-4 border-t border-white/[0.08] pt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-[#479ffa]" />
            <h2 className="text-[16px] font-semibold text-white">
              Saved whale leaderboard
            </h2>
            <span className="rounded-full border border-white/10 bg-[#121212] px-2.5 py-0.5 text-[11px] font-medium text-[#868f97]">
              Updated daily
            </span>
          </div>
          {leaderboard && leaderboard.stats.totalTracked > 0 && (
            <div className="flex items-center gap-3 tnum text-[12px] text-[#8a939e]">
              <span>{leaderboard.stats.totalTracked} tracked</span>
              <span className="text-[#34d399]">
                {leaderboard.stats.copyableCount} copyable
              </span>
              <span className="text-[#f26d7d]">
                {leaderboard.stats.toxicCount} toxic
              </span>
            </div>
          )}
        </div>

        {leaderboardLoading && !leaderboard ? (
          <div className="h-[140px] rounded-[12px] border border-white/[0.08] bg-[#121212] animate-pulse" />
        ) : leaderboard && leaderboard.whales.length > 0 ? (
          <div className="overflow-x-auto rounded-[14px] border border-white/[0.08] bg-[#121212]">
            <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/[0.08] text-[12px] text-[#868f97]">
                  <th className="px-4 py-3 font-medium">Wallet</th>
                  <th className="px-4 py-3 font-medium">Score</th>
                  <th className="px-4 py-3 font-medium">Verdict</th>
                  <th className="px-4 py-3 font-medium">Data level</th>
                  <th className="px-4 py-3 font-medium text-right">Profit lost</th>
                  <th className="px-4 py-3 font-medium text-right">Checks</th>
                  <th className="px-4 py-3 font-medium text-right">Time span</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {leaderboard.whales.slice(0, 12).map((row) => {
                  const verdictColor =
                    row.latestVerdict === 'COPYABLE'
                      ? 'text-[#34d399]'
                      : row.latestVerdict === 'TOXIC_TRAP'
                        ? 'text-[#f26d7d]'
                        : 'text-[#ff8547]';
                  const spanLabel =
                    row.latestTradeSpanHours <= 0
                      ? '—'
                      : row.latestTradeSpanHours < 1
                        ? `${Math.round(row.latestTradeSpanHours * 60)}m`
                        : `${row.latestTradeSpanHours.toFixed(1)}h`;

                  return (
                    <tr
                      key={row.walletAddress}
                      onClick={() => onSelectWallet(row.walletAddress)}
                      className="cursor-pointer transition-colors duration-150 hover:bg-white/[0.03]"
                    >
                      <td className="px-4 py-3 font-medium text-white">
                        <div className="flex items-center gap-2">
                          <span>{shortenAddress(row.walletAddress, 6)}</span>
                          {row.primaryTokenSymbol && (
                            <span className="text-[11px] text-[#8a939e]">
                              ${row.primaryTokenSymbol}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 tnum font-bold text-white">
                        {row.reputationScore.toFixed(1)}
                        <span className="text-[11px] font-normal text-[#8a939e]">
                          /100
                        </span>
                      </td>
                      <td className={`px-4 py-3 font-medium ${verdictColor}`}>
                        {row.latestVerdict.replace('_', ' ')}
                        {row.toxicFlagCount > 0 && (
                          <span className="ml-1.5 tnum text-[11px] text-[#f26d7d]">
                            ({row.toxicFlagCount}x)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[12px] text-[#cfd5db]">
                        {row.confidenceTier}
                      </td>
                      <td className="px-4 py-3 text-right tnum text-[#cfd5db]">
                        {formatPct(row.latestAlphaDecayPct)}
                      </td>
                      <td className="px-4 py-3 text-right tnum text-[#8a939e]">
                        {row.auditCount}
                      </td>
                      <td className="px-4 py-3 text-right tnum text-[#8a939e]">
                        {spanLabel}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-[12px] border border-white/[0.08] bg-[#121212] px-4 py-5 text-[13px] text-[#868f97]">
            No wallets saved yet. Check any wallet above to add it to the leaderboard.
          </div>
        )}
      </div>
    </div>
  );
}
