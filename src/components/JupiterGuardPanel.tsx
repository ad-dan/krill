'use client';

import React, { useMemo, useState } from 'react';
import { VersionedTransaction } from '@solana/web3.js';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import {
  ArrowRightLeft,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Wallet2,
  Zap,
} from 'lucide-react';
import { DafeiyuAvatar } from '@/components/DafeiyuAvatar';
import { useDemoWallet } from '@/components/DemoWalletContext';
import { formatTokenPrice, formatUsd, shortenAddress } from '@/lib/format';
import type {
  ExecutionReceipt,
  HoldingPosition,
  JupiterGuardResponse,
  JupiterSwapResponse,
  KrillShield,
  SwapInputAsset,
} from '@/lib/types';

const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const SOL_MINT = 'So11111111111111111111111111111111111111112';
const SOL_GAS_BUFFER = 0.005;

interface JupiterGuardPanelProps {
  holdings: HoldingPosition[];
  clipSizeUsd: number;
  activeShield: KrillShield | null;
}

function decodeBase64ToBytes(base64: string): Uint8Array {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function formatTokenQty(val: number): string {
  if (!Number.isFinite(val)) return '0';
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(2)}K`;
  if (val >= 1) return val.toLocaleString('en-US', { maximumFractionDigits: 4 });
  if (val >= 0.0001) return val.toFixed(6);
  return val.toExponential(2);
}

export function JupiterGuardPanel({
  holdings,
  clipSizeUsd,
  activeShield,
}: JupiterGuardPanelProps) {
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();
  const {
    walletMode,
    solBalance,
    usdcBalance,
    balancesLoading,
    enableDemoWallet,
    disableDemoWallet,
    resetDemoWallet,
    refreshRealBalances,
    receipts,
    recordPaperExecution,
    recordLiveExecution,
  } = useDemoWallet();

  const [inputAsset, setInputAsset] = useState<SwapInputAsset>('USDC');
  const [selectedMint, setSelectedMint] = useState<string>('');
  const [selectedSymbol, setSelectedSymbol] = useState<string>('');
  const [selectedLiquidity, setSelectedLiquidity] = useState<
    number | undefined
  >(undefined);
  const [selectedDecimals, setSelectedDecimals] = useState<number | null>(null);
  const [customMint, setCustomMint] = useState<string>('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardResult, setGuardResult] = useState<JupiterGuardResponse | null>(
    null
  );

  const [overrideShield, setOverrideShield] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [execError, setExecError] = useState<string | null>(null);
  const [latestReceipt, setLatestReceipt] = useState<ExecutionReceipt | null>(
    null
  );

  const excludedMint = inputAsset === 'SOL' ? SOL_MINT : USDC_MINT;

  const quotableHoldings = useMemo(
    () =>
      holdings
        .filter((h) => h.tokenAddress && h.tokenAddress !== excludedMint)
        .slice(0, 8),
    [holdings, excludedMint]
  );

  const runQuote = async (
    outputMint: string,
    symbol: string,
    opts?: {
      poolLiquidityUsd?: number | null;
      outputDecimals?: number | null;
      assetOverride?: SwapInputAsset;
    }
  ) => {
    const cleaned = outputMint.trim();
    if (!cleaned) return;
    const activeAsset = opts?.assetOverride ?? inputAsset;
    const poolLiq =
      typeof opts?.poolLiquidityUsd === 'number' && opts.poolLiquidityUsd > 0
        ? opts.poolLiquidityUsd
        : undefined;
    const decimals =
      typeof opts?.outputDecimals === 'number' ? opts.outputDecimals : null;

    setSelectedMint(cleaned);
    setSelectedSymbol(symbol || shortenAddress(cleaned, 4));
    setSelectedLiquidity(poolLiq);
    setSelectedDecimals(decimals);
    setLoading(true);
    setError(null);
    setExecError(null);
    setOverrideShield(false);
    setLatestReceipt(null);

    try {
      const res = await fetch('/api/jupiter-guard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outputMint: cleaned,
          inputAsset: activeAsset,
          outputDecimals: decimals,
          clipSizeUsd,
          slippageBps: activeShield?.maxSlippageBps ?? 100,
          shield: activeShield,
          poolLiquidityUsd: poolLiq,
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

  const handleAssetSwitch = (nextAsset: SwapInputAsset) => {
    if (nextAsset === inputAsset) return;
    setInputAsset(nextAsset);
    setExecError(null);
    setLatestReceipt(null);
    const nextExcluded = nextAsset === 'SOL' ? SOL_MINT : USDC_MINT;
    if (selectedMint && selectedMint !== nextExcluded) {
      void runQuote(selectedMint, selectedSymbol, {
        poolLiquidityUsd: selectedLiquidity,
        outputDecimals: selectedDecimals,
        assetOverride: nextAsset,
      });
    } else {
      setGuardResult(null);
      setSelectedMint('');
    }
  };

  // Balance sufficiency check for active wallet (Real or Demo)
  const balanceIssue = useMemo(() => {
    if (!guardResult || walletMode === 'NONE') return null;
    const needed = guardResult.quote.inputAmountUi;
    if (guardResult.quote.inputAsset === 'USDC') {
      if (usdcBalance < needed) {
        return `Insufficient USDC (${formatUsd(usdcBalance)} available, need ${formatUsd(needed)}).`;
      }
      if (walletMode === 'REAL' && solBalance < SOL_GAS_BUFFER) {
        return `Need at least ${SOL_GAS_BUFFER} SOL for Solana network fees.`;
      }
    } else {
      const gasReserve = walletMode === 'REAL' ? SOL_GAS_BUFFER : 0;
      if (solBalance < needed + gasReserve) {
        return `Insufficient SOL (${solBalance.toFixed(4)} SOL available, need ${(needed + gasReserve).toFixed(4)} SOL).`;
      }
    }
    return null;
  }, [guardResult, walletMode, solBalance, usdcBalance]);

  const canExecute =
    Boolean(guardResult) &&
    walletMode !== 'NONE' &&
    !loading &&
    !executing &&
    !balanceIssue &&
    (guardResult!.passesShield || overrideShield);

  const handleExecuteSwap = async () => {
    if (!guardResult || !canExecute) return;
    setExecuting(true);
    setExecError(null);

    const shieldStatus: ExecutionReceipt['shieldStatus'] = !activeShield
      ? 'NO_SHIELD'
      : guardResult.passesShield
        ? 'PASSED'
        : 'OVERRIDDEN';

    try {
      if (walletMode === 'DEMO') {
        const receipt: ExecutionReceipt = {
          id: `paper_${Date.now()}`,
          timestamp: new Date().toISOString(),
          mode: 'PAPER',
          inputAsset: guardResult.quote.inputAsset,
          inputAmountUi: guardResult.quote.inputAmountUi,
          clipSizeUsd: guardResult.clipSizeUsd,
          outputMint: guardResult.quote.outputMint,
          outputSymbol: selectedSymbol || shortenAddress(guardResult.quote.outputMint, 4),
          outputAmountUi: guardResult.quote.outputAmountUi,
          priceImpactPct: guardResult.quote.priceImpactPct,
          slippageBps: guardResult.quote.slippageBps,
          routeLabels: guardResult.quote.routeLabels,
          shieldStatus,
        };
        recordPaperExecution(receipt);
        setLatestReceipt(receipt);
        return;
      }

      // REAL MAINNET EXECUTION via Jupiter Swap v1 + Wallet Adapter
      if (!publicKey) {
        throw new Error('Connect a Solana wallet to execute a live swap.');
      }
      if (!guardResult.rawQuote) {
        throw new Error('Quote payload missing. Please refresh the quote.');
      }

      const swapRes = await fetch('/api/jupiter-swap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quoteResponse: guardResult.rawQuote,
          userPublicKey: publicKey.toBase58(),
        }),
      });
      const swapData = (await swapRes.json()) as JupiterSwapResponse & {
        error?: string;
      };
      if (!swapRes.ok || !swapData.swapTransaction) {
        throw new Error(
          swapData.error || 'Failed to build Jupiter swap transaction.'
        );
      }

      const txBytes = decodeBase64ToBytes(swapData.swapTransaction);
      const transaction = VersionedTransaction.deserialize(txBytes);

      const signature = await sendTransaction(transaction, connection, {
        skipPreflight: false,
      });

      // Confirm asynchronously with latest blockhash
      const latestBlockhash = await connection.getLatestBlockhash('confirmed');
      await connection.confirmTransaction(
        {
          signature,
          blockhash: latestBlockhash.blockhash,
          lastValidBlockHeight:
            swapData.lastValidBlockHeight ||
            latestBlockhash.lastValidBlockHeight,
        },
        'confirmed'
      );

      const receipt: ExecutionReceipt = {
        id: signature,
        timestamp: new Date().toISOString(),
        mode: 'LIVE',
        inputAsset: guardResult.quote.inputAsset,
        inputAmountUi: guardResult.quote.inputAmountUi,
        clipSizeUsd: guardResult.clipSizeUsd,
        outputMint: guardResult.quote.outputMint,
        outputSymbol:
          selectedSymbol || shortenAddress(guardResult.quote.outputMint, 4),
        outputAmountUi: guardResult.quote.outputAmountUi,
        priceImpactPct: guardResult.quote.priceImpactPct,
        slippageBps: guardResult.quote.slippageBps,
        routeLabels: guardResult.quote.routeLabels,
        shieldStatus,
        txSignature: signature,
      };
      recordLiveExecution(receipt);
      setLatestReceipt(receipt);
      void refreshRealBalances();
    } catch (err) {
      setExecError(
        err instanceof Error ? err.message : 'Swap execution failed.'
      );
    } finally {
      setExecuting(false);
    }
  };

  return (
    <section className="fey-card p-6 space-y-5">
      {/* Header */}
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

        {/* Input Asset Toggle (USDC / SOL) */}
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-full border border-white/[0.1] bg-[#131313] p-0.5 text-[11px]">
            {(['USDC', 'SOL'] as SwapInputAsset[]).map((asset) => (
              <button
                key={asset}
                type="button"
                onClick={() => handleAssetSwitch(asset)}
                className={`rounded-full px-3 py-1 font-medium transition ${
                  inputAsset === asset
                    ? 'bg-white text-[#0b0b0b]'
                    : 'text-[#868f97] hover:text-white'
                }`}
              >
                Pay {asset}
              </button>
            ))}
          </div>
          <span className="hidden sm:inline-flex rounded-full border border-[#525252] bg-[#131313] px-3 py-1 text-[11px] font-medium text-[#cccccc]">
            Jupiter Swap v1
          </span>
        </div>
      </div>

      {/* Wallet Mode & Live Balance Strip */}
      <div className="fey-well flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[12px]">
        {walletMode === 'DEMO' ? (
          <>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ffa16c]/50 bg-[#ffa16c]/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#ffa16c]">
                <FlaskConical className="h-3 w-3" />
                Demo Wallet · Paper
              </span>
              <span className="tnum font-medium text-white">
                {solBalance.toFixed(2)} SOL
              </span>
              <span className="text-[#525252]">·</span>
              <span className="tnum font-medium text-white">
                {formatUsd(usdcBalance)} USDC
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={resetDemoWallet}
                className="inline-flex items-center gap-1 rounded-full border border-white/[0.1] px-2.5 py-1 text-[11px] text-[#cccccc] hover:border-[#868f97] hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
              <button
                type="button"
                onClick={disableDemoWallet}
                className="rounded-full border border-white/[0.1] px-2.5 py-1 text-[11px] text-[#868f97] hover:border-[#e06c75]/50 hover:text-[#e06c75]"
              >
                Exit Demo
              </button>
            </div>
          </>
        ) : walletMode === 'REAL' ? (
          <>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#4ebe96]/50 bg-[#4ebe96]/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#4ebe96]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#4ebe96]" />
                Mainnet Connected
              </span>
              <span className="tnum font-medium text-white">
                {balancesLoading ? '…' : `${solBalance.toFixed(4)} SOL`}
              </span>
              <span className="text-[#525252]">·</span>
              <span className="tnum font-medium text-white">
                {balancesLoading ? '…' : `${formatUsd(usdcBalance)} USDC`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void refreshRealBalances()}
              disabled={balancesLoading}
              className="inline-flex items-center gap-1 rounded-full border border-white/[0.1] px-2.5 py-1 text-[11px] text-[#cccccc] hover:border-[#868f97] hover:text-white disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3 w-3 ${balancesLoading ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 text-[#868f97]">
              <Wallet2 className="h-3.5 w-3.5 text-[#ffa16c]" />
              <span>
                Connect Phantom/Solflare above for mainnet swaps, or launch the
                in-browser Demo Wallet (10 SOL · $1,000 USDC).
              </span>
            </div>
            <button
              type="button"
              onClick={enableDemoWallet}
              className="fey-pill-cta inline-flex h-8 items-center gap-1.5 px-3.5 text-[11px] font-medium"
            >
              <FlaskConical className="h-3 w-3 text-[#ffa16c]" />
              Use Demo Wallet
            </button>
          </>
        )}
      </div>

      {/* Main 2-Column Workspace */}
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
              No quotable open Solana token holdings returned for this wallet.
              Paste any Solana token mint below to test Jupiter Guard.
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
                      runQuote(h.tokenAddress, h.symbol, {
                        poolLiquidityUsd: h.totalReserveUsd,
                        outputDecimals: h.decimals,
                      })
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

        {/* Right: Live Quote, Shield Gate & Execution */}
        <div className="fey-well flex flex-col justify-between p-5 lg:col-span-6">
          {loading ? (
            <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-2.5 text-[13px] text-[#cccccc]">
              <Loader2 className="h-4 w-4 animate-spin text-[#ffa16c]" />
              Fetching live Jupiter v1 {inputAsset} → ${selectedSymbol} route…
            </div>
          ) : error ? (
            <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-2 text-center">
              <DafeiyuAvatar pose="surprised" size={64} framed={false} />
              <p className="text-[13px] text-[#e06c75]">{error}</p>
            </div>
          ) : guardResult ? (
            <div className="space-y-4">
              {/* Route Header */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <DafeiyuAvatar
                    pose={
                      guardResult.passesShield
                        ? activeShield
                          ? 'helmet'
                          : 'happy'
                        : 'surprised'
                    }
                    size={44}
                  />
                  <div>
                    <p className="text-[11px] text-[#868f97]">
                      Route Pre-Flight · Live Quote
                    </p>
                    <div className="mt-0.5 text-[15px] font-semibold text-white">
                      {guardResult.quote.inputAsset} → ${selectedSymbol}
                    </div>
                    <div className="tnum text-[11px] text-[#868f97]">
                      {guardResult.quote.inputAsset === 'SOL'
                        ? `${guardResult.quote.inputAmountUi.toFixed(4)} SOL (${formatUsd(guardResult.clipSizeUsd)})`
                        : `${formatUsd(guardResult.quote.inputAmountUi)} USDC`}
                      {guardResult.quote.outputAmountUi !== null && (
                        <>
                          {' '}
                          →{' '}
                          <span className="text-[#cccccc]">
                            ~{formatTokenQty(guardResult.quote.outputAmountUi)}{' '}
                            ${selectedSymbol}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase ${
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

              {/* 3 Telemetry Boxes */}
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

              {/* Guardrail Violations + Explicit Override Gate */}
              {guardResult.violations.length > 0 && (
                <div className="rounded-[10px] border border-[#e06c75]/40 bg-[#e06c75]/10 p-3 space-y-2">
                  <div className="text-[11px] font-semibold text-[#e06c75]">
                    Guardrail Violations
                  </div>
                  <ul className="space-y-1 text-[12px] text-[#f3b0b5]">
                    {guardResult.violations.map((v, i) => (
                      <li key={i}>• {v}</li>
                    ))}
                  </ul>
                  {walletMode !== 'NONE' && (
                    <label className="flex cursor-pointer items-center gap-2 border-t border-[#e06c75]/25 pt-2 text-[11px] text-[#f3b0b5]">
                      <input
                        type="checkbox"
                        checked={overrideShield}
                        onChange={(e) => setOverrideShield(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#e06c75]"
                      />
                      Override Krill Shield warnings to unlock execution
                    </label>
                  )}
                </div>
              )}

              {/* Balance warning */}
              {balanceIssue && (
                <div className="rounded-[10px] border border-[#ffa16c]/35 bg-[#ffa16c]/10 px-3 py-2 text-[12px] text-[#ffa16c]">
                  {balanceIssue}
                </div>
              )}

              {/* Execution error */}
              {execError && (
                <div className="rounded-[10px] border border-[#e06c75]/40 bg-[#e06c75]/10 px-3 py-2 text-[12px] text-[#f3b0b5]">
                  {execError}
                </div>
              )}

              {/* Latest Execution Confirmation Banner */}
              {latestReceipt && (
                <div className="rounded-[10px] border border-[#4ebe96]/45 bg-[#4ebe96]/10 p-3 text-[12px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#4ebe96]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {latestReceipt.mode === 'PAPER'
                        ? 'Paper Swap Executed (Live Jupiter Quote)'
                        : 'Mainnet Swap Confirmed'}
                    </span>
                    {latestReceipt.txSignature && (
                      <a
                        href={`https://solscan.io/tx/${latestReceipt.txSignature}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-white underline underline-offset-2 hover:text-[#4ebe96]"
                      >
                        Solscan
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <p className="tnum mt-1 text-[#cccccc]">
                    Swapped{' '}
                    {latestReceipt.inputAsset === 'SOL'
                      ? `${latestReceipt.inputAmountUi.toFixed(4)} SOL`
                      : `${formatUsd(latestReceipt.inputAmountUi)} USDC`}{' '}
                    →{' '}
                    {latestReceipt.outputAmountUi !== null
                      ? `~${formatTokenQty(latestReceipt.outputAmountUi)} $${latestReceipt.outputSymbol}`
                      : `$${latestReceipt.outputSymbol}`}{' '}
                    ({latestReceipt.priceImpactPct.toFixed(2)}% impact)
                  </p>
                </div>
              )}

              {/* Execution Action Row */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                <a
                  href={guardResult.quote.swapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="fey-pill-ghost inline-flex h-9 items-center gap-1.5 px-3.5 text-[12px] font-medium"
                >
                  Open in Jupiter
                  <ExternalLink className="h-3.5 w-3.5 text-[#868f97]" />
                </a>

                {walletMode === 'NONE' ? (
                  <button
                    type="button"
                    onClick={enableDemoWallet}
                    className="fey-pill-cta inline-flex h-9 items-center gap-1.5 px-4 text-[12px] font-medium"
                  >
                    <FlaskConical className="h-3.5 w-3.5 text-[#ffa16c]" />
                    Connect Demo Wallet to Execute
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleExecuteSwap()}
                    disabled={!canExecute}
                    className="fey-pill-cta inline-flex h-9 items-center gap-1.5 px-4 text-[12px] font-medium disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {executing ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#ffa16c]" />
                        {walletMode === 'DEMO'
                          ? 'Executing Paper Swap…'
                          : 'Signing & Confirming…'}
                      </>
                    ) : walletMode === 'DEMO' ? (
                      <>
                        <FlaskConical className="h-3.5 w-3.5 text-[#ffa16c]" />
                        {guardResult.passesShield
                          ? 'Execute Paper Swap'
                          : 'Override & Paper Swap'}
                      </>
                    ) : (
                      <>
                        <Zap className="h-3.5 w-3.5 text-[#4ebe96]" />
                        {guardResult.passesShield
                          ? 'Execute Guarded Swap'
                          : 'Override & Execute Swap'}
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-3 text-center">
              <DafeiyuAvatar pose="greeting" size={64} framed={false} />
              <p className="max-w-xs text-[13px] text-[#868f97]">
                Select any of the whale&apos;s open holdings on the left (or
                paste a Solana mint) to inspect live Jupiter price impact and
                execute via Demo Wallet or Phantom/Solflare.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Session Execution Receipts (Paper + Live) */}
      {receipts.length > 0 && (
        <div className="border-t border-white/[0.08] pt-4 space-y-2.5">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-medium text-[#cccccc]">
              Recent Guarded Executions ({receipts.length})
            </span>
            <span className="text-[11px] text-[#868f97]">
              Grounded in live Jupiter Swap v1 quotes
            </span>
          </div>
          <div className="space-y-1.5">
            {receipts.slice(0, 5).map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-white/[0.07] bg-[#131313] px-3.5 py-2.5 text-[12px]"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      r.mode === 'PAPER'
                        ? 'border-[#ffa16c]/45 text-[#ffa16c]'
                        : 'border-[#4ebe96]/45 text-[#4ebe96]'
                    }`}
                  >
                    {r.mode}
                  </span>
                  <span className="tnum font-medium text-white">
                    {r.inputAsset === 'SOL'
                      ? `${r.inputAmountUi.toFixed(4)} SOL`
                      : `${formatUsd(r.inputAmountUi)} USDC`}{' '}
                    →{' '}
                    {r.outputAmountUi !== null
                      ? `~${formatTokenQty(r.outputAmountUi)} $${r.outputSymbol}`
                      : `$${r.outputSymbol}`}
                  </span>
                  <span className="tnum text-[11px] text-[#868f97]">
                    · {r.priceImpactPct.toFixed(2)}% impact
                  </span>
                </div>

                <div className="flex items-center gap-2.5 text-[11px]">
                  <span
                    className={
                      r.shieldStatus === 'OVERRIDDEN'
                        ? 'text-[#e06c75]'
                        : r.shieldStatus === 'PASSED'
                          ? 'text-[#4ebe96]'
                          : 'text-[#868f97]'
                    }
                  >
                    {r.shieldStatus === 'PASSED'
                      ? 'Shield Passed'
                      : r.shieldStatus === 'OVERRIDDEN'
                        ? 'Shield Overridden'
                        : 'Unshielded'}
                  </span>
                  {r.txSignature && (
                    <a
                      href={`https://solscan.io/tx/${r.txSignature}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#479ffa] hover:underline"
                    >
                      Tx
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
