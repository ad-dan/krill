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
      <div className="h-[34px] w-32 rounded-full border border-[#525252]/60 bg-[#131313] animate-pulse" />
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
        const walletParam =
          typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search).get('wallet')?.trim()
            : null;
        const targetWallet =
          walletParam && walletParam.length >= 32
            ? walletParam
            : data.whales[0].address;
        void runAudit({
          walletAddress: targetWallet,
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

  // Wallet-scoped sidebar tabs only (Discover lives one level higher!)
  const walletNavItems: {
    id: WalletTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
  }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    { id: 'autopsy', label: 'AI Autopsy', icon: Bot, badge: 'Beta' },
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
    <div className="fey-canvas-glow flex min-h-screen flex-col bg-[#0b0b0b] text-white">
      {/* Cloudflare-style Slim Top Utility Bar with 2-Level Breadcrumb */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/[0.08] bg-[#0b0b0b]/92 px-4 backdrop-blur-md">
        <div className="flex items-center gap-2.5 text-[13px]">
          <Link href="/" className="flex items-center gap-2.5">
            <KrillLogo size={30} />
            <span className="text-[15px] font-semibold tracking-[-0.03em] text-white">
              Krill<span className="text-[#ff9457]">Bill</span>
            </span>
          </Link>

          <span className="text-[#525252]">/</span>

          <button
            type="button"
            onClick={() => setViewLevel('discover')}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium transition ${
              viewLevel === 'discover'
                ? 'border border-[#ff9457]/45 bg-[#ff9457]/12 text-[#ffb085]'
                : 'text-[#868f97] hover:text-white'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            Discover
          </button>

          {viewLevel === 'wallet' && activeWallet && (
            <>
              <span className="hidden text-[#525252] sm:inline">/</span>
              <span className="hidden text-[12px] font-medium text-white sm:inline">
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
              className="fey-pill-ghost inline-flex h-[34px] items-center gap-1.5 px-3.5 text-[12px] font-medium text-white"
            >
              Back to {shortenAddress(activeWallet, 4)}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setViewLevel('discover')}
              className="fey-pill-ghost inline-flex h-[34px] items-center gap-1.5 px-3.5 text-[12px] font-medium"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Audit wallet</span>
            </button>
          )}
          <WalletMultiButton />
        </div>
      </header>

      {/* LEVEL 1: TOP-LEVEL DISCOVER DIRECTORY (One Level Above Wallet Tabs) */}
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
        /* LEVEL 2: WALLET-SCOPED WORKSPACE (Cloudflare Sidebar + Tabs) */
        <div className="flex flex-1 min-h-0">
          {/* Collapsible Left Sidebar */}
          <aside
            className={`hidden md:flex flex-col justify-between border-r border-white/[0.08] bg-[#0b0b0b] transition-all duration-200 ${
              sidebarCollapsed ? 'w-[66px]' : 'w-[228px]'
            }`}
          >
            <div className="flex flex-col">
              {/* Back-Up-One-Level Row (exact Cloudflare ← domain.com pattern) */}
              <button
                type="button"
                onClick={() => setViewLevel('discover')}
                title="Back to Discover Whales"
                className="group flex h-12 items-center gap-2.5 border-b border-white/[0.08] px-4 text-left transition hover:bg-[#131313]"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-[#868f97] transition group-hover:-translate-x-0.5 group-hover:text-white" />
                {!sidebarCollapsed && (
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-medium text-white">
                      {activeWallet
                        ? shortenAddress(activeWallet, 5)
                        : 'All Whales'}
                    </div>
                  </div>
                )}
              </button>

              {/* Wallet-Scoped Tabs */}
              <nav className="py-2 space-y-0.5" aria-label="Wallet tabs">
                {walletNavItems.map((item) => {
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
                          ? 'bg-gradient-to-r from-[#ff9457]/[0.14] via-[#ff9457]/[0.05] to-transparent text-white'
                          : 'text-[#868f97] hover:bg-[#131313]/70 hover:text-[#cccccc]'
                      }`}
                    >
                      {isActive && (
                        <span className="absolute inset-y-1.5 left-0 w-[2.5px] rounded-r bg-[#ff9457] shadow-[0_0_12px_#ff9457]" />
                      )}
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-[#ff9457]' : 'text-[#868f97]'
                        }`}
                      />
                      {!sidebarCollapsed && (
                        <>
                          <span className="flex-1 text-left">{item.label}</span>
                          {item.badge && (
                            <span className="rounded-full border border-[#ff9457]/55 bg-[#ff9457]/12 px-1.5 py-0.5 text-[10px] leading-none text-[#ffb085]">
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

            {/* Bottom Collapse Sidebar Button */}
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
                    className={`whitespace-nowrap pb-1 text-[12px] font-medium border-b-2 ${
                      isActive
                        ? 'border-[#ff9457] text-white'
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

              {/* Loading Gate */}
              {auditLoading && !audit && (
                <div className="fey-card flex min-h-[360px] flex-col items-center justify-center gap-4 p-10 text-center">
                  <MoeWhaleIcon size={64} className="animate-pulse" />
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

              {/* Empty Gate */}
              {!auditLoading && !audit && (
                <div className="fey-card flex min-h-[300px] flex-col items-center justify-center gap-4 p-10 text-center">
                  <MoeWhaleIcon size={64} />
                  <p className="text-[14px] text-[#868f97]">
                    No whale wallet selected yet. Pick a trending trader or paste a Solana address.
                  </p>
                  <button
                    type="button"
                    onClick={() => setViewLevel('discover')}
                    className="fey-pill-cta inline-flex h-10 items-center gap-2 px-5 text-[13px] font-medium"
                  >
                    Discover Whales
                    <ArrowRight className="h-3.5 w-3.5 text-[#ffa16c]" />
                  </button>
                </div>
              )}

              {/* TAB: OVERVIEW (Cloudflare 2-column layout) */}
              {activeTab === 'overview' && audit && (
                <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
                  {/* Center Column */}
                  <div className="space-y-6 xl:col-span-8">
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
                                onClick={() =>
                                  handleParamsChange(sec, clipSizeUsd)
                                }
                                className={`tnum pb-1 font-medium transition border-b-2 ${
                                  active
                                    ? 'border-[#ff9457] text-[#ffb085]'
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

                    {/* Stacked KPI + Luminous Mini-Sparkline Rows */}
                    <div className="fey-card-ember divide-y divide-white/[0.08] px-5 py-1">
                      <div className="grid grid-cols-12 items-center gap-4 py-4">
                        <div className="col-span-5 sm:col-span-4">
                          <div className="flex items-center gap-1.5 text-[12px] text-[#98a2ab]">
                            <span className="h-2 w-2 rounded-full bg-[#4da3ff] shadow-[0_0_10px_#4da3ff]" />
                            Whale Realized PnL
                          </div>
                          <div className="tnum mt-1 text-[26px] font-bold tracking-[-0.06em] text-white">
                            {formatSignedUsd(
                              audit.summary.whaleRealizedPnlUsd,
                              true
                            )}
                          </div>
                          <div className="tnum mt-0.5 text-[11px] text-[#868f97]">
                            {audit.summary.matchedRoundTrips} round-trips ·{' '}
                            <span className="text-[#4da3ff]">
                              {formatPct(audit.summary.winRatePct)} win
                            </span>
                          </div>
                        </div>
                        <div className="col-span-7 sm:col-span-8 h-14">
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
                                    <stop
                                      offset="0%"
                                      stopColor="#4da3ff"
                                      stopOpacity={0.52}
                                    />
                                    <stop
                                      offset="100%"
                                      stopColor="#4da3ff"
                                      stopOpacity={0}
                                    />
                                  </linearGradient>
                                </defs>
                                <ReferenceLine
                                  y={0}
                                  stroke="rgba(255,255,255,0.12)"
                                  strokeDasharray="2 3"
                                />
                                <RechartsTooltip
                                  contentStyle={{
                                    backgroundColor: '#111111',
                                    border: '1px solid rgba(77,163,255,0.35)',
                                    borderRadius: '8px',
                                    padding: '4px 8px',
                                    fontSize: '11px',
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
                                  strokeWidth={2.4}
                                  fill="url(#sparkWhale)"
                                  dot={false}
                                  activeDot={{ r: 4, fill: '#4da3ff' }}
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

                      <div className="grid grid-cols-12 items-center gap-4 py-4">
                        <div className="col-span-5 sm:col-span-4">
                          <div className="flex items-center gap-1.5 text-[12px] text-[#98a2ab]">
                            <span className="h-2 w-2 rounded-full bg-[#ff9457] shadow-[0_0_10px_#ff9457]" />
                            Krill Sim PnL (+{latencySec}s)
                          </div>
                          <div
                            className={`tnum mt-1 text-[26px] font-bold tracking-[-0.06em] ${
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
                          <div className="tnum mt-0.5 text-[11px] text-[#868f97]">
                            Clip{' '}
                            <span className="text-[#ffb085]">
                              {formatUsd(clipSizeUsd, true)}
                            </span>{' '}
                            · Avg{' '}
                            {formatUsd(audit.summary.avgPoolLiquidityUsd, true)}{' '}
                            liq
                          </div>
                        </div>
                        <div className="col-span-7 sm:col-span-8 h-14">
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
                                    <stop
                                      offset="0%"
                                      stopColor="#ff9457"
                                      stopOpacity={0.55}
                                    />
                                    <stop
                                      offset="100%"
                                      stopColor="#ff9457"
                                      stopOpacity={0}
                                    />
                                  </linearGradient>
                                </defs>
                                <ReferenceLine
                                  y={0}
                                  stroke="rgba(255,255,255,0.12)"
                                  strokeDasharray="2 3"
                                />
                                <RechartsTooltip
                                  contentStyle={{
                                    backgroundColor: '#111111',
                                    border: '1px solid rgba(255,148,87,0.4)',
                                    borderRadius: '8px',
                                    padding: '4px 8px',
                                    fontSize: '11px',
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
                                  stroke="#ff9457"
                                  strokeWidth={2.4}
                                  fill="url(#sparkKrill)"
                                  dot={false}
                                  activeDot={{ r: 4, fill: '#ff9457' }}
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

                      <div className="grid grid-cols-12 items-center gap-4 py-4">
                        <div className="col-span-5 sm:col-span-4">
                          <div className="flex items-center gap-1.5 text-[12px] text-[#98a2ab]">
                            <span className="h-2 w-2 rounded-full bg-[#34d399] shadow-[0_0_10px_#34d399]" />
                            Alpha Retained
                          </div>
                          <div
                            className={`tnum mt-1 text-[26px] font-bold tracking-[-0.06em] ${
                              retentionAtSelectedLatency >= 65
                                ? 'text-[#34d399]'
                                : retentionAtSelectedLatency >= 35
                                  ? 'text-[#ffb085]'
                                  : 'text-[#f26d7d]'
                            }`}
                          >
                            {formatPct(retentionAtSelectedLatency)}
                          </div>
                          <div className="tnum mt-0.5 text-[11px] text-[#868f97]">
                            Across 0s → 60s latency buckets
                          </div>
                        </div>
                        <div className="col-span-7 sm:col-span-8 h-14">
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
                                    <stop
                                      offset="0%"
                                      stopColor="#34d399"
                                      stopOpacity={0.52}
                                    />
                                    <stop
                                      offset="100%"
                                      stopColor="#34d399"
                                      stopOpacity={0}
                                    />
                                  </linearGradient>
                                </defs>
                                <RechartsTooltip
                                  contentStyle={{
                                    backgroundColor: '#111111',
                                    border: '1px solid rgba(52,211,153,0.4)',
                                    borderRadius: '8px',
                                    padding: '4px 8px',
                                    fontSize: '11px',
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
                                  strokeWidth={2.4}
                                  fill="url(#sparkAlpha)"
                                  dot={false}
                                  activeDot={{ r: 4, fill: '#34d399' }}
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

                  {/* Right Rail (Quick Actions + Wallet Telemetry + Whale Autopsy Card) */}
                  <aside className="space-y-6 xl:col-span-4">
                    <div className="fey-card p-5 space-y-4">
                      <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-white">
                        Quick Actions
                      </h2>

                      <div className="flex flex-col gap-2 text-[13px]">
                        <button
                          type="button"
                          onClick={() => setViewLevel('discover')}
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

                      {/* Krill Shield Mode Toggle */}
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
                                  : autopsy?.krillShield ??
                                      DEFAULT_FALLBACK_SHIELD
                              )
                            }
                            className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition ${
                              activeShield
                                ? 'border-[#34d399] bg-[#34d399]/25 shadow-[0_0_16px_rgba(52,211,153,0.45)]'
                                : 'border-[#525252] bg-[#131313]'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 rounded-full transition-transform ${
                                activeShield
                                  ? 'translate-x-5 bg-[#34d399] shadow-[0_0_8px_#34d399]'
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
                              onClick={() =>
                                handleParamsChange(latencySec, amt)
                              }
                              className={`tnum rounded-full px-3 py-1 text-[11px] font-medium transition ${
                                clipSizeUsd === amt
                                  ? 'border border-[#ff9457]/80 bg-[#ff9457]/14 text-[#ffb085] shadow-[0_0_14px_rgba(255,148,87,0.22)]'
                                  : 'border border-white/10 text-[#868f97] hover:border-[#ff9457]/40 hover:text-white'
                              }`}
                            >
                              {formatUsd(amt, true)}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Wallet Telemetry */}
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
                            {formatHoldMinutes(
                              audit.breakdown.medianHoldMinutes
                            )}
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

                    {/* Whale Autopsy Companion Card (Eyeless Moe Ocean Icon) */}
                    <div className="fey-card-ember p-5 space-y-3.5">
                      <div className="flex items-center gap-3">
                        {activeShield ? (
                          <MoeTurtleIcon size={46} />
                        ) : isToxicOrShark ? (
                          <MoeSharkIcon size={46} />
                        ) : (
                          <MoeWhaleIcon size={46} />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13px] font-semibold text-white">
                              Whale Autopsy
                            </span>
                            <span className="rounded-full border border-[#ffa16c]/45 px-1.5 py-0.5 text-[9px] text-[#ffa16c]">
                              AI
                            </span>
                          </div>
                          <p className="truncate text-[11px] text-[#868f97]">
                            {autopsyLoading
                              ? 'Analyzing whale fills…'
                              : activeShield
                                ? 'Krill Shield armed'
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
            </main>
          </div>
        </div>
      )}
    </div>
  );
}
