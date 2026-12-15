'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  ExternalLink,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Wallet2,
} from 'lucide-react';
import {
  MoeSharkIcon,
  MoeTurtleIcon,
  MoeWhaleIcon,
} from '@/components/OceanIcons';
import { formatTokenPrice, formatUsd, shortenAddress } from '@/lib/format';
import type {
  HoldingPosition,
  JupiterGuardResponse,
  KrillShield,
} from '@/lib/types';

const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

interface JupiterGuardPanelProps {
  holdings: HoldingPosition[];
  clipSizeUsd: number;
  activeShield: KrillShield | null;
}

export function JupiterGuardPanel({
  holdings,
  clipSizeUsd,
  activeShield,
}: JupiterGuardPanelProps) {
  const [selectedMint, setSelectedMint] = useState<string>('');
  const [customMint, setCustomMint] = useState<string>('');
  const [selectedSymbol, setSelectedSymbol] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardResult, setGuardResult] = useState<JupiterGuardResponse | null>(
    null
  );

  const quotableHoldings = useMemo(
    () =>
      holdings
        .filter((h) => h.tokenAddress && h.tokenAddress !== USDC_MINT)
        .slice(0, 8),
    [holdings]
  );

  const runQuote = async (
    outputMint: string,
    symbol: string,
    poolLiquidityUsd?: number | null
  ) => {
    const cleaned = outputMint.trim();
    if (!cleaned) return;
    setSelectedMint(cleaned);
    setSelectedSymbol(symbol || shortenAddress(cleaned, 4));
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/jupiter-guard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outputMint: cleaned,
          clipSizeUsd,
          slippageBps: activeShield?.maxSlippageBps ?? 100,
          shield: activeShield,
          poolLiquidityUsd:
            typeof poolLiquidityUsd === 'number' && poolLiquidityUsd > 0
              ? poolLiquidityUsd
              : undefined,
        }),
      });
      const data = (await res.json()) as JupiterGuardResponse & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch live Jupiter quote.');
      }
      setGuardResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Jupiter quote error.');
      setGuardResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="fey-card p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium text-[#868f97]">
            Live Execution Gate
          </p>
          <h2 className="fey-heading mt-0.5 text-[20px] text-white">
            Whale Open Holdings &amp; Jupiter Guard
          </h2>
          <p className="mt-0.5 text-[13px] text-[#868f97]">
            Pre-flight any token through live Jupiter v1 routing for your{' '}
            <span className="tnum font-medium text-white">
              {formatUsd(clipSizeUsd)}
            </span>{' '}
            clip before executing.
          </p>
        </div>

        <span className="rounded-full border border-[#525252] bg-[#131313] px-3 py-1 text-[11px] font-medium text-[#cccccc]">
          Jupiter Swap v1 · Live Quote
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Open Holdings */}
        <div className="space-y-3 lg:col-span-6">
          <div className="flex items-center justify-between text-[12px]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#cccccc]">
              <Wallet2 className="h-3.5 w-3.5 text-[#868f97]" />
              Current Whale Balances
            </span>
            <span className="text-[#868f97]">Click any token to quote</span>
          </div>

          {quotableHoldings.length === 0 ? (
            <div className="fey-well p-6 text-center text-[13px] text-[#868f97]">
              No non-USDC open Solana token holdings returned for this wallet. Paste a token mint below to test Jupiter Guard.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {quotableHoldings.map((h) => {
                const isActive = selectedMint === h.tokenAddress;
                return (
                  <button
                    key={h.tokenAddress}
                    type="button"
                    onClick={() =>
                      runQuote(h.tokenAddress, h.symbol, h.totalReserveUsd)
                    }
                    disabled={loading}
                    className={`flex items-center justify-between rounded-[12px] border p-3.5 text-left transition ${
                      isActive
                        ? 'border-[#479ffa] bg-[#131313]'
                        : 'border-white/[0.08] bg-[#131313] hover:border-[#868f97]/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-white">
                        ${h.symbol}
                      </div>
                      <div className="tnum mt-0.5 text-[11px] text-[#868f97]">
                        {formatTokenPrice(h.priceUsd)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="tnum text-[13px] font-semibold text-white">
                        {formatUsd(h.valueUsd, true)}
                      </div>
                      <div className="text-[11px] text-[#479ffa]">Quote →</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Custom Mint Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!customMint.trim()) return;
              runQuote(customMint.trim(), shortenAddress(customMint.trim(), 4));
            }}
            className="flex items-center gap-2 pt-1"
          >
            <input
              type="text"
              value={customMint}
              onChange={(e) => setCustomMint(e.target.value)}
              placeholder="Or paste any Solana token mint to quote…"
              spellCheck={false}
              className="fey-well h-10 flex-1 px-3.5 text-[12px] text-white placeholder:text-[#868f97] focus:border-[#cccccc] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !customMint.trim()}
              className="fey-pill-cta inline-flex h-10 items-center gap-1.5 px-4 text-[12px] font-medium disabled:opacity-45"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              Quote
            </button>
          </form>
        </div>

        {/* Right: Live Quote & Shield Gate */}
        <div className="fey-well flex flex-col justify-between p-5 lg:col-span-6">
          {loading ? (
            <div className="flex h-full min-h-[200px] flex-col items-center justify-center gap-2.5 text-[13px] text-[#cccccc]">
              <Loader2 className="h-4 w-4 animate-spin text-[#ffa16c]" />
              Fetching live Jupiter v1 route for ${selectedSymbol}…
            </div>
          ) : error ? (
            <div className="flex h-full min-h-[200px] flex-col items-center justify-center gap-3 text-center">
              <MoeSharkIcon size={54} />
              <p className="text-[13px] text-[#e06c75]">{error}</p>
            </div>
          ) : guardResult ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {guardResult.passesShield ? (
                    <MoeTurtleIcon size={44} />
                  ) : (
                    <MoeSharkIcon size={44} />
                  )}
                  <div>
                    <p className="text-[11px] text-[#868f97]">Route Pre-Flight</p>
                    <div className="mt-0.5 text-[15px] font-semibold text-white">
                      USDC → ${selectedSymbol}{' '}
                      <span className="tnum font-normal text-[#868f97]">
                        ({formatUsd(guardResult.clipSizeUsd)})
                      </span>
                    </div>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase ${
                    guardResult.passesShield
                      ? 'border-[#4ebe96]/50 text-[#4ebe96]'
                      : 'border-[#e06c75]/50 text-[#e06c75]'
                  }`}
                >
                  {guardResult.passesShield ? (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Shield Passed
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Shield Blocked
                    </>
                  )}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-[12px]">
                <div className="rounded-[10px] border border-white/[0.07] bg-[#0b0b0b] p-3">
                  <div className="text-[10px] text-[#868f97]">Price Impact</div>
                  <div
                    className={`tnum mt-1 text-[16px] font-semibold ${
                      guardResult.quote.priceImpactBps > 150
                        ? 'text-[#e06c75]'
                        : guardResult.quote.priceImpactBps > 50
                          ? 'text-[#ffa16c]'
                          : 'text-[#4ebe96]'
                    }`}
                  >
                    {guardResult.quote.priceImpactPct.toFixed(2)}%
                  </div>
                  <div className="tnum text-[10px] text-[#868f97]">
                    {Math.round(guardResult.quote.priceImpactBps)} bps
                  </div>
                </div>

                <div className="rounded-[10px] border border-white/[0.07] bg-[#0b0b0b] p-3">
                  <div className="text-[10px] text-[#868f97]">Slippage Cap</div>
                  <div className="tnum mt-1 text-[16px] font-semibold text-white">
                    {guardResult.quote.slippageBps} bps
                  </div>
                  <div className="text-[10px] text-[#868f97]">
                    {activeShield ? 'Krill Shield' : 'Default'}
                  </div>
                </div>

                <div className="rounded-[10px] border border-white/[0.07] bg-[#0b0b0b] p-3">
                  <div className="text-[10px] text-[#868f97]">Route Hops</div>
                  <div className="tnum mt-1 text-[16px] font-semibold text-white">
                    {guardResult.quote.routeSteps}
                  </div>
                  <div className="truncate text-[10px] text-[#868f97]">
                    {guardResult.quote.routeLabels.join(' → ') || 'Direct'}
                  </div>
                </div>
              </div>

              {guardResult.violations.length > 0 && (
                <div className="rounded-[10px] border border-[#e06c75]/40 bg-[#e06c75]/10 p-3 space-y-1">
                  <div className="text-[11px] font-semibold text-[#e06c75]">
                    Guardrail Violations
                  </div>
                  <ul className="space-y-1 text-[12px] text-[#f3b0b5]">
                    {guardResult.violations.map((v, i) => (
                      <li key={i}>• {v}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-[12px] text-[#868f97]">
                  {guardResult.passesShield
                    ? 'Route clears all active risk checks.'
                    : 'Proceeding overrides Krill Shield warnings.'}
                </span>
                <a
                  href={guardResult.quote.swapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="fey-pill-cta inline-flex h-9 items-center gap-1.5 px-4 text-[12px] font-medium"
                >
                  Open in Jupiter
                  <ExternalLink className="h-3.5 w-3.5 text-[#ffa16c]" />
                </a>
              </div>
            </div>
          ) : (
            <div className="flex h-full min-h-[200px] flex-col items-center justify-center gap-3 text-center">
              <MoeWhaleIcon size={54} />
              <p className="max-w-xs text-[13px] text-[#868f97]">
                Select any of the whale&apos;s open holdings on the left (or paste a Solana mint) to inspect live Jupiter price impact against Krill Shield.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
