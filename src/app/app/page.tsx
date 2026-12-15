'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  Area,
  AreaChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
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
  LayoutGrid,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Table2,
} from 'lucide-react';
import { CopyabilityCard } from '@/components/CopyabilityCard';
import { DeepSeekAutopsy } from '@/components/DeepSeekAutopsy';
import { EquityDecayChart } from '@/components/EquityDecayChart';
import { JupiterGuardPanel } from '@/components/JupiterGuardPanel';
import { KrillLogo } from '@/components/KrillLogo';
import {
  MoeSharkIcon,
  MoeTurtleIcon,
  MoeWhaleIcon,
} from '@/components/OceanIcons';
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
  ReputationLeaderboardResponse,
  WalletAuditResponse,
  WhaleCandidate,
} from '@/lib/types';

const WalletMultiButton = dynamic(
  async () =>
    (await import('@solana/wallet-adapter-react-ui')).WalletMultiButton,
  {
    ssr: false,
    loading: () => (
      <div className="h-[36px] w-32 rounded-full border border-white/15 bg-[#121212] animate-pulse" />
    ),
  }
);

type ViewLevel = 'discover' | 'wallet';
type WalletTab = 'overview' | 'autopsy' | 'forensics' | 'jupiter';

interface DiscoverResponse {
  whales: WhaleCandidate[];
  poolCount: number;
  fetchedAt: string;
  error?: string;
}

const LATENCY_STEPS = [2, 5, 10, 30, 60];
const CLIP_STEPS = [10, 25, 50, 100];

const DEFAULT_FALLBACK_SHIELD: KrillShield = {
  maxLatencySec: 5,
  minPoolLiquidityUsd: 100_000,
  maxClipUsd: 50,
  maxSlippageBps: 100,
  skipThinPools: true,
  rationale:
    'Skips pools under $100k and caps slippage at 1.0%.',
};

export default function KrillBillDashboardPage() {
  // Cloudflare 2-level hierarchy: Level 1 = Discover Directory (default), Level 2 = Wallet Workspace
  const [viewLevel, setViewLevel] = useState<ViewLevel>('discover');
  const [activeTab, setActiveTab] = useState<WalletTab>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [whales, setWhales] = useState<WhaleCandidate[]>([]);
  const [discoverLoading, setDiscoverLoading] = useState(true);
  const [discoverError, setDiscoverError] = useState<string | null>(null);

  const [leaderboard, setLeaderboard] =
    useState<ReputationLeaderboardResponse | null>(null);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);

  const [activeWallet, setActiveWallet] = useState('');
  const [latencySec, setLatencySec] = useState(10);
  const [clipSizeUsd, setClipSizeUsd] = useState(25);
  const [activeShield, setActiveShield] = useState<KrillShield | null>(null);

  const [audit, setAudit] = useState<WalletAuditResponse | null>(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  const [autopsy, setAutopsy] = useState<AutopsyResponse | null>(null);
  const [autopsyLoading, setAutopsyLoading] = useState(false);
  const [autopsyError, setAutopsyError] = useState<string | null>(null);

  const auditRequestIdRef = useRef(0);
  const autopsyRequestIdRef = useRef(0);
  const autopsyCacheRef = useRef<Map<string, AutopsyResponse>>(new Map());

  const fetchAutopsy = useCallback(
    async (targetAudit: WalletAuditResponse, forceRefresh = false) => {
      const wallet = targetAudit.walletAddress;

      if (!forceRefresh) {
        const cached = autopsyCacheRef.current.get(wallet);
        if (cached) {
          setAutopsy(cached);
          setAutopsyError(null);
          return;
        }
      }

      const reqId = ++autopsyRequestIdRef.current;
      setAutopsyLoading(true);
      setAutopsyError(null);
      try {
        const res = await fetch('/api/autopsy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ audit: targetAudit, forceRefresh }),
        });
        const data = (await res.json()) as AutopsyResponse & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Failed to generate Whale Autopsy.');
        }
        if (reqId !== autopsyRequestIdRef.current) return;
        autopsyCacheRef.current.set(wallet, data);
        setAutopsy(data);
      } catch (err) {
        if (reqId !== autopsyRequestIdRef.current) return;
        setAutopsyError(
          err instanceof Error ? err.message : 'Autopsy request failed.'
        );
      } finally {
        if (reqId === autopsyRequestIdRef.current) {
          setAutopsyLoading(false);
        }
      }
    },
    []
  );

  const loadLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    try {
      const res = await fetch('/api/reputation?limit=25');
      if (!res.ok) return;
      const data = (await res.json()) as ReputationLeaderboardResponse;
      setLeaderboard(data);
    } catch {
      // Non-fatal: reputation leaderboard degrades gracefully
    } finally {
      setLeaderboardLoading(false);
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
        const cached = autopsyCacheRef.current.get(walletAddress) ?? null;
        setAutopsy(cached);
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
        if (data.reputation) {
          void loadLeaderboard();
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
    [loadLeaderboard]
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
    } catch (err) {
      setDiscoverError(
        err instanceof Error ? err.message : 'Failed to fetch trending whales.'
      );
    } finally {
      setDiscoverLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDiscover();
    void loadLeaderboard();
  }, [loadDiscover, loadLeaderboard]);

  // Lazy-load AI Whale Autopsy only when the user opens the AI Autopsy tab
  useEffect(() => {
    if (
      activeTab === 'autopsy' &&
      audit &&
      audit.summary.totalTrades > 0 &&
      !autopsy &&
      !autopsyLoading &&
      !autopsyError
    ) {
      void fetchAutopsy(audit, false);
    }
  }, [activeTab, audit, autopsy, autopsyLoading, autopsyError, fetchAutopsy]);

  const handleSelectWallet = (address: string) => {
    setActiveShield(null);
    setViewLevel('wallet');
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
      ? Math.min(clipSizeUsd, Math.max(10, Math.min(100, nextShield.maxClipUsd)))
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

  const walletNavItems: {
    id: WalletTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    { id: 'autopsy', label: 'AI Breakdown', icon: Bot },
    { id: 'forensics', label: 'Trade History', icon: Table2 },
    { id: 'jupiter', label: 'Jupiter Check', icon: ShieldCheck },
  ];

  const retentionAtSelectedLatency =
    audit?.decayCurve.find((p) => p.latencySec === latencySec)
      ?.alphaRetentionPct ??
    (audit ? Math.max(0, 100 - audit.summary.alphaDecayPct) : 0);

  const isToxicOrShark =
    audit?.breakdown.verdict === 'TOXIC_TRAP' ||
    autopsy?.archetype === 'SNIPER_SHARK' ||
    autopsy?.archetype === 'EXIT_LIQUIDITY_BAIT';

  return (
    <div className="flex min-h-screen flex-col bg-[#0b0b0b] text-white">
      {/* Slim Single-Line Top Bar with 2-Level Breadcrumb */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/[0.08] bg-[#0b0b0b]/95 px-4 backdrop-blur-sm sm:px-5">
        <div className="flex items-center gap-2.5 text-[14px]">
          <Link href="/" className="flex items-center gap-2.5">
            <KrillLogo size={30} />
            <span className="text-[17px] font-bold tracking-[-0.04em] text-white">
              Krill<span className="text-[#ffa16c]">Bill</span>
            </span>
          </Link>

          <span className="text-[#383c42]">/</span>

          <button
            type="button"
            onClick={() => setViewLevel('discover')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium transition-colors duration-150 ${
              viewLevel === 'discover'
                ? 'border-b border-[#479ffa] text-white'
                : 'text-[#868f97] hover:text-white'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            Discover
          </button>

          {viewLevel === 'wallet' && activeWallet && (
            <>
              <span className="hidden text-[#383c42] sm:inline">/</span>
              <span className="hidden text-[13px] font-medium text-white sm:inline">
                {shortenAddress(activeWallet, 5)}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {viewLevel === 'discover' && activeWallet ? (
            <button
              type="button"
              onClick={() => setViewLevel('wallet')}
              className="kb-btn-ghost inline-flex h-9 items-center gap-1.5 px-3.5 text-[13px] font-medium text-white"
            >
              Back to {shortenAddress(activeWallet, 4)}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setViewLevel('discover')}
              aria-label="Check another wallet"
              className="kb-btn-ghost inline-flex h-9 items-center gap-1.5 px-3 sm:px-3.5 text-[13px] font-medium"
            >
              <Plus className="h-3.5 w-3.5 text-[#ffa16c]" />
              <span className="hidden sm:inline">Check wallet</span>
            </button>
          )}
          <WalletMultiButton />
        </div>
      </header>

      {/* LEVEL 1: TOP-LEVEL DISCOVER DIRECTORY */}
      {viewLevel === 'discover' ? (
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-8 sm:px-8">
          <WhalePicker
            whales={whales}
            discoverLoading={discoverLoading}
            discoverError={discoverError}
            leaderboard={leaderboard}
            leaderboardLoading={leaderboardLoading}
            activeWallet={activeWallet}
            auditLoading={auditLoading}
            onSelectWallet={handleSelectWallet}
            onRefreshDiscover={() => {
              void loadDiscover();
              void loadLeaderboard();
            }}
          />
        </main>
      ) : (
        /* LEVEL 2: WALLET-SCOPED WORKSPACE */
        <div className="flex flex-1 min-h-0">
          {/* Sticky Collapsible Left Sidebar */}
          <aside
            className={`sticky top-14 hidden h-[calc(100vh-3.5rem)] shrink-0 md:flex flex-col justify-between border-r border-white/[0.08] bg-[#0b0b0b] transition-[width] duration-200 ease-out ${
              sidebarCollapsed ? 'w-[64px]' : 'w-[224px]'
            }`}
          >
            <div className="flex flex-col">
              {/* Back-Up-One-Level Row */}
              <button
                type="button"
                onClick={() => setViewLevel('discover')}
                title="Back to Discover"
                className="group flex h-12 items-center gap-2.5 border-b border-white/[0.08] px-4 text-left transition-colors duration-150 hover:bg-[#121212]"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-[#8a939e] transition-transform duration-150 group-hover:-translate-x-0.5 group-hover:text-white" />
                {!sidebarCollapsed && (
                  <span className="truncate text-[13px] font-medium text-white">
                    {activeWallet
                      ? shortenAddress(activeWallet, 5)
                      : 'All whales'}
                  </span>
                )}
              </button>

              {/* Wallet-Scoped Tabs */}
              <nav className="py-2 space-y-0.5" aria-label="Wallet sections">
                {walletNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      title={sidebarCollapsed ? item.label : undefined}
                      className={`relative flex w-full items-center gap-3 px-4 py-2.5 text-[14px] font-medium transition-colors duration-150 ${
                        isActive
                          ? 'bg-[#131313] text-white'
                          : 'text-[#868f97] hover:bg-[#131313]/60 hover:text-white'
                      }`}
                    >
                      {isActive && (
                        <span className="absolute inset-y-2 left-0 w-[2px] bg-[#479ffa]" />
                      )}
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-white' : 'text-[#868f97]'
                        }`}
                      />
                      {!sidebarCollapsed && (
                        <span className="flex-1 text-left">{item.label}</span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="flex h-11 items-center gap-2.5 border-t border-white/[0.08] px-4 text-[13px] text-[#8a939e] transition-colors duration-150 hover:bg-[#121212] hover:text-white"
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

          {/* Main Wallet Workspace */}
          <div className="flex min-w-0 flex-1 flex-col">
            {/* Mobile Wallet Tab Bar */}
            <div className="flex items-center gap-4 overflow-x-auto border-b border-white/[0.08] px-4 py-2.5 md:hidden">
              {walletNavItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`shrink-0 whitespace-nowrap pb-1.5 text-[12px] font-medium border-b transition-colors duration-150 ${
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

            <main className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-7 sm:px-8">
              {auditError && (
                <div className="mb-6 flex items-center gap-3 rounded-[10px] border border-[#f26d7d]/40 bg-[#f26d7d]/10 px-4 py-3 text-[14px] text-[#ffc4cb]">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#f26d7d]" />
                  <span>{auditError}</span>
                </div>
              )}

              {/* Loading Gate */}
              {auditLoading && !audit && (
                <div className="flex min-h-[360px] flex-col items-center justify-center gap-4 border-y border-white/[0.08] py-16 text-center">
                  <MoeWhaleIcon size={64} />
                  <div className="space-y-1">
                    <p className="text-[16px] font-semibold text-white">
                      Checking this wallet&apos;s trades…
                    </p>
                    <p className="text-[14px] text-[#868f97]">
                      Pulling recent swaps, pool sizes, and minute-by-minute prices from CoinGecko.
                    </p>
                  </div>
                </div>
              )}

              {/* Empty Gate */}
              {!auditLoading && !audit && (
                <div className="flex min-h-[300px] flex-col items-center justify-center gap-4 border-y border-white/[0.08] py-16 text-center">
                  <MoeWhaleIcon size={64} />
                  <p className="text-[14px] text-[#868f97]">
                    Pick a trending Solana trader or paste any wallet address to check it.
                  </p>
                  <button
                    type="button"
                    onClick={() => setViewLevel('discover')}
                    className="kb-btn-primary inline-flex h-10 items-center gap-2 px-5 text-[14px]"
                  >
                    Discover whales
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}

              {/* TAB: OVERVIEW */}
              {activeTab === 'overview' && audit && (
                <div className="grid grid-cols-1 gap-10 xl:grid-cols-12">
                  {/* Center Column — Open Editorial Canvas with Crisp Hairlines */}
                  <div className="space-y-8 xl:col-span-8">
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h1 className="fey-heading text-[28px] text-white">
                          Overview
                        </h1>
                        <span className="tnum text-[13px] text-[#868f97]">
                          Updated {new Date(audit.fetchedAt).toLocaleTimeString()}
                        </span>
                      </div>

                      <div className="space-y-3 border-b border-white/[0.08] pb-4">
                        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="text-[13px] text-[#868f97]">
                              How late you buy
                            </span>
                            <div className="kb-tab-group" role="radiogroup" aria-label="How late you buy">
                              {LATENCY_STEPS.map((sec) => (
                                <button
                                  key={sec}
                                  type="button"
                                  role="radio"
                                  aria-checked={latencySec === sec}
                                  data-active={latencySec === sec}
                                  onClick={() => handleParamsChange(sec, clipSizeUsd)}
                                  className="kb-tab tnum text-[13px]"
                                >
                                  +{sec}s
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <span className="text-[13px] text-[#868f97]">
                              Amount / trade
                            </span>
                            <div className="kb-tab-group" role="radiogroup" aria-label="Amount per trade">
                              {CLIP_STEPS.map((amt) => (
                                <button
                                  key={amt}
                                  type="button"
                                  role="radio"
                                  aria-checked={clipSizeUsd === amt}
                                  data-active={clipSizeUsd === amt}
                                  onClick={() => handleParamsChange(latencySec, amt)}
                                  className="kb-tab tnum text-[13px]"
                                >
                                  {formatUsd(amt, true)}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#868f97]">
                          <span className="tnum">
                            If you put{' '}
                            <span className="font-medium text-white">
                              {formatUsd(clipSizeUsd, true)}
                            </span>{' '}
                            into each buy{' '}
                            <span className="font-medium text-[#ffa16c]">
                              {latencySec}s late
                            </span>
                            : {audit.summary.buyCount} buy
                            {audit.summary.buyCount === 1 ? '' : 's'} (
                            <span className="text-[#cccccc]">
                              {formatUsd(audit.summary.totalDeployedUsd, true)} spent total
                            </span>
                            {audit.summary.closedCostBasisUsd > 0 && (
                              <>
                                , {formatUsd(audit.summary.closedCostBasisUsd, true)} sold
                              </>
                            )}
                            )
                          </span>

                          {auditLoading && (
                            <span className="inline-flex items-center gap-1.5 text-[13px] text-[#ffa16c]">
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Updating…
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {audit.warnings && audit.warnings.length > 0 && (
                      <div className="space-y-1.5 border-l-2 border-[#ff8547] bg-[#121212] px-4 py-3 text-[13px] text-[#cfd5db]">
                        {audit.warnings.map((w, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <AlertTriangle className="h-4 w-4 shrink-0 text-[#ff8547]" />
                            <span>{w}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Stacked KPI + Clean Sparkline Rows (No Outer Card Cage) */}
                    <div className="divide-y divide-white/[0.08] border-b border-white/[0.08]">
                      <div className="grid grid-cols-12 items-center gap-3 pb-5 sm:gap-4">
                        <div className="col-span-12 sm:col-span-5">
                          <div className="text-[13px] font-medium text-[#868f97]">
                            Whale profit (at {formatUsd(clipSizeUsd, true)} / trade)
                          </div>
                          <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                            <span className="tnum text-[28px] font-bold tracking-[-0.04em] text-white">
                              {formatSignedUsd(
                                audit.summary.whaleRealizedPnlUsd,
                                true
                              )}
                            </span>
                            {audit.summary.closedCostBasisUsd > 0 && (
                              <span
                                className={`tnum text-[14px] font-semibold ${
                                  audit.summary.whaleRoiPct >= 0
                                    ? 'text-[#4ebe96]'
                                    : 'text-[#e06c75]'
                                }`}
                              >
                                {formatPct(audit.summary.whaleRoiPct, true)} return
                              </span>
                            )}
                          </div>
                          <div className="tnum mt-0.5 text-[13px] text-[#868f97]">
                            {audit.summary.matchedRoundTrips} closed trades,{' '}
                            <span className="text-[#479ffa]">
                              {formatPct(audit.summary.winRatePct)} wins
                            </span>
                          </div>
                        </div>
                        <div className="col-span-12 sm:col-span-7 h-14">
                          {audit.equitySeries.length > 1 ? (
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart
                                data={audit.equitySeries}
                                margin={{ top: 4, right: 2, left: 2, bottom: 2 }}
                              >
                                <defs>
                                  <linearGradient
                                    id="sparkWhale"
                                    x1="0"
                                    y1="0"
                                    x2="0"
                                    y2="1"
                                  >
                                    <stop offset="0%" stopColor="#4da3ff" stopOpacity={0.32} />
                                    <stop offset="100%" stopColor="#4da3ff" stopOpacity={0} />
                                  </linearGradient>
                                </defs>
                                <ReferenceLine
                                  y={0}
                                  stroke="rgba(255,255,255,0.1)"
                                  strokeDasharray="2 3"
                                />
                                <RechartsTooltip
                                  contentStyle={{
                                    backgroundColor: '#121212',
                                    border: '1px solid rgba(255,255,255,0.14)',
                                    borderRadius: '8px',
                                    padding: '4px 8px',
                                    fontSize: '12px',
                                    color: '#ffffff',
                                  }}
                                  labelStyle={{ display: 'none' }}
                                  formatter={(v) => [
                                    formatSignedUsd(Number(v)),
                                    'Whale',
                                  ]}
                                />
                                <Area
                                  type="monotone"
                                  dataKey="whaleCumPnl"
                                  stroke="#4da3ff"
                                  strokeWidth={2}
                                  fill="url(#sparkWhale)"
                                  dot={false}
                                  activeDot={{ r: 3.5, fill: '#4da3ff' }}
                                  isAnimationActive={false}
                                />
                              </AreaChart>
                            </ResponsiveContainer>
                          ) : (
                            <div className="flex h-full items-center justify-end text-[13px] text-[#8a939e]">
                              Insufficient round-trips
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-12 items-center gap-3 py-5 sm:gap-4">
                        <div className="col-span-12 sm:col-span-5">
                          <div className="text-[13px] font-medium text-[#868f97]">
                            Your profit ({latencySec}s late)
                          </div>
                          <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                            <span
                              className={`tnum text-[28px] font-bold tracking-[-0.04em] ${
                                audit.summary.krillRealizedPnlUsd >= 0
                                  ? 'text-[#4ebe96]'
                                  : 'text-[#e06c75]'
                              }`}
                            >
                              {formatSignedUsd(
                                audit.summary.krillRealizedPnlUsd,
                                true
                              )}
                            </span>
                            {audit.summary.closedCostBasisUsd > 0 && (
                              <span
                                className={`tnum text-[14px] font-semibold ${
                                  audit.summary.krillRoiPct >= 0
                                    ? 'text-[#4ebe96]'
                                    : 'text-[#e06c75]'
                                }`}
                              >
                                {formatPct(audit.summary.krillRoiPct, true)} return
                              </span>
                            )}
                          </div>
                          <div className="tnum mt-0.5 text-[13px] text-[#868f97]">
                            {formatUsd(audit.summary.totalDeployedUsd, true)} spent across{' '}
                            {audit.summary.buyCount} buy
                            {audit.summary.buyCount === 1 ? '' : 's'}
                          </div>
                        </div>
                        <div className="col-span-12 sm:col-span-7 h-14">
                          {audit.equitySeries.length > 1 ? (
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart
                                data={audit.equitySeries}
                                margin={{ top: 4, right: 2, left: 2, bottom: 2 }}
                              >
                                <defs>
                                  <linearGradient
                                    id="sparkKrill"
                                    x1="0"
                                    y1="0"
                                    x2="0"
                                    y2="1"
                                  >
                                    <stop offset="0%" stopColor="#ff8547" stopOpacity={0.34} />
                                    <stop offset="100%" stopColor="#ff8547" stopOpacity={0} />
                                  </linearGradient>
                                </defs>
                                <ReferenceLine
                                  y={0}
                                  stroke="rgba(255,255,255,0.1)"
                                  strokeDasharray="2 3"
                                />
                                <RechartsTooltip
                                  contentStyle={{
                                    backgroundColor: '#121212',
                                    border: '1px solid rgba(255,255,255,0.14)',
                                    borderRadius: '8px',
                                    padding: '4px 8px',
                                    fontSize: '12px',
                                    color: '#ffffff',
                                  }}
                                  labelStyle={{ display: 'none' }}
                                  formatter={(v) => [
                                    formatSignedUsd(Number(v)),
                                    `Krill (+${latencySec}s)`,
                                  ]}
                                />
                                <Area
                                  type="monotone"
                                  dataKey="krillCumPnl"
                                  stroke="#ff8547"
                                  strokeWidth={2}
                                  fill="url(#sparkKrill)"
                                  dot={false}
                                  activeDot={{ r: 3.5, fill: '#ff8547' }}
                                  isAnimationActive={false}
                                />
                              </AreaChart>
                            </ResponsiveContainer>
                          ) : (
                            <div className="flex h-full items-center justify-end text-[13px] text-[#8a939e]">
                              N/A
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-12 items-center gap-3 py-5 sm:gap-4">
                        <div className="col-span-12 sm:col-span-5">
                          <div className="text-[13px] font-medium text-[#868f97]">
                            Profit kept
                          </div>
                          <div
                            className={`tnum mt-1 text-[28px] font-bold tracking-[-0.04em] ${
                              retentionAtSelectedLatency >= 65
                                ? 'text-[#4ebe96]'
                                : retentionAtSelectedLatency >= 35
                                  ? 'text-[#ffa16c]'
                                  : 'text-[#e06c75]'
                            }`}
                          >
                            {formatPct(retentionAtSelectedLatency)}
                          </div>
                          <div className="tnum mt-0.5 text-[13px] text-[#868f97]">
                            Share of the whale&apos;s profit left after {latencySec}s
                          </div>
                        </div>
                        <div className="col-span-12 sm:col-span-7 h-14">
                          {audit.decayCurve.length > 1 && (
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart
                                data={audit.decayCurve}
                                margin={{ top: 4, right: 2, left: 2, bottom: 2 }}
                              >
                                <defs>
                                  <linearGradient
                                    id="sparkAlpha"
                                    x1="0"
                                    y1="0"
                                    x2="0"
                                    y2="1"
                                  >
                                    <stop offset="0%" stopColor="#34d399" stopOpacity={0.32} />
                                    <stop offset="100%" stopColor="#34d399" stopOpacity={0} />
                                  </linearGradient>
                                </defs>
                                <RechartsTooltip
                                  contentStyle={{
                                    backgroundColor: '#121212',
                                    border: '1px solid rgba(255,255,255,0.14)',
                                    borderRadius: '8px',
                                    padding: '4px 8px',
                                    fontSize: '12px',
                                    color: '#ffffff',
                                  }}
                                  labelFormatter={(l) => `+${l}s`}
                                  formatter={(v) => [
                                    formatPct(Number(v)),
                                    'Retained',
                                  ]}
                                />
                                <Area
                                  type="monotone"
                                  dataKey="alphaRetentionPct"
                                  stroke="#34d399"
                                  strokeWidth={2}
                                  fill="url(#sparkAlpha)"
                                  dot={false}
                                  activeDot={{ r: 3.5, fill: '#34d399' }}
                                  isAnimationActive={false}
                                />
                              </AreaChart>
                            </ResponsiveContainer>
                          )}
                        </div>
                      </div>
                    </div>

                    <EquityDecayChart
                      equitySeries={audit.equitySeries}
                      decayCurve={audit.decayCurve}
                      summary={audit.summary}
                      latencySec={latencySec}
                      clipSizeUsd={clipSizeUsd}
                      loading={auditLoading}
                      onParamsChange={handleParamsChange}
                    />

                    <CopyabilityCard
                      breakdown={audit.breakdown}
                      summary={audit.summary}
                      shieldActive={Boolean(activeShield)}
                      reputation={audit.reputation}
                    />
                  </div>

                  {/* Sticky Right Rail — Single Clean Column Separated by Hairlines */}
                  <aside className="space-y-6 xl:sticky xl:top-20 xl:col-span-4 xl:self-start xl:border-l xl:border-white/[0.08] xl:pl-8">
                    <div className="space-y-4">
                      <h2 className="text-[16px] font-semibold text-white">
                        Actions
                      </h2>

                      <div className="flex flex-col gap-2.5 text-[14px]">
                        <button
                          type="button"
                          onClick={() => setViewLevel('discover')}
                          className="text-left text-[#479ffa] transition-colors duration-150 hover:text-white"
                        >
                          Pick another wallet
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
                          className="inline-flex items-center gap-1.5 text-left text-[#479ffa] transition-colors duration-150 hover:text-white"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Refresh numbers
                        </button>
                        <a
                          href={`https://solscan.io/account/${audit.walletAddress}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-[#479ffa] transition-colors duration-150 hover:text-white"
                        >
                          View on Solscan
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>

                      {/* Krill Shield Mode Switch */}
                      <div className="border-t border-white/[0.08] pt-5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-[14px] font-medium text-white">
                              Krill Shield
                            </div>
                            <p className="mt-1 text-[13px] leading-[1.45] text-[#868f97]">
                              Skip small pools and expensive trades in the test and on Jupiter.
                            </p>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={Boolean(activeShield)}
                            aria-label="Toggle Krill Shield mode"
                            onClick={() =>
                              handleToggleShield(
                                activeShield
                                  ? null
                                  : autopsy?.krillShield ??
                                      DEFAULT_FALLBACK_SHIELD
                              )
                            }
                            className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 ${
                              activeShield
                                ? 'border-[#34d399] bg-[#34d399]/25'
                                : 'border-white/20 bg-[#121212]'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 rounded-full transition-transform duration-150 ${
                                activeShield
                                  ? 'translate-x-5 bg-[#34d399]'
                                  : 'translate-x-1 bg-[#8a939e]'
                              }`}
                            />
                          </button>
                        </div>
                      </div>

                      {/* Simulation Capital Ledger */}
                      <div className="border-t border-white/[0.08] pt-5 space-y-2.5 text-[13px]">
                        <div className="flex items-center justify-between">
                          <span className="text-[#868f97]">Amount per trade</span>
                          <span className="tnum font-semibold text-white">
                            {formatUsd(clipSizeUsd, true)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#868f97]">Buys copied</span>
                          <span className="tnum text-[#cccccc]">
                            {audit.summary.buyCount}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#868f97]">Total spent</span>
                          <span className="tnum text-[#cccccc]">
                            {formatUsd(audit.summary.totalDeployedUsd, true)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#868f97]">Amount sold</span>
                          <span className="tnum text-[#cccccc]">
                            {formatUsd(audit.summary.closedCostBasisUsd, true)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Wallet Stats */}
                    <div className="border-t border-white/[0.08] pt-6 space-y-3 text-[13px]">
                      <h2 className="text-[16px] font-semibold text-white">
                        Wallet stats
                      </h2>
                      <div className="space-y-2.5 text-[#868f97]">
                        <div className="flex items-center justify-between">
                          <span>Copy score</span>
                          <span className="tnum font-semibold text-white">
                            {Math.round(audit.breakdown.score)} / 100
                          </span>
                        </div>
                        {audit.reputation && (
                          <div className="flex items-center justify-between">
                            <span>History score</span>
                            <span className="tnum font-semibold text-[#479ffa]">
                              {audit.reputation.reputationScore.toFixed(1)} / 100
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between">
                          <span>Total / closed trades</span>
                          <span className="tnum text-[#cccccc]">
                            {audit.summary.totalTrades} /{' '}
                            {audit.summary.matchedRoundTrips}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Typical hold time</span>
                          <span className="tnum text-[#cccccc]">
                            {formatHoldMinutes(
                              audit.breakdown.medianHoldMinutes
                            )}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Small pools (&lt;$100k)</span>
                          <span className="tnum text-[#cccccc]">
                            {formatPct(audit.breakdown.thinPoolTradePct)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* AI Breakdown Companion Block */}
                    <div className="kb-surface p-5 space-y-3.5">
                      <div className="flex items-center gap-3">
                        {activeShield ? (
                          <MoeTurtleIcon size={44} />
                        ) : isToxicOrShark ? (
                          <MoeSharkIcon size={44} />
                        ) : (
                          <MoeWhaleIcon size={44} />
                        )}
                        <div className="min-w-0">
                          <div className="text-[14px] font-semibold text-white">
                            AI Breakdown
                          </div>
                          <p className="truncate text-[13px] text-[#868f97]">
                            {autopsyLoading
                              ? 'Reading trade history…'
                              : activeShield
                                ? 'Krill Shield on'
                                : autopsy
                                  ? autopsy.archetype.replace(/_/g, ' ')
                                  : 'Ready to summarize'}
                          </p>
                        </div>
                      </div>

                      <p className="text-[13px] leading-[1.5] text-[#cccccc]">
                        {autopsy
                          ? autopsy.headline
                          : 'Open AI Breakdown for a plain-English summary of how this wallet trades and what limits to set.'}
                      </p>

                      <button
                        type="button"
                        onClick={() => setActiveTab('autopsy')}
                        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#479ffa] transition-colors duration-150 hover:text-white"
                      >
                        Open AI Breakdown
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Data Attribution */}
                    <div className="text-[13px] leading-[1.5] text-[#8a939e]">
                      Market &amp; onchain data powered by{' '}
                      <a
                        href="https://www.coingecko.com/en/api"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-white underline decoration-[#ff8547] underline-offset-4 transition-colors duration-150 hover:text-[#ff8547]"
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
                  key={audit.walletAddress}
                  audit={audit}
                  autopsy={autopsy}
                  loading={autopsyLoading}
                  error={autopsyError}
                  activeShield={activeShield}
                  onRunAutopsy={() => void fetchAutopsy(audit, Boolean(autopsy))}
                  onToggleShield={handleToggleShield}
                />
              )}

              {/* TAB: TRADE FORENSICS */}
              {activeTab === 'forensics' && audit && (
                <TradeForensicsTable
                  trades={audit.trades}
                  shieldActive={Boolean(activeShield)}
                  clipSizeUsd={clipSizeUsd}
                />
              )}

              {/* TAB: JUPITER GUARD */}
              {activeTab === 'jupiter' && audit && (
                <JupiterGuardPanel
                  holdings={audit.holdings}
                  clipSizeUsd={clipSizeUsd}
                  activeShield={activeShield}
                  onClipSizeChange={(amt) => handleParamsChange(latencySec, amt)}
                />
              )}
            </main>
          </div>
        </div>
      )}
    </div>
  );
}
