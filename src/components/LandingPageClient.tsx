'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Brain,
  Check,
  ExternalLink,
  Layers,
  Menu,
  Play,
  Sparkles,
  Waves,
  X,
} from 'lucide-react';
import { KrillLogo } from '@/components/KrillLogo';
import { HeroWakeStrip } from '@/components/HeroWakeStrip';
import {
  MoeSharkIcon,
  MoeTurtleIcon,
  MoeWhaleIcon,
} from '@/components/OceanIcons';
import type { WhaleCandidate } from '@/lib/types';
import '@/app/landing.css';

interface DiscoverApiResponse {
  whales?: WhaleCandidate[];
  poolCount?: number;
  fetchedAt?: string;
}

const PIPELINE_SOURCES = [
  'CoinGecko trades',
  'Minute-by-minute prices',
  'Pool sizes',
  'Jupiter prices',
  'Wallet history',
];

const PIPELINE_OUTPUTS = [
  'Copy score',
  'Cost of waiting',
  'AI trader profile',
  'Krill Shield',
];

const PIPELINE_TRACES = [
  { source: 0, output: 0, status: 'Scoring how easy this wallet is to copy' },
  { source: 1, output: 1, status: 'Replaying each trade 1 to 60 seconds late' },
  { source: 2, output: 3, status: 'Checking the pool is big enough to buy into' },
  { source: 3, output: 3, status: 'Getting a live price from Jupiter' },
  { source: 4, output: 2, status: 'Working out what kind of trader this is' },
];

function formatShortAddr(addr: string): string {
  if (addr.length <= 10) return addr;
  return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
}

function formatCompactUsd(val: number): string {
  const sign = val < 0 ? '-' : val > 0 ? '+' : '';
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}k`;
  return `${sign}$${abs.toFixed(0)}`;
}

function formatUnsignedUsd(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `$${(abs / 1_000).toFixed(1)}k`;
  return `$${abs.toFixed(0)}`;
}

function formatSimTimestamp(totalMs: number): string {
  const totalSec = Math.floor(totalMs / 1000);
  const ms = Math.floor(totalMs % 1000);
  const hours = Math.floor(totalSec / 3600) % 24;
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

function HalftoneCanvas({
  paused,
  ariaLabel,
}: {
  paused: boolean;
  ariaLabel: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let rafId: number | null = null;
    let t = 0;

    const drawFrame = (time: number) => {
      ctx.clearRect(0, 0, width, height);
      const spacing = width < 700 ? 14 : 11;
      const cx = width * 0.5;
      const cy = height * 0.88;
      const maxDist = Math.hypot(width * 0.65, height * 0.9);

      ctx.fillStyle = 'rgba(255, 245, 230, 0.58)';
      for (let y = spacing * 0.5; y < height; y += spacing) {
        for (let x = spacing * 0.5; x < width; x += spacing) {
          const dist = Math.hypot(x - cx, y - cy);
          const norm = Math.max(0, 1 - dist / maxDist);
          const wave = Math.sin(dist * 0.018 - time * 1.15) * 0.14;
          const r = Math.max(0, (norm * norm + wave * norm) * 2.45);
          if (r > 0.35) {
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawFrame(t);
    };

    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(canvas);
    else window.addEventListener('resize', resize);
    resize();

    if (!reducedMotion && !paused) {
      const loop = () => {
        t += 0.018;
        drawFrame(t);
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      else window.removeEventListener('resize', resize);
    };
  }, [paused]);

  return (
    <canvas
      ref={canvasRef}
      className="kb-halftone-canvas"
      role="img"
      aria-label={ariaLabel}
    />
  );
}

export function LandingPageClient() {
  const router = useRouter();
  const [motionPaused, setMotionPaused] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Hero working wallet input
  const [walletInput, setWalletInput] = useState('');

  // Live CoinGecko trending whales from /api/discover
  const [liveWhales, setLiveWhales] = useState<WhaleCandidate[]>([]);
  const [whalesLoading, setWhalesLoading] = useState(true);
  const [selectedWhaleIdx, setSelectedWhaleIdx] = useState(0);

  const [activeSatellite, setActiveSatellite] = useState(0);
  const [pipelineStep, setPipelineStep] = useState(0);
  const [pipelineLocked, setPipelineLocked] = useState(false);
  const [activeLogLine, setActiveLogLine] = useState(0);

  // Unified 1s to 60s latency simulation
  const [latencySec, setLatencySec] = useState(5.0);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setMotionPaused(true);
    }
  }, []);

  // Fetch live trending Solana whales from CoinGecko Pro via /api/discover
  useEffect(() => {
    let active = true;
    fetch('/api/discover')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: DiscoverApiResponse | null) => {
        if (!active) return;
        if (data?.whales && data.whales.length > 0) {
          setLiveWhales(data.whales.slice(0, 3));
        }
      })
      .catch(() => {
        // Handled cleanly with empty/unavailable state
      })
      .finally(() => {
        if (active) setWhalesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Subtle satellite cycling
  useEffect(() => {
    if (motionPaused) return;
    const satTimer = window.setInterval(() => {
      setActiveSatellite((prev) => (prev + 1) % 4);
    }, 1800);
    return () => window.clearInterval(satTimer);
  }, [motionPaused]);

  // Signal pipeline & simulation log cycling (pauses if user clicks a pipeline node)
  useEffect(() => {
    if (motionPaused) return;
    const pipeTimer = window.setInterval(() => {
      if (!pipelineLocked) {
        setPipelineStep((prev) => (prev + 1) % PIPELINE_TRACES.length);
      }
    }, 2600);
    const logTimer = window.setInterval(() => {
      setActiveLogLine((prev) => (prev + 1) % 4);
    }, 2200);
    return () => {
      window.clearInterval(pipeTimer);
      window.clearInterval(logTimer);
    };
  }, [motionPaused, pipelineLocked]);

  const handleWalletSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = walletInput.trim();
    if (cleaned.length >= 32) {
      router.push(`/app?wallet=${encodeURIComponent(cleaned)}`);
    } else {
      router.push('/app');
    }
  };

  const activeWhale = liveWhales[selectedWhaleIdx] ?? null;
  const trace = PIPELINE_TRACES[pipelineStep];

  // F1: Strictly chronological timestamps derived from latencySec
  const baseMs = 14 * 3600_000 + 2 * 60_000 + 7418;
  const copyMs = baseMs + Math.round(latencySec * 1000);
  const poolMs = copyMs + 290;
  const autopsyMs = copyMs + 840;

  // F3: Unified 1s to 60s linear X-axis mapping (20px to 365px = 345px span)
  const simulatedSlippageNum = Math.min(38.0, 2.4 + latencySec * 0.42);
  const simulatedSlippage = simulatedSlippageNum.toFixed(1);
  const simulatedLoss = (1.6 + latencySec * 0.38).toFixed(1);
  const startX = 20 + (latencySec / 60) * 345;
  const startY = Math.min(138, 72 + (latencySec / 60) * 62);
  const endY = Math.min(182, 134 + (latencySec / 60) * 44);
  const krillCurveD = `M${startX.toFixed(0)} ${startY.toFixed(0)} C${Math.min(350, startX + 48).toFixed(0)} ${(startY + 12).toFixed(0)}, ${Math.min(355, startX + 95).toFixed(0)} ${(endY - 10).toFixed(0)}, 365 ${endY.toFixed(0)}`;

  // F4: Accurate stacked Jupiter route bars (total bar width = 330px; Slippage GROWS as latency increases)
  const routeTotalW = 326;
  const whaleFeePct = 1.2;
  const whaleSlipPct = 2.4;
  const whaleNetPct = 100 - whaleFeePct - whaleSlipPct;

  const krillFeePct = 1.8;
  const krillSlipPct = Number(simulatedSlippage);
  const krillNetPct = Math.max(40, 100 - krillFeePct - krillSlipPct);

  const whaleNetW = Math.round((whaleNetPct / 100) * routeTotalW);
  const whaleSlipW = Math.round((whaleSlipPct / 100) * routeTotalW);
  const whaleFeeW = Math.max(8, routeTotalW - whaleNetW - whaleSlipW);

  const krillNetW = Math.round((krillNetPct / 100) * routeTotalW);
  const krillSlipW = Math.round((krillSlipPct / 100) * routeTotalW);
  const krillFeeW = Math.max(8, routeTotalW - krillNetW - krillSlipW);

  return (
    <div className={`kb-landing${motionPaused ? ' kb-paused' : ''}`}>
      <div className="kb-shell">
        {/* TOP NAVIGATION */}
        <header className="kb-nav">
          <Link href="/" className="kb-brand">
            <KrillLogo size={30} />
            <span>
              Krill<span className="kb-brand-accent">Bill</span>
            </span>
          </Link>

          <nav className="kb-nav-links" aria-label="Primary">
            <a href="#simulation" className="kb-nav-link">
              Try it
            </a>
            <a href="#pipeline" className="kb-nav-link">
              The data
            </a>
            <a href="#guardrails" className="kb-nav-link">
              Safety limits
            </a>
          </nav>

          <div className="kb-nav-right">
            <div className="kb-live-status">
              <span
                className={`kb-status-dot${liveWhales.length > 0 ? ' is-live' : ''}`}
                aria-hidden="true"
              />
              <span>Live Solana data</span>
            </div>

            <Link href="/pitch?slide=1" className="kb-btn-pitch">
              <Play className="h-3.5 w-3.5 text-[#ff9d5c]" aria-hidden="true" />
              <span>View Pitch</span>
            </Link>

            <Link href="/app" className="kb-btn-open">
              <span>Open app</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#ff9d5c]" />
            </Link>

            <button
              type="button"
              className="kb-mobile-menu-btn"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        {/* MOBILE NAVIGATION DRAWER (F6) */}
        <nav
          className={`kb-mobile-drawer${mobileMenuOpen ? ' is-open' : ''}`}
          aria-label="Mobile navigation"
        >
          <a
            href="#simulation"
            className="kb-mobile-drawer-link"
            onClick={() => setMobileMenuOpen(false)}
          >
            <span>Try it</span>
            <ArrowRight className="h-4 w-4 text-[#ff9d5c]" aria-hidden="true" />
          </a>
          <a
            href="#pipeline"
            className="kb-mobile-drawer-link"
            onClick={() => setMobileMenuOpen(false)}
          >
            <span>The data</span>
            <ArrowRight className="h-4 w-4 text-[#ff9d5c]" aria-hidden="true" />
          </a>
          <a
            href="#guardrails"
            className="kb-mobile-drawer-link"
            onClick={() => setMobileMenuOpen(false)}
          >
            <span>Safety limits</span>
            <ArrowRight className="h-4 w-4 text-[#ff9d5c]" aria-hidden="true" />
          </a>
          <Link
            href="/pitch?slide=1"
            className="kb-mobile-drawer-link"
            onClick={() => setMobileMenuOpen(false)}
          >
            <span>View Pitch</span>
            <Play className="h-4 w-4 text-[#ff9d5c]" aria-hidden="true" />
          </Link>
        </nav>

        <main>
          {/* HERO FLARE SLAB */}
          <section className="kb-hero-slab" id="hero">
            <HalftoneCanvas
              paused={motionPaused}
              ariaLabel="Animated orange dot pattern"
            />

            <div className="kb-hero-content">
              <h1 className="kb-hero-headline">
                Copying a whale?{' '}
                <span className="kb-hero-headline-muted">
                  See what you&apos;d actually make.
                </span>
              </h1>

              <p className="kb-hero-copy">
                Paste a Solana wallet and we&apos;ll show what you would have
                made copying its trades a few seconds late. By the time you
                buy, the price has usually moved, so the profit on a big
                trader&apos;s wallet is rarely the profit you get.
              </p>

              {/* Working Solana Wallet Audit Form (2A + F2 + F13) */}
              <form className="kb-hero-form" onSubmit={handleWalletSubmit}>
                <input
                  type="text"
                  className="kb-hero-input"
                  value={walletInput}
                  onChange={(e) => setWalletInput(e.target.value)}
                  placeholder="Paste a Solana wallet address"
                  aria-label="Solana wallet address to audit"
                  spellCheck={false}
                  autoComplete="off"
                />
                <button type="submit" className="kb-btn-primary">
                  <span>{walletInput.trim() ? 'Check wallet' : 'Open app'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>

              <div className="kb-hero-subactions">
                <Link href="/app?demo=1" className="kb-demo-pill">
                  <span>Try a sample wallet</span>
                </Link>
                <Link href="/pitch?slide=1" className="kb-demo-pill kb-pitch-pill">
                  <Play className="h-3.5 w-3.5 text-[#ff9d5c]" aria-hidden="true" />
                  <span>View Pitch</span>
                </Link>
                <span className="kb-trust-note">
                  Read-only. You don&apos;t need to connect a wallet.
                </span>
              </div>

              <HeroWakeStrip paused={motionPaused} />

              {/* HERO LIVE COINGECKO WHALE AUDIT STAGE */}
              <div className="kb-audit-stage">
                <svg
                  className="kb-audit-connectors"
                  viewBox="0 0 1020 368"
                  fill="none"
                  aria-hidden="true"
                >
                  <defs>
                    <filter id="kb-conn-glow" x="-60%" y="-60%" width="220%" height="220%">
                      <feGaussianBlur stdDeviation="2.5" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>
                  <path
                    id="kb-conn-path-0"
                    d="M214 54 C270 54, 290 124, 312 146"
                    className={activeSatellite === 0 ? 'kb-conn-active' : undefined}
                    stroke={
                      activeSatellite === 0
                        ? 'rgba(255,106,43,0.82)'
                        : 'rgba(255,217,168,0.18)'
                    }
                    strokeWidth={activeSatellite === 0 ? '1.5' : '1.25'}
                    strokeDasharray="4 4"
                  />
                  <path
                    id="kb-conn-path-1"
                    d="M806 78 C750 78, 730 128, 708 148"
                    className={activeSatellite === 1 ? 'kb-conn-active' : undefined}
                    stroke={
                      activeSatellite === 1
                        ? 'rgba(255,106,43,0.82)'
                        : 'rgba(255,217,168,0.18)'
                    }
                    strokeWidth={activeSatellite === 1 ? '1.5' : '1.25'}
                    strokeDasharray="4 4"
                  />
                  <path
                    id="kb-conn-path-2"
                    d="M224 294 C276 294, 294 252, 312 232"
                    className={activeSatellite === 2 ? 'kb-conn-active' : undefined}
                    stroke={
                      activeSatellite === 2
                        ? 'rgba(255,106,43,0.82)'
                        : 'rgba(255,217,168,0.18)'
                    }
                    strokeWidth={activeSatellite === 2 ? '1.5' : '1.25'}
                    strokeDasharray="4 4"
                  />
                  <path
                    id="kb-conn-path-3"
                    d="M796 312 C744 312, 726 258, 708 236"
                    className={activeSatellite === 3 ? 'kb-conn-active' : undefined}
                    stroke={
                      activeSatellite === 3
                        ? 'rgba(255,106,43,0.82)'
                        : 'rgba(255,217,168,0.18)'
                    }
                    strokeWidth={activeSatellite === 3 ? '1.5' : '1.25'}
                    strokeDasharray="4 4"
                  />

                  {/* Krill/ember signal pulses streaming into the central whale card */}
                  {!motionPaused &&
                    [0, 1, 2, 3].map((idx) => {
                      const isActive = activeSatellite === idx;
                      return (
                        <g key={idx} filter={isActive ? 'url(#kb-conn-glow)' : undefined}>
                          <path
                            d={isActive ? 'M-5 -2.4 L4 0 L-5 2.4 L-2.6 0 Z' : 'M-3.5 -1.6 L2.8 0 L-3.5 1.6 L-1.8 0 Z'}
                            fill={isActive ? '#ffd9a8' : '#ffa16c'}
                            fillOpacity={isActive ? 0.96 : 0.45}
                          >
                            <animateMotion
                              dur={isActive ? '2.2s' : '3.6s'}
                              begin={`${idx * -0.8}s`}
                              repeatCount="indefinite"
                              rotate="auto"
                            >
                              <mpath href={`#kb-conn-path-${idx}`} />
                            </animateMotion>
                          </path>
                        </g>
                      );
                    })}
                </svg>

                {/* Satellite Nodes */}
                <div
                  className={`kb-satellite kb-sat-tl${activeSatellite === 0 ? ' is-active' : ''}`}
                >
                  <Activity className="kb-sat-icon" aria-hidden="true" />
                  <div>
                    <div className="kb-sat-label">CoinGecko</div>
                    <div className="kb-sat-val">Coins trading hot right now</div>
                  </div>
                </div>

                <div
                  className={`kb-satellite kb-sat-tr${activeSatellite === 1 ? ' is-active' : ''}`}
                >
                  <Sparkles className="kb-sat-icon" aria-hidden="true" />
                  <div>
                    <div className="kb-sat-label">Minute-by-minute prices</div>
                    <div className="kb-sat-val">What a delay costs you</div>
                  </div>
                </div>

                <div
                  className={`kb-satellite kb-sat-bl${activeSatellite === 2 ? ' is-active' : ''}`}
                >
                  <Layers className="kb-sat-icon" aria-hidden="true" />
                  <div>
                    <div className="kb-sat-label">Jupiter</div>
                    <div className="kb-sat-val">Live price for your trade</div>
                  </div>
                </div>

                <div
                  className={`kb-satellite kb-sat-br${activeSatellite === 3 ? ' is-active' : ''}`}
                >
                  <MoeTurtleIcon size={24} framed={false} />
                  <div>
                    <div className="kb-sat-label">Krill Shield</div>
                    <div className="kb-sat-val">Limits that skip bad trades</div>
                  </div>
                </div>

                {/* Central Live CoinGecko Trending Whale Card */}
                <div className="kb-audit-card">
                  <div className="kb-audit-header">
                    <div className="kb-audit-header-left">
                      <div className="kb-whale-sonar">
                        <MoeWhaleIcon size={40} framed />
                      </div>
                      <div>
                        <div className="kb-audit-title">Big wallets right now</div>
                        <div className="kb-audit-subtitle">
                          {liveWhales.length > 0
                            ? 'Top traders on trending coins'
                            : whalesLoading
                              ? 'Loading from CoinGecko...'
                              : 'Paste a wallet to start'}
                        </div>
                      </div>
                    </div>
                    <div
                      className={`kb-audit-resolved${liveWhales.length === 0 ? ' is-sample' : ''}`}
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>
                        {liveWhales.length > 0 ? 'Live' : 'CoinGecko'}
                      </span>
                    </div>
                  </div>

                  {liveWhales.length > 0 && activeWhale ? (
                    <>
                      {/* Clickable switcher for 3 real trending CoinGecko whales */}
                      <div
                        className="kb-whale-tabs"
                        role="tablist"
                        aria-label="Live trending Solana whales"
                      >
                        {liveWhales.map((w, idx) => (
                          <button
                            key={w.address}
                            type="button"
                            role="tab"
                            aria-selected={selectedWhaleIdx === idx}
                            className={`kb-whale-tab${selectedWhaleIdx === idx ? ' is-selected' : ''}`}
                            onClick={() => setSelectedWhaleIdx(idx)}
                          >
                            #{idx + 1} {w.tokenSymbol.slice(0, 8)}
                          </button>
                        ))}
                      </div>

                      <div className="kb-address-row">
                        <span>{formatShortAddr(activeWhale.address)}</span>
                        <a
                          href={`https://solscan.io/account/${activeWhale.address}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="kb-address-link"
                        >
                          <span>Solscan</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </div>

                      <div className="kb-pnl-block">
                        <div className="kb-score-label">
                          Profit cashed out on {activeWhale.tokenSymbol}
                        </div>
                        <div className="kb-score-value">
                          {formatCompactUsd(activeWhale.realizedPnlUsd)}
                          <span
                            className={`kb-score-tag ${activeWhale.realizedPnlUsd >= 0 ? 'kb-c-emerald' : 'kb-c-rose'}`}
                          >
                            {activeWhale.tokenSymbol}
                          </span>
                        </div>
                      </div>

                      <div className="kb-audit-grid">
                        <div>
                          <div className="kb-audit-metric-label">
                            Amount traded
                          </div>
                          <div className="kb-audit-metric-val">
                            {formatUnsignedUsd(activeWhale.totalVolumeUsd)}
                          </div>
                        </div>
                        <div>
                          <div className="kb-audit-metric-label">
                            Buys / Sells
                          </div>
                          <div className="kb-audit-metric-val">
                            {activeWhale.buyCount} / {activeWhale.sellCount}
                          </div>
                        </div>
                        <div>
                          <div className="kb-audit-metric-label">
                            Profit still on paper
                          </div>
                          <div
                            className={`kb-audit-metric-val ${activeWhale.unrealizedPnlUsd >= 0 ? 'kb-c-emerald' : 'kb-c-rose'}`}
                          >
                            {formatCompactUsd(activeWhale.unrealizedPnlUsd)}
                          </div>
                        </div>
                        <div>
                          <div className="kb-audit-metric-label">Data source</div>
                          <div className="kb-audit-metric-val kb-c-amber-light">
                            CoinGecko Pro
                          </div>
                        </div>
                      </div>

                      <div className="kb-audit-cta-row">
                        <span className="kb-audit-metric-label">
                          Would copying this wallet work for you?
                        </span>
                        <Link
                          href={`/app?wallet=${encodeURIComponent(activeWhale.address)}`}
                          className="kb-audit-action"
                        >
                          <span>Check this wallet</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </>
                  ) : (
                    <div className="kb-pnl-block">
                      <div className="kb-score-label">
                        {whalesLoading
                          ? 'Loading top Solana traders from CoinGecko...'
                          : 'Paste a Solana address above, or open the app to browse big wallets.'}
                      </div>
                      <div className="kb-audit-cta-row">
                        <span className="kb-audit-metric-label">
                          Numbers from CoinGecko and Jupiter
                        </span>
                        <Link href="/app" className="kb-audit-action">
                          <span>Open app</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* 3-STEP SEQUENCE ROW (F7: high-contrast numerals + clean spacing) */}
          <section className="kb-steps-row" aria-label="How KrillBill works">
            <div className="kb-step-item">
              <div className="kb-step-num">01</div>
              <p className="kb-step-text">
                We pull the wallet&apos;s trades, minute-by-minute prices, and
                the size of each trading pool from CoinGecko.
              </p>
            </div>
            <div className="kb-step-item">
              <div className="kb-step-num">02</div>
              <p className="kb-step-text">
                We replay every trade as if you bought 1 to 60 seconds after
                the whale, including the extra cost of buying into a small
                pool.
              </p>
            </div>
            <div className="kb-step-item">
              <div className="kb-step-num">03</div>
              <p className="kb-step-text">
                An AI reads those results, tells you what kind of trader this
                is, and suggests limits for your own trades.
              </p>
            </div>
          </section>

          {/* LIVE SIMULATION (F1, F3, F4 fixed) */}
          <section className="kb-sim-section kb-scroll-reveal" id="simulation">
            <h2 className="kb-section-title">
              The longer you wait, the less you keep.
            </h2>
            <p className="kb-section-sub">
              Here&apos;s an example trade. Move the slider to change how many
              seconds after the whale you buy, and watch the whale&apos;s
              profit turn into your loss.
            </p>

            <div className="kb-sim-panes">
              {/* Left Terminal Pane */}
              <div className="kb-term-pane">
                <div>
                  <div className="kb-term-topbar">
                    <span className="kb-term-pill">Example · SOL to WIF</span>
                    <span className="kb-term-tag">
                      Sample numbers
                    </span>
                  </div>

                  <div className="kb-log-band">
                    <div
                      className={`kb-log-line${activeLogLine === 0 ? ' is-highlight' : ''}`}
                    >
                      <span className="kb-log-arrow">▸</span>
                      <span>
                        [{formatSimTimestamp(baseMs)}]{' '}
                        <strong className="kb-c-amber-light">WHALE</strong>{' '}
                        buys WIF with SOL
                      </span>
                    </div>
                    <div
                      className={`kb-log-line${activeLogLine === 1 ? ' is-highlight' : ''}`}
                    >
                      <span className="kb-log-arrow">▸</span>
                      <span>
                        [{formatSimTimestamp(copyMs)}]{' '}
                        <strong className="kb-c-rose">YOU</strong> copy through
                        Jupiter · price already up{' '}
                        <strong className="kb-c-rose">
                          {simulatedSlippage}%
                        </strong>
                      </span>
                    </div>
                    <div
                      className={`kb-log-line${activeLogLine === 2 ? ' is-highlight' : ''}`}
                    >
                      <span className="kb-log-arrow">▸</span>
                      <span>
                        [{formatSimTimestamp(poolMs)}]{' '}
                        <strong className="kb-c-amber">POOL</strong> is small ·
                        your buy pushes the price higher
                      </span>
                    </div>
                    <div
                      className={`kb-log-line${activeLogLine === 3 ? ' is-highlight' : ''}`}
                    >
                      <span className="kb-log-arrow">▸</span>
                      <span>
                        [{formatSimTimestamp(autopsyMs)}]{' '}
                        <strong className="text-white">AI</strong> verdict ·{' '}
                        <span className="kb-c-rose">Exit Liquidity Bait</span>
                      </span>
                    </div>
                  </div>

                  <div className="kb-latency-block">
                    <div className="kb-latency-head">
                      <label htmlFor="kbLatencySlider" className="kb-latency-label">
                        <span className="kb-dot-emerald" aria-hidden="true" />
                        <span>How late you buy</span>
                      </label>
                      <span className="kb-latency-readout">
                        {latencySec.toFixed(1)}s
                      </span>
                    </div>
                    <input
                      type="range"
                      id="kbLatencySlider"
                      className="kb-slider"
                      min={1}
                      max={60}
                      step={0.5}
                      value={latencySec}
                      onChange={(e) => setLatencySec(parseFloat(e.target.value))}
                      aria-label="Seconds between the whale's trade and your copy, from 1 to 60"
                    />
                    <div className="kb-latency-ticks">
                      <span>1s</span>
                      <span>15s</span>
                      <span>30s</span>
                      <span>45s</span>
                      <span>60s</span>
                    </div>
                  </div>
                </div>

                <div className="kb-verdict-row">
                  <div className="kb-verdict-left">
                    <MoeSharkIcon size={40} framed />
                    <div>
                      <div className="kb-verdict-label">AI read on this trader</div>
                      <div className="kb-verdict-name kb-c-rose">
                        Exit Liquidity Bait
                      </div>
                    </div>
                  </div>
                  <div className="kb-verdict-status">
                    <span className="kb-dot-amber" aria-hidden="true" />
                    <span>Sells to the people copying</span>
                  </div>
                </div>
              </div>

              {/* Right Terminal Pane */}
              <div className="kb-term-pane">
                <div className="kb-chart-stack">
                  <div className="kb-chart-card">
                    <div className="kb-chart-title">
                      <span>Whale&apos;s profit vs. yours</span>
                      <span className="kb-c-rose">
                        You -${simulatedLoss}k
                      </span>
                    </div>
                    <svg
                      className="kb-equity-svg"
                      viewBox="0 0 460 214"
                      fill="none"
                      aria-label="Chart comparing the whale's profit with yours as your delay grows from 0 to 60 seconds"
                    >
                      <line
                        x1="20"
                        y1="150"
                        x2="445"
                        y2="150"
                        stroke="#a6a09a"
                        strokeWidth="1"
                        strokeDasharray="4 4"
                        opacity="0.35"
                      />
                      <line
                        x1={startX.toFixed(0)}
                        y1="20"
                        x2={startX.toFixed(0)}
                        y2="182"
                        stroke="#ff9d5c"
                        strokeWidth="1.25"
                        strokeDasharray="4 4"
                        opacity="0.65"
                      />
                      {/* Whale curve */}
                      <path
                        d="M20 150 C60 138, 95 45, 165 42 C235 39, 290 66, 365 82"
                        stroke="#ff9d5c"
                        strokeWidth="2.75"
                        strokeLinecap="round"
                      />
                      {/* Krill curve */}
                      <path
                        d={krillCurveD}
                        stroke="#fb7185"
                        strokeWidth="2.25"
                        strokeLinecap="round"
                      />
                      <circle
                        cx={startX.toFixed(0)}
                        cy={startY.toFixed(0)}
                        r="4.5"
                        fill="#fb7185"
                      />
                      {/* Whale tag */}
                      <rect
                        x="368"
                        y="68"
                        width="86"
                        height="22"
                        rx="5"
                        fill="rgba(255, 157, 92, 0.14)"
                        stroke="rgba(255, 157, 92, 0.35)"
                      />
                      <text
                        x="411"
                        y="83"
                        textAnchor="middle"
                        fill="#ff9d5c"
                        fontFamily="var(--font-jetbrains-mono), monospace"
                        fontSize="10"
                        fontWeight="500"
                      >
                        WHALE +$18.4K
                      </text>
                      {/* Krill tag */}
                      <rect
                        x="368"
                        y="160"
                        width="86"
                        height="22"
                        rx="5"
                        fill="rgba(251, 113, 133, 0.14)"
                        stroke="rgba(251, 113, 133, 0.35)"
                      />
                      <text
                        x="411"
                        y="175"
                        textAnchor="middle"
                        fill="#fb7185"
                        fontFamily="var(--font-jetbrains-mono), monospace"
                        fontSize="10"
                        fontWeight="500"
                      >
                        YOU -${simulatedLoss}K
                      </text>
                      {/* Unified 0s to 60s X-Axis */}
                      <line
                        x1="20"
                        y1="186"
                        x2="445"
                        y2="186"
                        stroke="#2a2523"
                        strokeWidth="1"
                      />
                      <g
                        fill="#b8b2aa"
                        fontFamily="var(--font-jetbrains-mono), monospace"
                        fontSize="11"
                      >
                        <text x="20" y="204">
                          0s
                        </text>
                        <text x="100" y="204">
                          15s
                        </text>
                        <text x="184" y="204">
                          30s
                        </text>
                        <text x="270" y="204">
                          45s
                        </text>
                        <text x="354" y="204">
                          60s
                        </text>
                      </g>
                    </svg>
                  </div>

                  {/* F4: Labeled & accurately scaled Jupiter Executable Route */}
                  <div className="kb-chart-card">
                    <div className="kb-chart-title">
                      <span>Where your money goes</span>
                      <span>SOL to WIF</span>
                    </div>

                    <div className="kb-route-legend">
                      <span className="kb-legend-item">
                        <span
                          className="kb-legend-swatch"
                          style={{ background: '#34d399' }}
                        />
                        <span>What you get</span>
                      </span>
                      <span className="kb-legend-item">
                        <span
                          className="kb-legend-swatch"
                          style={{ background: '#fb7185' }}
                        />
                        <span>Lost to price moves</span>
                      </span>
                      <span className="kb-legend-item">
                        <span
                          className="kb-legend-swatch"
                          style={{ background: '#fbbf24' }}
                        />
                        <span>Fees and bots</span>
                      </span>
                    </div>

                    <svg
                      className="kb-route-svg"
                      viewBox="0 0 460 88"
                      fill="none"
                      aria-label="Bars showing how much of each dollar the whale and you keep after price moves and fees"
                    >
                      <text
                        x="4"
                        y="29"
                        fill="#b8b2aa"
                        fontFamily="var(--font-jetbrains-mono), monospace"
                        fontSize="11"
                      >
                        WHALE
                      </text>
                      <line
                        x1="62"
                        y1="10"
                        x2="62"
                        y2="76"
                        stroke="#3a3530"
                        strokeWidth="1"
                      />
                      <rect
                        x="70"
                        y="18"
                        width={whaleNetW}
                        height="14"
                        rx="3"
                        fill="#34d399"
                        fillOpacity="0.82"
                      />
                      <rect
                        x={70 + whaleNetW + 2}
                        y="18"
                        width={whaleSlipW}
                        height="14"
                        rx="3"
                        fill="#fb7185"
                      />
                      <rect
                        x={70 + whaleNetW + whaleSlipW + 4}
                        y="18"
                        width={whaleFeeW}
                        height="14"
                        rx="3"
                        fill="#fbbf24"
                      />
                      <text
                        x="408"
                        y="29"
                        fill="#34d399"
                        fontFamily="var(--font-jetbrains-mono), monospace"
                        fontSize="11"
                      >
                        {whaleNetPct.toFixed(0)}%
                      </text>

                      <text
                        x="4"
                        y="63"
                        fill="#b8b2aa"
                        fontFamily="var(--font-jetbrains-mono), monospace"
                        fontSize="11"
                      >
                        YOU
                      </text>
                      <rect
                        x="70"
                        y="52"
                        width={krillNetW}
                        height="14"
                        rx="3"
                        fill="#34d399"
                        fillOpacity="0.65"
                      />
                      <rect
                        x={70 + krillNetW + 2}
                        y="52"
                        width={krillSlipW}
                        height="14"
                        rx="3"
                        fill="#fb7185"
                      />
                      <rect
                        x={70 + krillNetW + krillSlipW + 4}
                        y="52"
                        width={krillFeeW}
                        height="14"
                        rx="3"
                        fill="#fbbf24"
                      />
                      <text
                        x="408"
                        y="63"
                        fill="#fb7185"
                        fontFamily="var(--font-jetbrains-mono), monospace"
                        fontSize="11"
                      >
                        {krillNetPct.toFixed(0)}%
                      </text>
                    </svg>
                  </div>
                </div>
              </div>
            </div>

            {/* 4 Telemetry Cards */}
            <div className="kb-telemetry-grid">
              <div className="kb-telemetry-card">
                <div className="kb-telemetry-head">
                  <div className="kb-telemetry-head-left">
                    <Activity className="kb-telemetry-icon" aria-hidden="true" />
                    <span>Cost of waiting</span>
                  </div>
                </div>
                <p className="kb-telemetry-note">
                  The whale&apos;s real profit next to what you&apos;d get
                  buying a few seconds later.
                </p>
              </div>

              <div className="kb-telemetry-card">
                <div className="kb-telemetry-head">
                  <div className="kb-telemetry-head-left">
                    <Waves className="kb-telemetry-icon" aria-hidden="true" />
                    <span>Small pools</span>
                  </div>
                </div>
                <p className="kb-telemetry-note">
                  How much your own buy moves the price on Raydium, Meteora,
                  and Pump.fun.
                </p>
              </div>

              <div className="kb-telemetry-card">
                <div className="kb-telemetry-head">
                  <div className="kb-telemetry-head-left">
                    <Brain className="kb-telemetry-icon" aria-hidden="true" />
                    <span>AI trader profile</span>
                  </div>
                </div>
                <p className="kb-telemetry-note">
                  The AI only sees the wallet&apos;s real onchain trades, so its
                  read is based on what the wallet actually did.
                </p>
              </div>

              <div className="kb-telemetry-card">
                <div className="kb-telemetry-head">
                  <div className="kb-telemetry-head-left">
                    <MoeTurtleIcon size={22} framed={false} />
                    <span>Krill Shield</span>
                  </div>
                </div>
                <p className="kb-telemetry-note">
                  Set the longest delay you&apos;ll accept and the smallest pool
                  you&apos;ll buy into, then check a live Jupiter price.
                </p>
              </div>
            </div>
          </section>

          {/* SIGNAL PIPELINE */}
          <section
            className="kb-pipeline-section kb-scroll-reveal"
            id="pipeline"
          >
            <h2 className="kb-section-title">
              Where the numbers come from
            </h2>
            <p className="kb-section-sub">
              Every number comes from CoinGecko and Jupiter. The AI only explains
              them once they&apos;re calculated. Click any box to see what it
              does.
            </p>

            <div className="kb-pipeline-diagram">
              {/* 5 Interactive Source Nodes */}
              <div className="kb-source-row">
                {PIPELINE_SOURCES.map((label, idx) => (
                  <button
                    key={label}
                    type="button"
                    className={`kb-source-node${trace.source === idx ? ' is-active' : ''}`}
                    onClick={() => {
                      setPipelineStep(idx);
                      setPipelineLocked(true);
                    }}
                  >
                    <span className="kb-node-dot" aria-hidden="true" />
                    <span className="kb-source-label">{label}</span>
                  </button>
                ))}
              </div>

              {/* 5 Converging Beams */}
              <svg
                className="kb-beams-svg"
                viewBox="0 0 1376 144"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {[
                  'M138 0 C138 86, 620 58, 620 144',
                  'M413 0 C413 82, 654 62, 654 144',
                  'M688 0 L688 144',
                  'M963 0 C963 82, 722 62, 722 144',
                  'M1238 0 C1238 86, 756 58, 756 144',
                ].map((d, idx) => (
                  <g key={d}>
                    <path d={d} className="kb-beam-base" />
                    {trace.source === idx && (
                      <>
                        <path d={d} className="kb-beam-active" />
                        <path d={d} className="kb-beam-packet" />
                      </>
                    )}
                  </g>
                ))}
              </svg>

              {/* Central Deterministic Engine */}
              <div className="kb-engine-core">
                <div className="kb-engine-kicker">Same data, same answer</div>
                <div className="kb-engine-brand">
                  <KrillLogo size={26} />
                  <span>KrillBill Core</span>
                </div>
                <div className="kb-engine-status">{trace.status}</div>
              </div>

              {/* 4 Branching Beams */}
              <svg
                className="kb-beams-svg"
                viewBox="0 0 1376 144"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {[
                  'M630 0 C630 78, 165 68, 165 144',
                  'M668 0 C668 78, 514 68, 514 144',
                  'M708 0 C708 78, 862 68, 862 144',
                  'M746 0 C746 78, 1211 68, 1211 144',
                ].map((d, idx) => (
                  <g key={d}>
                    <path d={d} className="kb-beam-base" />
                    {trace.output === idx && (
                      <>
                        <path d={d} className="kb-beam-active" />
                        <path d={d} className="kb-beam-packet" />
                      </>
                    )}
                  </g>
                ))}
              </svg>

              {/* 4 Interactive Output Nodes */}
              <div className="kb-output-row">
                {PIPELINE_OUTPUTS.map((label, idx) => (
                  <button
                    key={label}
                    type="button"
                    className={`kb-output-node${trace.output === idx ? ' is-active' : ''}`}
                    onClick={() => {
                      const matchIdx = PIPELINE_TRACES.findIndex(
                        (t) => t.output === idx
                      );
                      if (matchIdx >= 0) {
                        setPipelineStep(matchIdx);
                        setPipelineLocked(true);
                      }
                    }}
                  >
                    <span className="kb-node-dot" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 3-COLUMN FEATURE STRIP */}
          <section
            className="kb-feature-strip kb-scroll-reveal"
            id="guardrails"
            aria-label="Core capabilities"
          >
            <div className="kb-feature-col">
              <div className="kb-feature-head">
                <Activity className="kb-telemetry-icon" aria-hidden="true" />
                <span>Real numbers only</span>
              </div>
              <p className="kb-feature-body">
                Profits, price moves, and pool sizes all come straight from
                CoinGecko and Jupiter. The AI never guesses a number.
              </p>
            </div>

            <div className="kb-feature-col">
              <div className="kb-feature-head">
                <Waves className="kb-telemetry-icon" aria-hidden="true" />
                <span>What copying really costs</span>
              </div>
              <p className="kb-feature-body">
                When a whale buys into a small Solana pool, the price jumps and
                you buy after them at a worse price. See how much of their
                profit is left by the time you get in.
              </p>
            </div>

            <div className="kb-feature-col">
              <div className="kb-feature-head">
                <MoeTurtleIcon size={22} framed={false} />
                <span>Safety limits</span>
              </div>
              <p className="kb-feature-body">
                The AI sorts traders into types like Sniper Shark or Exit
                Liquidity Bait (someone who sells to their copiers). It then
                suggests Krill Shield limits for your trades, checked against
                live Jupiter prices.
              </p>
            </div>
          </section>

          {/* CLOSING FLARE SLAB */}
          <section className="kb-closing-slab kb-scroll-reveal" id="closing">
            <HalftoneCanvas
              paused={motionPaused}
              ariaLabel="Animated orange dot pattern"
            />
            <div className="kb-closing-content">
              <h2 className="kb-closing-headline">
                Check the wallet before you copy the trade.
              </h2>
              <div className="kb-closing-cta">
                <Link href="/app" className="kb-btn-primary">
                  <span>Open app</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link href="/pitch?slide=1" className="kb-demo-pill kb-pitch-pill">
                  <Play className="h-3.5 w-3.5 text-[#ff9d5c]" aria-hidden="true" />
                  <span>View Pitch</span>
                </Link>
                <span className="kb-trust-note">
                  Read-only. You don&apos;t need to connect a wallet.
                </span>
              </div>
            </div>
          </section>
        </main>

        {/* FOOTER */}
        <footer className="kb-footer">
          <div className="kb-footer-left">
            <KrillLogo size={20} />
            <span className="font-medium text-white">
              Krill<span className="kb-brand-accent">Bill</span>
            </span>
            <span>· Copy-trade checker for Solana</span>
          </div>

          <span>
            Market &amp; onchain data powered by{' '}
            <a
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noopener noreferrer"
            >
              CoinGecko API
            </a>
          </span>
        </footer>
      </div>
    </div>
  );
}
