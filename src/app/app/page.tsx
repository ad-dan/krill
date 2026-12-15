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
const CLIP_STEPS = [250, 1000, 2500, 5000];

const DEFAULT_FALLBACK_SHIELD: KrillShield = {
  maxLatencySec: 5,
  minPoolLiquidityUsd: 100_000,
  maxClipUsd: 1000,
  maxSlippageBps: 100,
  skipThinPools: true,
  rationale:
    'Default Krill Shield: filters pools under $100k liquidity and caps slippage at 100 bps.',
};

export default function KrillBillDashboardPage() {
  // Cloudflare 2-level hierarchy: Level 1 = Discover Directory, Level 2 = Wallet Workspace
  const [viewLevel, setViewLevel] = useState<ViewLevel>('wallet');
  const [activeTab, setActiveTab] = useState<WalletTab>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [whales, setWhales] = useState<WhaleCandidate[]>([]);
  const [discoverLoading, setDiscoverLoading] = useState(true);
  const [discoverError, setDiscoverError] = useState<string | null>(null);

  const [activeWallet, setActiveWallet] = useState('');
  const [latencySec, setLatencySec] = useState(10);
  const [clipSizeUsd, setClipSizeUsd] = useState(1000);
  const [activeShield, setActiveShield] = useState<KrillShield | null>(null);

  const [audit, setAudit] = useState<WalletAuditResponse | null>(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  const [autopsy, setAutopsy] = useState<AutopsyResponse | null>(null);
  const [autopsyLoading, setAutopsyLoading] = useState(false);
  const [autopsyError, setAutopsyError] = useState<string | null>(null);

  const didAutoAuditRef = useRef(false);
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
    []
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
          nextClipSizeUsd: 1000,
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
      ? Math.min(clipSizeUsd, Math.max(100, nextShield.maxClipUsd))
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
    { id: 'autopsy', label: 'AI Autopsy', icon: Bot },
    { id: 'forensics', label: 'Trade Forensics', icon: Table2 },
    { id: 'jupiter', label: 'Jupiter Guard', icon: ShieldCheck },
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
              aria-label="Audit wallet"
              className="kb-btn-ghost inline-flex h-9 items-center gap-1.5 px-3 sm:px-3.5 text-[13px] font-medium"
            >
              <Plus className="h-3.5 w-3.5 text-[#ffa16c]" />
              <span className="hidden sm:inline">Audit wallet</span>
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
            activeWallet={activeWallet}
            auditLoading={auditLoading}
            onSelectWallet={handleSelectWallet}
            onRefreshDiscover={() => void loadDiscover()}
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
                      Running deterministic Solana forensics…
                    </p>
                    <p className="text-[14px] text-[#8a939e]">
                      Fetching swap fills, pool liquidity reserves, and 1m OHLCV via CoinGecko API.
                    </p>
                  </div>
                </div>
              )}

              {/* Empty Gate */}
              {!auditLoading && !audit && (
                <div className="flex min-h-[300px] flex-col items-center justify-center gap-4 border-y border-white/[0.08] py-16 text-center">
                  <MoeWhaleIcon size={64} />
                  <p className="text-[14px] text-[#8a939e]">
                    Select a trending Solana trader or paste any wallet address to run an audit.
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
                        <span className="tnum text-[13px] text-[#8a939e]">
                          Audited {new Date(audit.fetchedAt).toLocaleTimeString()}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                        <div className="flex flex-wrap items-center gap-4">
                          <span className="text-[13px] text-[#868f97]">
                            Copy latency
                          </span>
                          <div className="kb-tab-group" role="radiogroup" aria-label="Copy latency">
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
                                {sec}s
                              </button>
                            ))}
                          </div>
                        </div>

                        {auditLoading && (
                          <span className="inline-flex items-center gap-1.5 text-[13px] text-[#ffa16c]">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Updating…
                          </span>
                        )}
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
                          <div className="text-[13px] font-medium text-[#8a939e]">
                            Whale realized PnL
                          </div>
                          <div className="tnum mt-1 text-[28px] font-bold tracking-[-0.04em] text-white">
                            {formatSignedUsd(
                              audit.summary.whaleRealizedPnlUsd,
                              true
                            )}
                          </div>
                          <div className="tnum mt-0.5 text-[13px] text-[#8a939e]">
                            {audit.summary.matchedRoundTrips} round-trips,{' '}
                            <span className="text-[#4da3ff]">
                              {formatPct(audit.summary.winRatePct)} win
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
                          <div className="text-[13px] font-medium text-[#8a939e]">
                            Krill sim PnL (+{latencySec}s)
                          </div>
                          <div
                            className={`tnum mt-1 text-[28px] font-bold tracking-[-0.04em] ${
                              audit.summary.krillRealizedPnlUsd >= 0
                                ? 'text-[#34d399]'
                                : 'text-[#f26d7d]'
                            }`}
                          >
                            {formatSignedUsd(
                              audit.summary.krillRealizedPnlUsd,
                              true
                            )}
                          </div>
                          <div className="tnum mt-0.5 text-[13px] text-[#8a939e]">
                            Clip {formatUsd(clipSizeUsd, true)}, avg{' '}
                            {formatUsd(audit.summary.avgPoolLiquidityUsd, true)} liq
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
                          <div className="text-[13px] font-medium text-[#8a939e]">
                            Alpha retained
                          </div>
                          <div
                            className={`tnum mt-1 text-[28px] font-bold tracking-[-0.04em] ${
                              retentionAtSelectedLatency >= 65
                                ? 'text-[#34d399]'
                                : retentionAtSelectedLatency >= 35
                                  ? 'text-[#ff8547]'
                                  : 'text-[#f26d7d]'
                            }`}
                          >
                            {formatPct(retentionAtSelectedLatency)}
                          </div>
                          <div className="tnum mt-0.5 text-[13px] text-[#8a939e]">
                            Across 0s to 60s buckets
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
                    />
                  </div>

                  {/* Sticky Right Rail — Single Clean Column Separated by Hairlines */}
                  <aside className="space-y-6 xl:sticky xl:top-20 xl:col-span-4 xl:self-start xl:border-l xl:border-white/[0.08] xl:pl-8">
                    <div className="space-y-4">
                      <h2 className="text-[16px] font-semibold text-white">
                        Quick actions
                      </h2>

                      <div className="flex flex-col gap-2.5 text-[14px]">
                        <button
                          type="button"
                          onClick={() => setViewLevel('discover')}
                          className="text-left text-[#4da3ff] transition-colors duration-150 hover:text-white"
                        >
                          Switch whale wallet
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
                          className="inline-flex items-center gap-1.5 text-left text-[#4da3ff] transition-colors duration-150 hover:text-white"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Re-run deterministic audit
                        </button>
                        <a
                          href={`https://solscan.io/account/${audit.walletAddress}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-[#4da3ff] transition-colors duration-150 hover:text-white"
                        >
                          Inspect on Solscan
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>

                      {/* Krill Shield Mode Switch */}
                      <div className="border-t border-white/[0.08] pt-5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-[14px] font-medium text-white">
                              Krill Shield mode
                            </div>
                            <p className="mt-1 text-[13px] leading-[1.45] text-[#8a939e]">
                              Block thin-pool and high-slippage fills across simulation and Jupiter Guard.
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

                      {/* Clip Size Pill Controls */}
                      <div className="border-t border-white/[0.08] pt-5 space-y-2.5">
                        <div className="flex items-center justify-between text-[13px]">
                          <span className="text-[#868f97]">Your clip size</span>
                          <span className="tnum font-semibold text-white">
                            {formatUsd(clipSizeUsd)}
                          </span>
                        </div>
                        <div className="kb-tab-group w-full justify-between" role="radiogroup" aria-label="Clip size">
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

                    {/* Wallet Telemetry */}
                    <div className="border-t border-white/[0.08] pt-6 space-y-3 text-[13px]">
                      <h2 className="text-[16px] font-semibold text-white">
                        Wallet telemetry
                      </h2>
                      <div className="space-y-2.5 text-[#8a939e]">
                        <div className="flex items-center justify-between">
                          <span>Copyability</span>
                          <span className="tnum font-semibold text-white">
                            {Math.round(audit.breakdown.score)} / 100
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Swaps / round-trips</span>
                          <span className="tnum text-[#cfd5db]">
                            {audit.summary.totalTrades} /{' '}
                            {audit.summary.matchedRoundTrips}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Median hold</span>
                          <span className="tnum text-[#cfd5db]">
                            {formatHoldMinutes(
                              audit.breakdown.medianHoldMinutes
                            )}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Thin pools (&lt;$100k)</span>
                          <span className="tnum text-[#cfd5db]">
                            {formatPct(audit.breakdown.thinPoolTradePct)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Whale Autopsy Companion Block */}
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
                            Whale Autopsy
                          </div>
                          <p className="truncate text-[13px] text-[#8a939e]">
                            {autopsyLoading
                              ? 'Analyzing whale fills…'
                              : activeShield
                                ? 'Krill Shield armed'
                                : autopsy
                                  ? autopsy.archetype.replace(/_/g, ' ')
                                  : 'Ready for forensic memo'}
                          </p>
                        </div>
                      </div>

                      <p className="text-[13px] leading-[1.5] text-[#cfd5db]">
                        {autopsy
                          ? autopsy.headline
                          : 'Open AI Autopsy for a full forensic memo, archetype breakdown, and Forensic Desk Q&A.'}
                      </p>

                      <button
                        type="button"
                        onClick={() => setActiveTab('autopsy')}
                        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#479ffa] transition-colors duration-150 hover:text-white"
                      >
                        Open AI Autopsy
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
            </main>
          </div>
        </div>
      )}
    </div>
  );
}
