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

const AMOUNT_PRESETS = [10, 25, 50, 100];

interface JupiterGuardPanelProps {
  holdings: HoldingPosition[];
  clipSizeUsd: number;
  activeShield: KrillShield | null;
  onClipSizeChange?: (nextAmount: number) => void;
}

export function JupiterGuardPanel({
  holdings,
  clipSizeUsd,
  activeShield,
  onClipSizeChange,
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
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="fey-heading text-[26px] text-white">
            Jupiter Check
          </h1>
          <p className="mt-1 text-[14px] text-[#868f97]">
            Check the live Jupiter price and safety limits for a{' '}
            <span className="tnum font-semibold text-white">
              {formatUsd(clipSizeUsd, true)}
            </span>{' '}
            trade before you buy.
          </p>
        </div>

        {onClipSizeChange && (
          <div className="flex items-center gap-3">
            <span className="text-[13px] text-[#868f97]">Amount / trade</span>
            <div className="kb-tab-group" role="radiogroup" aria-label="Jupiter trade amount">
              {AMOUNT_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  role="radio"
                  aria-checked={clipSizeUsd === amt}
                  data-active={clipSizeUsd === amt}
                  onClick={() => onClipSizeChange(amt)}
                  className="kb-tab tnum text-[13px]"
                >
                  {formatUsd(amt, true)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Open Holdings */}
        <div className="space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between text-[13px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-white">
              <Wallet2 className="h-4 w-4 text-[#868f97]" />
              Tokens this whale holds
            </span>
            <span className="text-[#868f97]">Pick a token to check</span>
          </div>

          {quotableHoldings.length === 0 ? (
            <div className="kb-surface p-6 text-center text-[14px] text-[#868f97]">
              This wallet isn&apos;t holding any other Solana tokens right now. Paste any token address below to check its Jupiter price.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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
                    className={`flex items-center justify-between rounded-[16px] border p-3.5 text-left transition-colors duration-150 ${
                      isActive
                        ? 'border-[#479ffa] bg-[#191919]'
                        : 'border-white/[0.06] bg-[#191919] hover:border-[#868f97]/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold text-white">
                        ${h.symbol}
                      </div>
                      <div className="tnum mt-0.5 text-[12px] text-[#8a939e]">
                        {formatTokenPrice(h.priceUsd)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="tnum text-[14px] font-semibold text-white">
                        {formatUsd(h.valueUsd, true)}
                      </div>
                      <div className="text-[12px] text-[#479ffa]">Check price →</div>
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
            className="flex items-center gap-2.5 pt-1"
          >
            <input
              type="text"
              value={customMint}
              onChange={(e) => setCustomMint(e.target.value)}
              placeholder="Or paste any Solana token address…"
              spellCheck={false}
              className="kb-input h-11 flex-1 px-4 text-[13px] placeholder:text-[#868f97]"
            />
            <button
              type="submit"
              disabled={loading || !customMint.trim()}
              className="kb-btn-primary inline-flex h-11 items-center gap-1.5 px-5 text-[13px] disabled:opacity-45"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              Check
            </button>
          </form>
        </div>

        {/* Right: Live Quote & Shield Gate */}
        <div className="kb-surface flex flex-col justify-between p-6 lg:col-span-6">
          {loading ? (
            <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-2.5 text-[14px] text-[#cccccc]">
              <Loader2 className="h-4 w-4 animate-spin text-[#ffa16c]" />
              Getting live Jupiter price for ${selectedSymbol}…
            </div>
          ) : error ? (
            <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-3 text-center">
              <MoeSharkIcon size={54} />
              <p className="text-[14px] text-[#f26d7d]">{error}</p>
            </div>
          ) : guardResult ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {guardResult.passesShield ? (
                    <MoeTurtleIcon size={44} />
                  ) : (
                    <MoeSharkIcon size={44} />
                  )}
                  <div>
                    <div className="text-[16px] font-semibold text-white">
                      USDC → ${selectedSymbol}{' '}
                      <span className="tnum font-normal text-[#8a939e]">
                        ({formatUsd(guardResult.clipSizeUsd)})
                      </span>
                    </div>
                    <div className="text-[13px] text-[#868f97]">
                      Live Jupiter quote
                    </div>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 text-[13px] font-semibold ${
                    guardResult.passesShield
                      ? 'text-[#4ebe96]'
                      : 'text-[#e06c75]'
                  }`}
                >
                  {guardResult.passesShield ? (
                    <>
                      <ShieldCheck className="h-4 w-4" />
                      Looks safe
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="h-4 w-4" />
                      Blocked by Shield
                    </>
                  )}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-4 border-y border-white/[0.08] py-4 text-[13px]">
                <div>
                  <div className="text-[#868f97]">Price impact</div>
                  <div
                    className={`tnum mt-1 text-[18px] font-bold ${
                      guardResult.quote.priceImpactBps > 150
                        ? 'text-[#e06c75]'
                        : guardResult.quote.priceImpactBps > 50
                          ? 'text-[#ffa16c]'
                          : 'text-[#4ebe96]'
                    }`}
                  >
                    {guardResult.quote.priceImpactPct.toFixed(2)}%
                  </div>
                  <div className="tnum text-[12px] text-[#868f97]">
                    Extra cost from your buy
                  </div>
                </div>

                <div>
                  <div className="text-[#868f97]">Max slippage</div>
                  <div className="tnum mt-1 text-[18px] font-bold text-white">
                    {(guardResult.quote.slippageBps / 100).toFixed(2)}%
                  </div>
                  <div className="text-[12px] text-[#868f97]">
                    {activeShield ? 'Krill Shield limit' : 'Default limit'}
                  </div>
                </div>

                <div>
                  <div className="text-[#868f97]">Swap steps</div>
                  <div className="tnum mt-1 text-[18px] font-bold text-white">
                    {guardResult.quote.routeSteps}
                  </div>
                  <div className="truncate text-[12px] text-[#868f97]">
                    {guardResult.quote.routeLabels.join(' → ') || 'Direct'}
                  </div>
                </div>
              </div>

              {guardResult.violations.length > 0 && (
                <div className="border-l-2 border-[#e06c75] bg-[#0b0b0b] px-4 py-3 space-y-1">
                  <div className="text-[13px] font-semibold text-[#e06c75]">
                    Safety warnings
                  </div>
                  <ul className="space-y-1 text-[13px] text-[#ffc4cb]">
                    {guardResult.violations.map((v, i) => (
                      <li key={i}>• {v}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-[13px] text-[#868f97]">
                  {guardResult.passesShield
                    ? 'This trade passes all your safety limits.'
                    : 'Buying anyway ignores your Krill Shield warnings.'}
                </span>
                <a
                  href={guardResult.quote.swapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="kb-btn-primary inline-flex h-10 shrink-0 items-center gap-1.5 px-5 text-[13px]"
                >
                  Open in Jupiter
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          ) : (
            <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-3 text-center">
              <MoeWhaleIcon size={54} />
              <p className="max-w-xs text-[14px] text-[#868f97]">
                Pick a token this whale holds on the left, or paste any Solana token address, to see the live Jupiter price impact.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
