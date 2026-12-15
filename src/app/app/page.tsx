'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
} from 'recharts';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bot,
  ChevronsLeft,
  ChevronsRight,
  Compass,
  ExternalLink,
  FlaskConical,
  LayoutGrid,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Table2,
  Wallet,
  X,
} from 'lucide-react';
import { CopyabilityCard } from '@/components/CopyabilityCard';
import { DafeiyuAvatar, type DafeiyuPose } from '@/components/DafeiyuAvatar';
import { DeepSeekAutopsy } from '@/components/DeepSeekAutopsy';
import { useDemoWallet } from '@/components/DemoWalletContext';
import { EquityDecayChart } from '@/components/EquityDecayChart';
import { JupiterGuardPanel } from '@/components/JupiterGuardPanel';
import { KrillLogo } from '@/components/KrillLogo';
import { TradeForensicsTable } from '@/components/TradeForensicsTable';
import { WhalePicker } from '@/components/WhalePicker';
import {
  formatHoldMinutes,
  formatPct,
  formatSignedUsd,
  formatUsd,
  shortenAddress,
} from '@/lib/format';
import type {
  AutopsyResponse,
  KrillShield,
  WalletAuditResponse,
  WhaleCandidate,
} from '@/lib/types';

const WalletMultiButton = dynamic(
  async () =>
    (await import('@solana/wallet-adapter-react-ui')).WalletMultiButton,
  {
    ssr: false,
    loading: () => (
      <div className="h-[34px] w-32 rounded-full border border-[#525252]/60 bg-[#131313] animate-pulse" />
    ),
  }
);

type DashboardTab =
  | 'overview'
  | 'discover'
  | 'autopsy'
  | 'forensics'
  | 'jupiter';

interface DiscoverResponse {
  whales: WhaleCandidate[];
  poolCount: number;
  fetchedAt: string;
  error?: string;
}

const LATENCY_STEPS = [2, 5, 10, 30, 60];
const CLIP_STEPS = [25, 50, 100, 250, 500];

const DEFAULT_FALLBACK_SHIELD: KrillShield = {
  maxLatencySec: 5,
  minPoolLiquidityUsd: 100_000,
  maxClipUsd: 250,
  maxSlippageBps: 100,
  skipThinPools: true,
  rationale: 'Default Krill Shield: filters pools under $100k liquidity and caps slippage at 100 bps.',
};

export default function KrillDashboardPage() {
  const {
    walletMode,
    realAddress,
    solBalance,
    usdcBalance,
    balancesLoading,
    enableDemoWallet,
    disableDemoWallet,
  } = useDemoWallet();

  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [whales, setWhales] = useState<WhaleCandidate[]>([]);
  const [discoverLoading, setDiscoverLoading] = useState(true);
  const [discoverError, setDiscoverError] = useState<string | null>(null);

  const [activeWallet, setActiveWallet] = useState('');
  const [latencySec, setLatencySec] = useState(10);
  const [clipSizeUsd, setClipSizeUsd] = useState(100);
  const [activeShield, setActiveShield] = useState<KrillShield | null>(null);

  const [audit, setAudit] = useState<WalletAuditResponse | null>(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  const [autopsy, setAutopsy] = useState<AutopsyResponse | null>(null);
  const [autopsyLoading, setAutopsyLoading] = useState(false);
  const [autopsyError, setAutopsyError] = useState<string | null>(null);

  const didAutoAuditRef = useRef(false);
  const auditRequestIdRef = useRef(0);

  const fetchAutopsy = useCallback(async (targetAudit: WalletAuditResponse) => {
    setAutopsyLoading(true);
    setAutopsyError(null);
    try {
      const res = await fetch('/api/autopsy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audit: targetAudit }),
      });
      const data = (await res.json()) as AutopsyResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate Whale Autopsy.');
      }
      setAutopsy(data);
    } catch (err) {
      setAutopsyError(
        err instanceof Error ? err.message : 'Autopsy request failed.'
      );
    } finally {
      setAutopsyLoading(false);
    }
  }, []);

  const runAudit = useCallback(
    async (opts: {
      walletAddress: string;
      nextLatencySec: number;
      nextClipSizeUsd: number;
      nextShield: KrillShield | null;
      triggerAutopsy: boolean;
    }) => {
      const {
        walletAddress,
        nextLatencySec,
        nextClipSizeUsd,
        nextShield,
        triggerAutopsy,
      } = opts;

      const reqId = ++auditRequestIdRef.current;
      setActiveWallet(walletAddress);
      setAuditLoading(true);
      setAuditError(null);

      if (triggerAutopsy) {
        setAutopsy(null);
        setAutopsyError(null);
      }

      try {
        const res = await fetch('/api/audit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            walletAddress,
            latencySec: nextLatencySec,
            clipSizeUsd: nextClipSizeUsd,
            shield: nextShield,
          }),
        });
        const data = (await res.json()) as WalletAuditResponse & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || 'Failed to audit Solana wallet.');
        }

        if (reqId !== auditRequestIdRef.current) return;

        setAudit(data);
        if (triggerAutopsy && data.summary.totalTrades > 0) {
          void fetchAutopsy(data);
        }
      } catch (err) {
        if (reqId !== auditRequestIdRef.current) return;
        setAuditError(
          err instanceof Error ? err.message : 'Wallet audit failed.'
        );
      } finally {
        if (reqId === auditRequestIdRef.current) {
          setAuditLoading(false);
        }
      }
    },
    [fetchAutopsy]
  );

  const loadDiscover = useCallback(async () => {
    setDiscoverLoading(true);
    setDiscoverError(null);
    try {
      const res = await fetch('/api/discover');
      const data = (await res.json()) as DiscoverResponse;
      if (!res.ok) {
        throw new Error(data.error || 'Could not load trending Solana whales.');
      }
      setWhales(data.whales || []);

      if (!didAutoAuditRef.current && data.whales && data.whales.length > 0) {
        didAutoAuditRef.current = true;
        void runAudit({
          walletAddress: data.whales[0].address,
          nextLatencySec: 10,
          nextClipSizeUsd: 100,
          nextShield: null,
          triggerAutopsy: true,
        });
      }
    } catch (err) {
      setDiscoverError(
        err instanceof Error ? err.message : 'Failed to fetch trending whales.'
      );
    } finally {
      setDiscoverLoading(false);
    }
  }, [runAudit]);

  useEffect(() => {
    void loadDiscover();
  }, [loadDiscover]);

  // Support 1-click ?demo=1 entry from landing page
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('demo') === '1') {
        enableDemoWallet();
      }
    } catch {
      // Ignore URL parse errors
    }
  }, [enableDemoWallet]);

  const handleSelectWallet = (address: string) => {
    setActiveShield(null);
    setActiveTab('overview');
    void runAudit({
      walletAddress: address,
      nextLatencySec: latencySec,
      nextClipSizeUsd: clipSizeUsd,
      nextShield: null,
      triggerAutopsy: true,
    });
  };

  const handleParamsChange = (nextLat: number, nextClip: number) => {
    setLatencySec(nextLat);
    setClipSizeUsd(nextClip);
    if (!activeWallet) return;
    void runAudit({
      walletAddress: activeWallet,
      nextLatencySec: nextLat,
      nextClipSizeUsd: nextClip,
      nextShield: activeShield,
      triggerAutopsy: false,
    });
  };

  const handleToggleShield = (nextShield: KrillShield | null) => {
    setActiveShield(nextShield);
    if (!activeWallet) return;

    const adjustedLat = nextShield
      ? Math.min(latencySec, Math.max(1, nextShield.maxLatencySec))
      : latencySec;
    const adjustedClip = nextShield
      ? Math.min(clipSizeUsd, Math.max(25, nextShield.maxClipUsd))
      : clipSizeUsd;

    setLatencySec(adjustedLat);
    setClipSizeUsd(adjustedClip);

    void runAudit({
      walletAddress: activeWallet,
      nextLatencySec: adjustedLat,
      nextClipSizeUsd: adjustedClip,
      nextShield,
      triggerAutopsy: false,
    });
  };

  const navItems: {
    id: DashboardTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
  }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    { id: 'discover', label: 'Discover', icon: Compass },
    { id: 'autopsy', label: 'AI Autopsy', icon: Bot, badge: 'Beta' },
    { id: 'forensics', label: 'Trade Forensics', icon: Table2 },
    { id: 'jupiter', label: 'Jupiter Guard', icon: ShieldCheck },
  ];

  // Determine reactive Big Fat Fish pose for the Overview companion card
  const companionPose: DafeiyuPose = autopsyLoading
    ? 'thinking'
    : activeShield
      ? 'helmet'
      : audit?.breakdown.verdict === 'TOXIC_TRAP'
        ? 'angry'
        : audit?.breakdown.verdict === 'COPYABLE'
          ? 'happy'
          : audit?.breakdown.verdict === 'CAUTION'
            ? 'thinking'
            : 'greeting';

  const retentionAtSelectedLatency =
    audit?.decayCurve.find((p) => p.latencySec === latencySec)
      ?.alphaRetentionPct ??
    (audit ? Math.max(0, 100 - audit.summary.alphaDecayPct) : 0);

  return (
    <div className="flex min-h-screen flex-col bg-[#0b0b0b] text-white">
      {/* Cloudflare-style Slim Top Utility Bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/[0.08] bg-[#0b0b0b]/95 px-4 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <KrillLogo size={30} />
            <span className="text-[15px] font-semibold tracking-[-0.03em] text-white">
              Krill
            </span>
          </Link>
          <span className="hidden text-[#525252] sm:inline">/</span>
          <span className="hidden text-[12px] text-[#868f97] sm:inline">
            Solana Whale Forensics
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('discover')}
            className="fey-pill-ghost inline-flex h-[34px] items-center gap-1.5 px-3 text-[12px] font-medium"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Audit wallet</span>
          </button>

          {walletMode === 'REAL' && realAddress && (
            <>
              <button
                type="button"
                onClick={() => handleSelectWallet(realAddress)}
                disabled={auditLoading}
                className="fey-pill-ghost hidden sm:inline-flex h-[34px] items-center gap-1.5 border-[#4ebe96]/45 px-3 text-[12px] font-medium text-[#4ebe96] disabled:opacity-50"
              >
                <Wallet className="h-3.5 w-3.5" />
                Audit My Wallet
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('jupiter')}
                title="View live wallet balances in Jupiter Guard"
                className="hidden md:inline-flex h-[34px] items-center gap-2 rounded-full border border-white/[0.1] bg-[#131313] px-3 text-[11px] font-medium text-[#cccccc] hover:border-[#868f97]"
              >
                <span className="tnum text-white">
                  {balancesLoading ? '…' : `${solBalance.toFixed(2)} SOL`}
                </span>
                <span className="text-[#525252]">·</span>
                <span className="tnum text-white">
                  {balancesLoading ? '…' : formatUsd(usdcBalance, true)}
                </span>
              </button>
            </>
          )}

          {walletMode === 'DEMO' && (
            <div className="inline-flex h-[34px] items-center gap-1.5 rounded-full border border-[#ffa16c]/45 bg-[#ffa16c]/10 pl-3 pr-1.5 text-[11px] font-medium text-[#ffa16c]">
              <button
                type="button"
                onClick={() => setActiveTab('jupiter')}
                className="inline-flex items-center gap-1.5 hover:text-white"
                title="Open Jupiter Guard with Demo Wallet"
              >
                <FlaskConical className="h-3 w-3" />
                <span>PAPER</span>
                <span className="hidden sm:inline tnum text-white">
                  {solBalance.toFixed(1)} SOL · {formatUsd(usdcBalance, true)}
                </span>
              </button>
              <button
                type="button"
                onClick={disableDemoWallet}
                title="Exit Demo Wallet"
                className="ml-0.5 rounded-full p-1 text-[#ffa16c]/80 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          {walletMode === 'NONE' && (
            <button
              type="button"
              onClick={enableDemoWallet}
              className="fey-pill-ghost inline-flex h-[34px] items-center gap-1.5 border-[#ffa16c]/45 px-3 text-[12px] font-medium text-[#ffa16c] hover:border-[#ffa16c]"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span>Demo Wallet</span>
            </button>
          )}

          <WalletMultiButton />
        </div>
      </header>

      {/* Body Shell: Collapsible Left Sidebar + Tab Workspace */}
      <div className="flex flex-1 min-h-0">
        {/* Left Sidebar (Cloudflare skeleton) */}
        <aside
          className={`hidden md:flex flex-col justify-between border-r border-white/[0.08] bg-[#0b0b0b] transition-all duration-200 ${
            sidebarCollapsed ? 'w-[66px]' : 'w-[228px]'
          }`}
        >
          <div className="flex flex-col">
            {/* Active Wallet Context Switcher (mirrors Cloudflare's ← domain.com) */}
            <button
              type="button"
              onClick={() => setActiveTab('discover')}
              title={activeWallet || 'Select a Solana whale'}
              className="flex h-12 items-center gap-2.5 border-b border-white/[0.08] px-4 text-left transition hover:bg-[#131313]"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-[#868f97]" />
              {!sidebarCollapsed && (
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-medium text-white">
                    {activeWallet
                      ? shortenAddress(activeWallet, 5)
                      : 'Select whale'}
                  </div>
                </div>
              )}
            </button>

            {/* Tab Navigation */}
            <nav className="py-2 space-y-0.5" aria-label="Dashboard tabs">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={`relative flex w-full items-center gap-3 px-4 py-2.5 text-[13px] font-medium transition ${
                      isActive
                        ? 'bg-[#131313] text-white'
                        : 'text-[#868f97] hover:bg-[#131313]/60 hover:text-[#cccccc]'
                    }`}
                  >
                    {isActive && (
                      <span className="absolute inset-y-1.5 left-0 w-[2px] rounded-r bg-[#479ffa]" />
                    )}
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-white' : 'text-[#868f97]'
                      }`}
                    />
                    {!sidebarCollapsed && (
                      <>
                        <span className="flex-1 text-left">{item.label}</span>
                        {item.badge && (
                          <span className="rounded-full border border-[#ffa16c]/45 px-1.5 py-0.5 text-[10px] leading-none text-[#ffa16c]">
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Collapse Sidebar Button (exact Cloudflare detail) */}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="flex h-11 items-center gap-2.5 border-t border-white/[0.08] px-4 text-[12px] text-[#868f97] transition hover:bg-[#131313] hover:text-white"
          >
            {sidebarCollapsed ? (
              <ChevronsRight className="mx-auto h-4 w-4" />
            ) : (
              <>
                <ChevronsLeft className="h-4 w-4" />
                <span>Collapse sidebar</span>
              </>
            )}
          </button>
        </aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile Horizontal Tab Bar */}
          <div className="flex items-center gap-4 overflow-x-auto border-b border-white/[0.08] px-4 py-2.5 md:hidden">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`whitespace-nowrap pb-1 text-[12px] font-medium border-b ${
                    isActive
                      ? 'border-[#479ffa] text-white'
                      : 'border-transparent text-[#868f97]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <main className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-6 sm:px-8">
            {auditError && (
              <div className="mb-5 flex items-center gap-3 rounded-[10px] border border-[#e06c75]/45 bg-[#e06c75]/10 px-4 py-3 text-[13px] text-[#f3b0b5]">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#e06c75]" />
                <span>{auditError}</span>
              </div>
            )}

            {/* TAB: DISCOVER */}
            {activeTab === 'discover' && (
              <WhalePicker
                whales={whales}
                discoverLoading={discoverLoading}
                discoverError={discoverError}
                activeWallet={activeWallet}
                auditLoading={auditLoading}
                onSelectWallet={handleSelectWallet}
                onRefreshDiscover={() => void loadDiscover()}
              />
            )}

            {/* Loading Gate for Audit-Dependent Tabs */}
            {activeTab !== 'discover' && auditLoading && !audit && (
              <div className="fey-card flex min-h-[360px] flex-col items-center justify-center gap-4 p-10 text-center">
                <DafeiyuAvatar
                  pose="thinking"
                  size={84}
                  framed={false}
                  className="animate-pulse"
                />
                <div className="space-y-1">
                  <p className="text-[15px] font-medium text-white">
                    Running deterministic Solana forensics…
                  </p>
                  <p className="text-[12px] text-[#868f97]">
                    Fetching swap fills, pool liquidity reserves &amp; 1m OHLCV via CoinGecko API
                  </p>
                </div>
              </div>
            )}

            {/* Empty Gate if no wallet loaded */}
            {activeTab !== 'discover' && !auditLoading && !audit && (
              <div className="fey-card flex min-h-[300px] flex-col items-center justify-center gap-4 p-10 text-center">
                <DafeiyuAvatar pose="sleeping" size={84} framed={false} />
                <p className="text-[14px] text-[#868f97]">
                  No whale wallet audited yet. Pick a trending trader or paste a Solana address.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('discover')}
                  className="fey-pill-cta inline-flex h-10 items-center gap-2 px-5 text-[13px] font-medium"
                >
                  Open Discover
                  <ArrowRight className="h-3.5 w-3.5 text-[#ffa16c]" />
                </button>
              </div>
            )}

            {/* TAB: OVERVIEW (Cloudflare 2-column layout: Center Metrics+Charts + Right Quick Actions Rail) */}
            {activeTab === 'overview' && audit && (
              <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
                {/* Center Column */}
                <div className="space-y-6 xl:col-span-8">
                  {/* Cloudflare-style Page Title + Inline Latency Selector */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h1 className="fey-heading text-[26px] text-white">
                        Overview
                      </h1>
                      <span className="tnum text-[11px] uppercase tracking-[0.06em] text-[#868f97]">
                        Audited {new Date(audit.fetchedAt).toLocaleTimeString()}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-2.5">
                      <div className="flex items-center gap-4 text-[13px]">
                        <span className="text-[#868f97]">Copy Latency:</span>
                        {LATENCY_STEPS.map((sec) => {
                          const active = latencySec === sec;
                          return (
                            <button
                              key={sec}
                              type="button"
                              onClick={() => handleParamsChange(sec, clipSizeUsd)}
                              className={`tnum pb-1 font-medium transition border-b ${
                                active
                                  ? 'border-[#479ffa] text-white'
                                  : 'border-transparent text-[#868f97] hover:text-[#cccccc]'
                              }`}
                            >
                              {sec}s
                            </button>
                          );
                        })}
                      </div>

                      {auditLoading && (
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-[#ffa16c]">
                          <Loader2 className="h-3 w-3 animate-spin" />
                          Updating…
                        </span>
                      )}
                    </div>
                  </div>

                  {audit.warnings && audit.warnings.length > 0 && (
                    <div className="rounded-[10px] border border-[#ffa16c]/35 bg-[#ffa16c]/10 px-4 py-3 text-[12px] text-[#ffd8c2] space-y-1">
                      {audit.warnings.map((w, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#ffa16c]" />
                          <span>{w}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Cloudflare-style Stacked KPI + Mini-Sparkline Rows */}
                  <div className="fey-card divide-y divide-white/[0.07] px-5 py-1">
                    {/* Row 1: Whale Realized PnL */}
                    <div className="grid grid-cols-12 items-center gap-4 py-4">
                      <div className="col-span-5 sm:col-span-4">
                        <div className="text-[12px] text-[#868f97]">
                          Whale Realized PnL
                        </div>
                        <div className="tnum mt-1 text-[24px] font-bold tracking-[-0.05em] text-white">
                          {formatSignedUsd(audit.summary.whaleRealizedPnlUsd, true)}
                        </div>
                      </div>
                      <div className="col-span-7 sm:col-span-8 h-12">
                        {audit.equitySeries.length > 1 ? (
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={audit.equitySeries}>
                              <Area
                                type="monotone"
                                dataKey="whaleCumPnl"
                                stroke="#479ffa"
                                strokeWidth={1.75}
                                fill="#479ffa"
                                fillOpacity={0.14}
                                dot={false}
                                isAnimationActive={false}
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        ) : (
                          <div className="flex h-full items-center justify-end text-[11px] text-[#525252]">
                            Insufficient round-trips for sparkline
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Row 2: Krill Simulated PnL */}
                    <div className="grid grid-cols-12 items-center gap-4 py-4">
                      <div className="col-span-5 sm:col-span-4">
                        <div className="text-[12px] text-[#868f97]">
                          Krill Sim PnL (+{latencySec}s)
                        </div>
                        <div
                          className={`tnum mt-1 text-[24px] font-bold tracking-[-0.05em] ${
                            audit.summary.krillRealizedPnlUsd >= 0
                              ? 'text-[#4ebe96]'
                              : 'text-[#e06c75]'
                          }`}
                        >
                          {formatSignedUsd(audit.summary.krillRealizedPnlUsd, true)}
                        </div>
                      </div>
                      <div className="col-span-7 sm:col-span-8 h-12">
                        {audit.equitySeries.length > 1 ? (
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={audit.equitySeries}>
                              <Area
                                type="monotone"
                                dataKey="krillCumPnl"
                                stroke="#ffa16c"
                                strokeWidth={1.75}
                                fill="#ffa16c"
                                fillOpacity={0.14}
                                dot={false}
                                isAnimationActive={false}
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        ) : (
                          <div className="flex h-full items-center justify-end text-[11px] text-[#525252]">
                            —
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Row 3: Alpha Retention across Latency */}
                    <div className="grid grid-cols-12 items-center gap-4 py-4">
                      <div className="col-span-5 sm:col-span-4">
                        <div className="text-[12px] text-[#868f97]">
                          Alpha Retained
                        </div>
                        <div className="tnum mt-1 text-[24px] font-bold tracking-[-0.05em] text-white">
                          {formatPct(retentionAtSelectedLatency)}
                        </div>
                      </div>
                      <div className="col-span-7 sm:col-span-8 h-12">
                        {audit.decayCurve.length > 1 && (
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={audit.decayCurve}>
                              <Area
                                type="monotone"
                                dataKey="alphaRetentionPct"
                                stroke="#4ebe96"
                                strokeWidth={1.75}
                                fill="#4ebe96"
                                fillOpacity={0.14}
                                dot={false}
                                isAnimationActive={false}
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Full Interactive Chart */}
                  <EquityDecayChart
                    equitySeries={audit.equitySeries}
                    decayCurve={audit.decayCurve}
                    summary={audit.summary}
                    latencySec={latencySec}
                    clipSizeUsd={clipSizeUsd}
                    loading={auditLoading}
                    onParamsChange={handleParamsChange}
                  />

                  {/* Deterministic Copyability Breakdown */}
                  <CopyabilityCard
                    breakdown={audit.breakdown}
                    summary={audit.summary}
                    shieldActive={Boolean(activeShield)}
                  />
                </div>

                {/* Right Rail (Cloudflare Quick Actions + Status + Companion) */}
                <aside className="space-y-6 xl:col-span-4">
                  {/* Quick Actions */}
                  <div className="fey-card p-5 space-y-4">
                    <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-white">
                      Quick Actions
                    </h2>

                    <div className="flex flex-col gap-2 text-[13px]">
                      <button
                        type="button"
                        onClick={() => setActiveTab('discover')}
                        className="text-left text-[#479ffa] hover:underline"
                      >
                        Switch Whale Wallet
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void runAudit({
                            walletAddress: audit.walletAddress,
                            nextLatencySec: latencySec,
                            nextClipSizeUsd: clipSizeUsd,
                            nextShield: activeShield,
                            triggerAutopsy: false,
                          })
                        }
                        className="inline-flex items-center gap-1.5 text-left text-[#479ffa] hover:underline"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Re-run Deterministic Audit
                      </button>
                      <a
                        href={`https://solscan.io/account/${audit.walletAddress}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-[#479ffa] hover:underline"
                      >
                        Inspect on Solscan
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>

                    {/* Krill Shield Mode Toggle (mirrors Cloudflare's Under Attack Mode!) */}
                    <div className="border-t border-white/[0.07] pt-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-[13px] font-medium text-white">
                            Krill Shield Mode
                          </div>
                          <p className="mt-0.5 text-[12px] leading-[1.45] text-[#868f97]">
                            Block thin-pool &amp; high-slippage fills across simulation and Jupiter Guard.
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={Boolean(activeShield)}
                          aria-label="Toggle Krill Shield Mode"
                          onClick={() =>
                            handleToggleShield(
                              activeShield
                                ? null
                                : autopsy?.krillShield ?? DEFAULT_FALLBACK_SHIELD
                            )
                          }
                          className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition ${
                            activeShield
                              ? 'border-[#4ebe96] bg-[#4ebe96]/25'
                              : 'border-[#525252] bg-[#131313]'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 rounded-full transition-transform ${
                              activeShield
                                ? 'translate-x-5 bg-[#4ebe96]'
                                : 'translate-x-1 bg-[#868f97]'
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Clip Size Selector */}
                    <div className="border-t border-white/[0.07] pt-4 space-y-2">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="text-[#868f97]">Your Clip Size</span>
                        <span className="tnum font-medium text-white">
                          {formatUsd(clipSizeUsd)}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {CLIP_STEPS.map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => handleParamsChange(latencySec, amt)}
                            className={`tnum rounded-full px-3 py-1 text-[11px] font-medium transition ${
                              clipSizeUsd === amt
                                ? 'border border-white/65 bg-[#0b0b0b] text-white'
                                : 'border border-white/10 text-[#868f97] hover:text-white'
                            }`}
                          >
                            {formatUsd(amt, true)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Whale Risk Summary (mirrors Domain Registration / Active Subscriptions) */}
                  <div className="fey-card p-5 space-y-3 text-[12px]">
                    <h2 className="text-[15px] font-semibold text-white">
                      Wallet Telemetry
                    </h2>
                    <div className="space-y-2 text-[#868f97]">
                      <div className="flex items-center justify-between">
                        <span>Copyability</span>
                        <span className="tnum font-semibold text-white">
                          {Math.round(audit.breakdown.score)} / 100
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Swaps / Round-trips</span>
                        <span className="tnum text-[#cccccc]">
                          {audit.summary.totalTrades} /{' '}
                          {audit.summary.matchedRoundTrips}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Median Hold</span>
                        <span className="tnum text-[#cccccc]">
                          {formatHoldMinutes(audit.breakdown.medianHoldMinutes)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Thin Pools (&lt;$100k)</span>
                        <span className="tnum text-[#cccccc]">
                          {formatPct(audit.breakdown.thinPoolTradePct)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Big Fat Fish AI Companion Card */}
                  <div className="fey-card p-5 space-y-3.5">
                    <div className="flex items-center gap-3">
                      <DafeiyuAvatar pose={companionPose} size={48} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[13px] font-semibold text-white">
                            Big Fat Fish
                          </span>
                          <span className="rounded-full border border-[#ffa16c]/45 px-1.5 py-0.5 text-[9px] text-[#ffa16c]">
                            AI
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-[#868f97]">
                          {autopsyLoading
                            ? 'Dissecting whale fills…'
                            : activeShield
                              ? 'Krill Shield helmet armed'
                              : autopsy
                                ? autopsy.archetype.replace(/_/g, ' ')
                                : 'Ready for Whale Autopsy'}
                        </p>
                      </div>
                    </div>

                    <p className="text-[12px] leading-[1.5] text-[#cccccc]">
                      {autopsy
                        ? autopsy.headline
                        : 'Open AI Autopsy for a full forensic memo, archetype classification, and Forensic Desk Q&A.'}
                    </p>

                    <button
                      type="button"
                      onClick={() => setActiveTab('autopsy')}
                      className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#479ffa] hover:underline"
                    >
                      Open AI Autopsy
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Data Attribution */}
                  <div className="px-1 text-[11px] leading-[1.5] text-[#868f97]">
                    Market &amp; onchain data powered by{' '}
                    <a
                      href="https://www.coingecko.com/en/api"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#cccccc] underline decoration-[#525252] underline-offset-2 hover:text-[#ffa16c]"
                    >
                      CoinGecko API
                    </a>
                    . Live swap quotes via Jupiter v1.
                  </div>
                </aside>
              </div>
            )}

            {/* TAB: AI AUTOPSY */}
            {activeTab === 'autopsy' && audit && (
              <DeepSeekAutopsy
                audit={audit}
                autopsy={autopsy}
                loading={autopsyLoading}
                error={autopsyError}
                activeShield={activeShield}
                onRunAutopsy={() => void fetchAutopsy(audit)}
                onToggleShield={handleToggleShield}
              />
            )}

            {/* TAB: TRADE FORENSICS */}
            {activeTab === 'forensics' && audit && (
              <TradeForensicsTable
                trades={audit.trades}
                shieldActive={Boolean(activeShield)}
              />
            )}

            {/* TAB: JUPITER GUARD */}
            {activeTab === 'jupiter' && audit && (
              <JupiterGuardPanel
                holdings={audit.holdings}
                clipSizeUsd={clipSizeUsd}
                activeShield={activeShield}
              />
            )}

            {/* Persistent Terminal Footer with CoinGecko Attribution */}
            <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-4 text-[11px] text-[#868f97]">
              <span>
                Krill · Deterministic Solana Copy-Trade Forensics
              </span>
              <span>
                Market &amp; onchain data powered by{' '}
                <a
                  href="https://www.coingecko.com/en/api"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#cccccc] underline decoration-[#525252] underline-offset-2 hover:text-[#ffa16c]"
                >
                  CoinGecko API
                </a>
                {' · '}Live quotes via Jupiter Swap API v1
              </span>
            </footer>
          </main>
        </div>
      </div>
    </div>
  );
}
