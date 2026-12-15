'use client';

import React, { useEffect, useState } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import {
  ArrowUpRight,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  formatSignedUsd,
  formatUsd,
  shortenAddress,
} from '@/lib/format';
import type { WhaleCandidate } from '@/lib/types';

interface WhalePickerProps {
  whales: WhaleCandidate[];
  discoverLoading: boolean;
  discoverError: string | null;
  activeWallet: string;
  auditLoading: boolean;
  onSelectWallet: (address: string) => void;
  onRefreshDiscover: () => void;
}

export function WhalePicker({
  whales,
  discoverLoading,
  discoverError,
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium text-[#868f97]">
            Solana Whale Discovery
          </p>
          <h2 className="fey-heading mt-0.5 text-[24px] text-white">
            Discover &amp; Audit Whales
          </h2>
        </div>

        <div className="flex items-center gap-2.5">
          {connected && connectedAddress && (
            <button
              type="button"
              onClick={() => onSelectWallet(connectedAddress)}
              disabled={auditLoading}
              className="fey-pill-ghost inline-flex h-9 items-center gap-1.5 px-4 text-[12px] font-medium text-[#4ebe96] border-[#4ebe96]/45 disabled:opacity-50"
            >
              <Wallet className="h-3.5 w-3.5" />
              Audit My Wallet
            </button>
          )}
          <button
            type="button"
            onClick={onRefreshDiscover}
            disabled={discoverLoading}
            className="fey-pill-ghost inline-flex h-9 items-center gap-1.5 px-4 text-[12px] font-medium disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${discoverLoading ? 'animate-spin' : ''}`}
            />
            Refresh Live Feed
          </button>
        </div>
      </div>

      {/* Wallet Address Form */}
      <div className="fey-card p-5 space-y-5">
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#868f97]" />
            <input
              type="text"
              value={inputAddress}
              onChange={(e) => setInputAddress(e.target.value)}
              placeholder="Paste any Solana whale wallet address (base58)…"
              spellCheck={false}
              autoComplete="off"
              className="fey-well h-11 w-full pl-10 pr-4 text-[13px] text-white placeholder:text-[#868f97] focus:border-[#cccccc] focus:outline-none transition"
            />
          </div>
          <button
            type="submit"
            disabled={auditLoading || !inputAddress.trim()}
            className="fey-pill-cta inline-flex h-11 shrink-0 items-center justify-center gap-2 px-6 text-[13px] font-medium disabled:cursor-not-allowed disabled:opacity-50"
          >
            {auditLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-[#ffa16c]" />
                Auditing…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-[#ffa16c]" />
                Run Reality Check
              </>
            )}
          </button>
        </form>

        {/* Live Trending Whales */}
        <div className="space-y-3 border-t border-white/[0.07] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#4ebe96]" />
              <span className="font-medium text-white">
                Trending Solana Top Traders
              </span>
            </div>
            <span className="text-[11px] text-[#868f97]">
              Live via{' '}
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

          {discoverError && (
            <div className="rounded-[10px] border border-[#e06c75]/40 bg-[#e06c75]/10 px-3.5 py-2.5 text-[12px] text-[#f3b0b5]">
              {discoverError} You can still paste any Solana wallet address above.
            </div>
          )}

          {discoverLoading && whales.length === 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="fey-well h-[96px] animate-pulse p-4"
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
                    className={`group flex flex-col justify-between rounded-[12px] border p-4 text-left transition ${
                      isSelected
                        ? 'border-[#ff9457]/80 bg-gradient-to-b from-[#ff9457]/[0.11] to-[#131313] shadow-[0_0_24px_rgba(255,148,87,0.18)]'
                        : 'border-white/[0.08] bg-[#131313] hover:border-[#ff9457]/45 hover:bg-[#161616]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                          isSelected
                            ? 'border-[#ff9457]/60 bg-[#ff9457]/15 text-[#ffb085]'
                            : 'border-white/15 bg-white/[0.03] text-white'
                        }`}
                      >
                        ${whale.tokenSymbol}
                      </span>
                      <span
                        className={`tnum text-[13px] font-semibold ${
                          pnlPositive ? 'text-[#34d399]' : 'text-[#f26d7d]'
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
                        <div className="tnum mt-0.5 text-[11px] text-[#868f97]">
                          {whale.buyCount}B / {whale.sellCount}S ·{' '}
                          {formatUsd(whale.totalVolumeUsd, true)} vol
                        </div>
                      </div>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-[#525252] transition group-hover:text-[#ff9457]" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
